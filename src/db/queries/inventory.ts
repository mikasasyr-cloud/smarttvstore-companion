import type { Database } from 'sql.js';
import { isBlankOrPlaceholder, parseDecimal } from '../decimal';
import { queryAll, queryOne } from '../sqliteEngine';
import type {
  InventorySortMode,
  PanelInfo,
  PartDetail,
  PartReservationInfo,
  ProductModel,
  StockFilterMode,
  StockStatusLevel,
  TvModel,
} from '../types';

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

function mapProductRow(r: Record<string, unknown>): ProductModel {
  return {
    productId1: String(r.ProductId1 ?? ''),
    sortId: r.SortId ? String(r.SortId) : null,
    location: r.Location ? String(r.Location) : null,
    productId2: r.ProductId2 ? String(r.ProductId2) : null,
    type: r.Type ? String(r.Type) : null,
    quantity: Number(r.Quantity ?? 0),
    unit: r.Unit ? String(r.Unit) : null,
    picture: r.Picture ? String(r.Picture) : null,
    specifications: r.Specifications ? String(r.Specifications) : null,
    portLayout: r.PortLayout ? String(r.PortLayout) : null,
    ledLayout: r.LedLayout ? String(r.LedLayout) : null,
    cost: parseDecimal(r.Cost, 0),
    price: parseDecimal(r.Price, 0),
    note: r.Note ? String(r.Note) : null,
    backstockQty: Number(r.BackstockQty ?? 0),
    backstockNote: r.BackstockNote ? String(r.BackstockNote) : null,
    forSearch: r.ForSearch ? String(r.ForSearch) : null,
  };
}

export function resolvePrimaryTvModel(tvModelName: string | null, model: string | null): string {
  if (!isBlankOrPlaceholder(tvModelName)) return tvModelName!.trim();
  if (!isBlankOrPlaceholder(model)) return model!.trim();
  return '';
}

export function mapTvRow(r: Record<string, unknown>): TvModel {
  const tvModelName = r.TvModelName ? String(r.TvModelName) : null;
  const model = r.Model ? String(r.Model) : null;
  return {
    tvId: String(r.TvId ?? ''),
    tvBrand: r.TvBrand ? String(r.TvBrand) : null,
    displayType: r.DisplayType ? String(r.DisplayType) : null,
    tvModelName,
    size: r.Size ? String(r.Size) : null,
    model,
    primaryModel: resolvePrimaryTvModel(tvModelName, model),
    chassisModel: r.ChassisModel ? String(r.ChassisModel) : null,
    versionNo: r.VersionNo ? String(r.VersionNo) : null,
    panel: r.Panel ? String(r.Panel) : null,
    mainboard: r.Mainboard ? String(r.Mainboard) : null,
    power: r.Power ? String(r.Power) : null,
    tCon: r.TCon ? String(r.TCon) : null,
  };
}

export function mapPanelRow(r: Record<string, unknown>): PanelInfo {
  return {
    panelId1: String(r.PanelId1 ?? ''),
    brand: r.Brand ? String(r.Brand) : null,
    size: r.Size ? String(r.Size) : null,
    panelId2: r.PanelId2 ? String(r.PanelId2) : null,
    stickerId: r.StickerId ? String(r.StickerId) : null,
    resolution: r.Resolution ? String(r.Resolution) : null,
    connectorType: r.ConnectorType ? String(r.ConnectorType) : null,
    signalInterface: r.SignalInterface ? String(r.SignalInterface) : null,
    mainCof: r.MainCof ? String(r.MainCof) : null,
    numOfMc: r.NumOfMc !== null && r.NumOfMc !== undefined ? Number(r.NumOfMc) : null,
    secondCof: r.SecondCof ? String(r.SecondCof) : null,
  };
}

function getOrderBySql(sortMode: InventorySortMode): string {
  switch (sortMode) {
    case 'code_asc':
      return 'COALESCE(p.SortId, p.ProductId1) ASC, p.ProductId1 ASC';
    case 'qty_desc':
      return 'p.Quantity DESC, p.ProductId1 ASC';
    case 'qty_asc':
      return 'p.Quantity ASC, p.ProductId1 ASC';
    case 'newest':
    default:
      return 'p.rowid DESC';
  }
}

export function searchParts(db: Database, params: InventorySearchParams): InventorySearchResult {
  const clauses: string[] = ['p.IsArchived = 0'];
  const args: (string | number | null)[] = [];

  if (params.typeFilter && params.typeFilter !== 'ALL') {
    clauses.push('LOWER(TRIM(COALESCE(p.Type, \'\'))) = LOWER(TRIM(?))');
    args.push(params.typeFilter);
  }

  if (params.stockFilter === 'in_stock') {
    clauses.push('p.Quantity > 0');
  } else if (params.stockFilter === 'low') {
    clauses.push('p.Quantity BETWEEN 1 AND 2');
  } else if (params.stockFilter === 'out') {
    clauses.push('p.Quantity <= 0');
  } else if (params.stockFilter === 'backstock') {
    clauses.push('p.BackstockQty > 0');
  }

  const q = params.search.trim();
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

  const whereSql = clauses.join(' AND ');
  const countRow = queryOne<{ total: number }>(
    db,
    `SELECT COUNT(*) AS total FROM ProductModels p WHERE ${whereSql}`,
    args,
  );

  const orderBySql = getOrderBySql(params.sortMode ?? 'newest');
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

export { mapProductRow };
