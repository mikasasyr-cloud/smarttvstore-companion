import type { Database } from 'sql.js';
import { isBlankOrPlaceholder } from '../decimal';
import { queryAll, queryOne } from '../sqliteEngine';
import type { PanelDetail, PanelInfo, ProductModel, TvDetail, TvModel } from '../types';
import { mapPanelRow, mapProductRow, mapTvRow } from './inventory';

const NON_BLANK_TV_SQL = `(
  TRIM(COALESCE(TvBrand, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(TvModelName, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(Model, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(VersionNo, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(ChassisModel, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(Mainboard, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(TCon, '')) NOT IN ('', '-', 'N/A')
  OR TRIM(COALESCE(Panel, '')) NOT IN ('', '-', 'N/A')
)`;

export function searchTvModels(
  db: Database,
  params: { search: string; limit: number; offset: number },
): { items: TvModel[]; totalCount: number } {
  const clauses: string[] = [NON_BLANK_TV_SQL];
  const args: (string | number | null)[] = [];

  const q = params.search.trim();
  if (q) {
    const like = `%${q}%`;
    clauses.push(`(
      TvId LIKE ? COLLATE NOCASE
      OR COALESCE(TvBrand, '') LIKE ? COLLATE NOCASE
      OR COALESCE(TvModelName, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Model, '') LIKE ? COLLATE NOCASE
      OR COALESCE(VersionNo, '') LIKE ? COLLATE NOCASE
      OR COALESCE(ChassisModel, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Panel, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Mainboard, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Power, '') LIKE ? COLLATE NOCASE
      OR COALESCE(TCon, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Size, '') LIKE ? COLLATE NOCASE
    )`);
    for (let i = 0; i < 11; i++) args.push(like);
  }

  const whereSql = clauses.join(' AND ');
  const countRow = queryOne<{ total: number }>(
    db,
    `SELECT COUNT(*) AS total FROM TvModels WHERE ${whereSql}`,
    args,
  );
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM TvModels
     WHERE ${whereSql}
     ORDER BY COALESCE(TvBrand, '') ASC, COALESCE(TvModelName, Model, TvId) ASC
     LIMIT ? OFFSET ?`,
    [...args, params.limit, params.offset],
  );

  return {
    items: rows.map(mapTvRow),
    totalCount: Number(countRow?.total ?? 0),
  };
}

export function getTvDetail(db: Database, tvId: string): TvDetail | null {
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT * FROM TvModels WHERE TvId = ? LIMIT 1`,
    [tvId],
  );
  if (!row) return null;

  const tv = mapTvRow(row);
  const partRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.*
     FROM ProductModels p
     JOIN ProductTvLinks ptl ON ptl.ProductId = p.ProductId1
     WHERE ptl.TvId = ? AND p.IsArchived = 0
     ORDER BY CASE WHEN p.Quantity > 0 THEN 0 ELSE 1 END ASC, COALESCE(p.SortId, p.ProductId1) ASC`,
    [tvId],
  );
  const linkedParts: ProductModel[] = partRows.map(mapProductRow);

  let matchedPanels: PanelInfo[] = [];
  if (!isBlankOrPlaceholder(tv.panel)) {
    const code = tv.panel!.trim().toLowerCase();
    const panelRows = queryAll<Record<string, unknown>>(
      db,
      `SELECT *
       FROM PanelInfos
       WHERE LOWER(TRIM(PanelId1)) = ?
          OR LOWER(TRIM(COALESCE(PanelId2, ''))) = ?`,
      [code, code],
    );
    matchedPanels = panelRows.map(mapPanelRow);
  }

  return { tv, linkedParts, matchedPanels };
}

export function searchPanelInfos(
  db: Database,
  params: { search: string; limit: number; offset: number },
): { items: PanelInfo[]; totalCount: number } {
  const clauses: string[] = ['1=1'];
  const args: (string | number | null)[] = [];

  const q = params.search.trim();
  if (q) {
    const like = `%${q}%`;
    clauses.push(`(
      PanelId1 LIKE ? COLLATE NOCASE
      OR COALESCE(PanelId2, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Brand, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Size, '') LIKE ? COLLATE NOCASE
      OR COALESCE(StickerId, '') LIKE ? COLLATE NOCASE
      OR COALESCE(MainCof, '') LIKE ? COLLATE NOCASE
      OR COALESCE(SecondCof, '') LIKE ? COLLATE NOCASE
      OR COALESCE(Resolution, '') LIKE ? COLLATE NOCASE
      OR COALESCE(ConnectorType, '') LIKE ? COLLATE NOCASE
      OR COALESCE(SignalInterface, '') LIKE ? COLLATE NOCASE
    )`);
    for (let i = 0; i < 10; i++) args.push(like);
  }

  const whereSql = clauses.join(' AND ');
  const countRow = queryOne<{ total: number }>(
    db,
    `SELECT COUNT(*) AS total FROM PanelInfos WHERE ${whereSql}`,
    args,
  );
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM PanelInfos
     WHERE ${whereSql}
     ORDER BY COALESCE(Brand, '') ASC, PanelId1 ASC
     LIMIT ? OFFSET ?`,
    [...args, params.limit, params.offset],
  );

  return {
    items: rows.map(mapPanelRow),
    totalCount: Number(countRow?.total ?? 0),
  };
}

export function getPanelDetail(db: Database, panelId1: string): PanelDetail | null {
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT * FROM PanelInfos WHERE PanelId1 = ? LIMIT 1`,
    [panelId1],
  );
  if (!row) return null;

  const panel = mapPanelRow(row);
  const tvRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT t.*
     FROM TvModels t
     JOIN PanelInfos pan
       ON LOWER(TRIM(t.Panel)) IN (LOWER(TRIM(pan.PanelId1)), LOWER(TRIM(COALESCE(pan.PanelId2, ''))))
     WHERE pan.PanelId1 = ?
       AND TRIM(COALESCE(t.Panel, '')) <> ''
     ORDER BY COALESCE(t.TvBrand, '') ASC, COALESCE(t.TvModelName, t.Model, t.TvId) ASC`,
    [panelId1],
  );

  return { panel, matchingTvs: tvRows.map(mapTvRow) };
}
