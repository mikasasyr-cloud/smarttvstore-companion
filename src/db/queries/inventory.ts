import type { Database } from 'sql.js';
import { isBlankOrPlaceholder } from '../decimal';
import {
  buildCatalogSearchIndex,
  matchesAllTokens,
  normalizeAndTokenize,
  type CatalogSearchIndex,
  type IndexedPartEntry,
} from '../searchIndex';
import { queryAll, queryOne } from '../sqliteEngine';
import type {
  InventorySortMode,
  PanelInfo,
  PartDetail,
  PartReservationInfo,
  ProductModel,
  StockFilterMode,
  StockStatusLevel,
} from '../types';
import { mapPanelRow, mapProductRow, mapTvRow } from './mappers';

export interface InventorySearchParams {
  search: string;
  typeFilter: string;
  stockFilter: StockFilterMode;
  sortMode?: InventorySortMode;
  limit: number;
  offset: number;
  prebuiltIndex?: CatalogSearchIndex;
}

export interface InventorySearchResult {
  items: ProductModel[];
  totalCount: number;
}

export interface InventoryStatusCounts {
  all: number;
  inStock: number;
  low: number;
  out: number;
}

export function getStockStatus(quantity: number): StockStatusLevel {
  if (quantity >= 3) return 'in_stock';
  if (quantity >= 1) return 'low';
  return 'out';
}

const NATURAL_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

export function compareSortIdNatural(
  aSortId: string | null | undefined,
  bSortId: string | null | undefined,
  aFallback = '',
  bFallback = '',
): number {
  const aClean = (aSortId ?? '').trim();
  const bClean = (bSortId ?? '').trim();
  if (!aClean && !bClean) {
    return NATURAL_COLLATOR.compare(aFallback, bFallback);
  }
  if (!aClean) return 1;
  if (!bClean) return -1;
  const cmp = NATURAL_COLLATOR.compare(aClean, bClean);
  return cmp !== 0 ? cmp : NATURAL_COLLATOR.compare(aFallback, bFallback);
}

function matchesBaseFilter(
  entry: IndexedPartEntry,
  tokens: string[],
  typeFilter: string,
): boolean {
  if (typeFilter && typeFilter !== 'ALL') {
    const normType = (entry.part.type ?? '').trim().toLowerCase();
    if (normType !== typeFilter.trim().toLowerCase()) return false;
  }
  return matchesAllTokens(entry.searchBlob, tokens);
}

function matchesStockFilter(part: ProductModel, stockFilter: StockFilterMode): boolean {
  if (stockFilter === 'in_stock') return part.quantity > 0;
  if (stockFilter === 'low') return part.quantity >= 1 && part.quantity <= 2;
  if (stockFilter === 'out') return part.quantity <= 0;
  if (stockFilter === 'backstock') return part.backstockQty > 0;
  return true;
}

export function getInventoryStatusCounts(
  db: Database,
  search: string,
  typeFilter: string,
  prebuiltIndex?: CatalogSearchIndex,
): InventoryStatusCounts {
  const index = prebuiltIndex ?? buildCatalogSearchIndex(db);
  const tokens = normalizeAndTokenize(search);
  let all = 0;
  let inStock = 0;
  let low = 0;
  let out = 0;

  for (const entry of index.parts) {
    if (!matchesBaseFilter(entry, tokens, typeFilter)) continue;
    all += 1;
    if (entry.part.quantity > 0) inStock += 1;
    if (entry.part.quantity >= 1 && entry.part.quantity <= 2) low += 1;
    if (entry.part.quantity <= 0) out += 1;
  }
  return { all, inStock, low, out };
}

export function searchParts(db: Database, params: InventorySearchParams): InventorySearchResult {
  const index = params.prebuiltIndex ?? buildCatalogSearchIndex(db);
  const tokens = normalizeAndTokenize(params.search);
  const matched = index.parts.filter(
    (entry) =>
      matchesBaseFilter(entry, tokens, params.typeFilter) &&
      matchesStockFilter(entry.part, params.stockFilter),
  );

  const sortMode = params.sortMode ?? 'sortIdAsc';
  matched.sort((a, b) => {
    if (sortMode === 'qty_desc') {
      return b.part.quantity - a.part.quantity || a.part.productId1.localeCompare(b.part.productId1);
    }
    if (sortMode === 'qty_asc') {
      return a.part.quantity - b.part.quantity || a.part.productId1.localeCompare(b.part.productId1);
    }
    if (sortMode === 'newest') {
      return b.rowOrder - a.rowOrder;
    }
    return compareSortIdNatural(
      a.part.sortId,
      b.part.sortId,
      a.part.productId1,
      b.part.productId1,
    );
  });

  return {
    items: matched.slice(params.offset, params.offset + params.limit).map((e) => e.part),
    totalCount: matched.length,
  };
}

export function getPartDetail(db: Database, productId1: string): PartDetail | null {
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT * FROM ProductModels WHERE ProductId1 = ? LIMIT 1`,
    [productId1],
  );
  if (!row) return null;

  const part = mapProductRow(row);
  const linkedTvRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT tv.*
     FROM TvModels tv
     JOIN ProductTvLinks ptl ON ptl.TvId = tv.TvId
     WHERE ptl.ProductId = ?
     ORDER BY tv.TvBrand ASC, COALESCE(tv.TvModelName, tv.Model, tv.TvId) ASC`,
    [productId1],
  );
  const linkedTvs = linkedTvRows.map(mapTvRow);

  const reservationRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT
       co.OrderId,
       co.PartyId,
       par.PartyName,
       co.OrderedQty,
       CASE
         WHEN LOWER(TRIM(co.OrderStatus)) = 'pending' THEN 'Open'
         ELSE co.OrderStatus
       END AS NormalizedStatus,
       co.OrderDate
     FROM CustomerOrders co
     JOIN Parties par ON par.PartyId = co.PartyId
     WHERE co.ProductId = ?
       AND CASE
             WHEN LOWER(TRIM(co.OrderStatus)) = 'pending' THEN 'Open'
             ELSE co.OrderStatus
           END IN ('Open', 'Reserved')
     ORDER BY co.OrderDate DESC`,
    [productId1],
  );

  const reservations: PartReservationInfo[] = reservationRows.map((r) => ({
    orderId: Number(r.OrderId),
    partyId: Number(r.PartyId),
    partyName: String(r.PartyName ?? ''),
    orderedQty: Number(r.OrderedQty ?? 0),
    orderStatus: String(r.NormalizedStatus ?? 'Open'),
    orderDate: String(r.OrderDate ?? ''),
  }));

  const panelCodes = new Set<string>();
  if (!isBlankOrPlaceholder(part.productId1)) {
    panelCodes.add(part.productId1.trim().toLowerCase());
  }
  for (const tv of linkedTvs) {
    if (!isBlankOrPlaceholder(tv.panel)) {
      panelCodes.add(tv.panel!.trim().toLowerCase());
    }
  }

  let matchedPanels: PanelInfo[] = [];
  if (panelCodes.size > 0) {
    const codes = Array.from(panelCodes);
    const placeholders = codes.map(() => '?').join(', ');
    const panelRows = queryAll<Record<string, unknown>>(
      db,
      `SELECT DISTINCT pan.*
       FROM PanelInfos pan
       WHERE LOWER(TRIM(pan.PanelId1)) IN (${placeholders})
          OR LOWER(TRIM(COALESCE(pan.PanelId2, ''))) IN (${placeholders})`,
      [...codes, ...codes],
    );
    matchedPanels = panelRows.map(mapPanelRow);
  }

  return { part, linkedTvs, reservations, matchedPanels };
}

export function updateLocalPartQuantity(
  db: Database,
  productId1: string,
  newQuantity: number,
): void {
  db.run(`UPDATE ProductModels SET Quantity = ? WHERE ProductId1 = ?`, [
    newQuantity,
    productId1,
  ]);
}
