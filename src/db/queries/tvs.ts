import type { Database } from 'sql.js';
import { isBlankOrPlaceholder } from '../decimal';
import {
  buildCatalogSearchIndex,
  matchesAllTokens,
  normalizeAndTokenize,
  type CatalogSearchIndex,
} from '../searchIndex';
import { queryAll, queryOne } from '../sqliteEngine';
import type { PanelDetail, PanelInfo, ProductModel, TvDetail, TvModel } from '../types';
import { mapPanelRow, mapProductRow, mapTvRow } from './mappers';

export function searchTvModels(
  db: Database,
  params: { search: string; limit: number; offset: number; prebuiltIndex?: CatalogSearchIndex },
): { items: TvModel[]; totalCount: number } {
  const index = params.prebuiltIndex ?? buildCatalogSearchIndex(db);
  const tokens = normalizeAndTokenize(params.search);
  const matched =
    tokens.length === 0
      ? index.tvs
      : index.tvs.filter((entry) => matchesAllTokens(entry.searchBlob, tokens));

  return {
    items: matched.slice(params.offset, params.offset + params.limit).map((e) => e.tv),
    totalCount: matched.length,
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
  params: { search: string; limit: number; offset: number; prebuiltIndex?: CatalogSearchIndex },
): { items: PanelInfo[]; totalCount: number } {
  const index = params.prebuiltIndex ?? buildCatalogSearchIndex(db);
  const tokens = normalizeAndTokenize(params.search);
  const matched =
    tokens.length === 0
      ? index.panels
      : index.panels.filter((entry) => matchesAllTokens(entry.searchBlob, tokens));

  return {
    items: matched.slice(params.offset, params.offset + params.limit).map((e) => e.panel),
    totalCount: matched.length,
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
