import type { Database } from 'sql.js';
import { isBlankOrPlaceholder } from '../decimal';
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
}

export interface InventorySearchResult {
  items: ProductModel[];
  totalCount: number;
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

function getOrderBySql(sortMode: InventorySortMode): string {
  switch (sortMode) {
    case 'qty_desc':
      return 'p.Quantity DESC, p.ProductId1 ASC';
    case 'qty_asc':
      return 'p.Quantity ASC, p.ProductId1 ASC';
    case 'newest':
      return 'p.rowid DESC';
    case 'sortIdAsc':
    default:
      return 'p.ProductId1 ASC';
  }
}

export interface InventoryStatusCounts {
  all: number;
  inStock: number;
  low: number;
  out: number;
}

function buildInventoryBaseWhere(
  search: string,
  typeFilter: string,
): { clauses: string[]; args: (string | number | null)[] } {
  const clauses: string[] = ['p.IsArchived = 0'];
  const args: (string | number | null)[] = [];

  if (typeFilter && typeFilter !== 'ALL') {
    clauses.push("LOWER(TRIM(COALESCE(p.Type, ''))) = LOWER(TRIM(?))");
    args.push(typeFilter);
  }

  const q = search.trim();
  if (q) {
    const like = `%${q}%`;
    clauses.push(`(
      p.ProductId1 LIKE ? COLLATE NOCASE
      OR COALESCE(p.ProductId2, '') LIKE ? COLLATE NOCASE
      OR COALESCE(p.SortId, '') LIKE ? COLLATE NOCASE
      OR COALESCE(p.Location, '') LIKE ? COLLATE NOCASE
      OR COALESCE(p.Specifications, '') LIKE ? COLLATE NOCASE
      OR COALESCE(p.PortLayout, '') LIKE ? COLLATE NOCASE
      OR COALESCE(p.LedLayout, '') LIKE ? COLLATE NOCASE
      OR COALESCE(p.ForSearch, '') LIKE ? COLLATE NOCASE
      OR EXISTS (
        SELECT 1
        FROM ProductTvLinks ptl
        JOIN TvModels tv ON tv.TvId = ptl.TvId
        WHERE ptl.ProductId = p.ProductId1
          AND (
            tv.TvId LIKE ? COLLATE NOCASE
            OR COALESCE(tv.TvModelName, '') LIKE ? COLLATE NOCASE
            OR COALESCE(tv.Model, '') LIKE ? COLLATE NOCASE
            OR COALESCE(tv.TvBrand, '') LIKE ? COLLATE NOCASE
            OR COALESCE(tv.ChassisModel, '') LIKE ? COLLATE NOCASE
          )
      )
    )`);
    for (let i = 0; i < 13; i++) args.push(like);
  }

  return { clauses, args };
}

export function getInventoryStatusCounts(
  db: Database,
  search: string,
  typeFilter: string,
): InventoryStatusCounts {
  const { clauses, args } = buildInventoryBaseWhere(search, typeFilter);
  const whereSql = clauses.join(' AND ');
  const row = queryOne<{
    allCount: number;
    inStockCount: number;
    lowCount: number;
    outCount: number;
  }>(
    db,
    `SELECT
       COUNT(*) AS allCount,
       COALESCE(SUM(CASE WHEN p.Quantity > 0 THEN 1 ELSE 0 END), 0) AS inStockCount,
       COALESCE(SUM(CASE WHEN p.Quantity BETWEEN 1 AND 2 THEN 1 ELSE 0 END), 0) AS lowCount,
       COALESCE(SUM(CASE WHEN p.Quantity <= 0 THEN 1 ELSE 0 END), 0) AS outCount
     FROM ProductModels p
     WHERE ${whereSql}`,
    args,
  );
  return {
    all: Number(row?.allCount ?? 0),
    inStock: Number(row?.inStockCount ?? 0),
    low: Number(row?.lowCount ?? 0),
    out: Number(row?.outCount ?? 0),
  };
}

export function searchParts(db: Database, params: InventorySearchParams): InventorySearchResult {
  const { clauses, args } = buildInventoryBaseWhere(params.search, params.typeFilter);

  if (params.stockFilter === 'in_stock') {
    clauses.push('p.Quantity > 0');
  } else if (params.stockFilter === 'low') {
    clauses.push('p.Quantity BETWEEN 1 AND 2');
  } else if (params.stockFilter === 'out') {
    clauses.push('p.Quantity <= 0');
  } else if (params.stockFilter === 'backstock') {
    clauses.push('p.BackstockQty > 0');
  }

  const whereSql = clauses.join(' AND ');
  const sortMode = params.sortMode ?? 'sortIdAsc';

  if (sortMode === 'sortIdAsc') {
    const allRows = queryAll<Record<string, unknown>>(
      db,
      `SELECT p.* FROM ProductModels p WHERE ${whereSql}`,
      args,
    );
    const mapped = allRows.map(mapProductRow);
    mapped.sort((a, b) =>
      compareSortIdNatural(a.sortId, b.sortId, a.productId1, b.productId1),
    );
    return {
      items: mapped.slice(params.offset, params.offset + params.limit),
      totalCount: mapped.length,
    };
  }

  const countRow = queryOne<{ total: number }>(
    db,
    `SELECT COUNT(*) AS total FROM ProductModels p WHERE ${whereSql}`,
    args,
  );

  const orderBySql = getOrderBySql(sortMode);
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.*
     FROM ProductModels p
     WHERE ${whereSql}
     ORDER BY ${orderBySql}
     LIMIT ? OFFSET ?`,
    [...args, params.limit, params.offset],
  );

  return {
    items: rows.map(mapProductRow),
    totalCount: Number(countRow?.total ?? 0),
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
