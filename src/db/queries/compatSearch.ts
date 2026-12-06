import type { Database } from 'sql.js';
import { queryAll } from '../sqliteEngine';
import type { PanelInfo, ProductModel, TvModel } from '../types';
import { compareSortIdNatural } from './inventory';
import { mapPanelRow, mapProductRow, mapTvRow } from './mappers';

export interface UnifiedCompatResult {
  tvs: TvModel[];
  panels: PanelInfo[];
  parts: ProductModel[];
}

function buildTokenAndClause(
  columnsSql: string[],
  tokens: string[],
): { sql: string; args: string[] } {
  const tokenClauses: string[] = [];
  const args: string[] = [];
  for (const tok of tokens) {
    const like = `%${tok}%`;
    const orParts = columnsSql.map((col) => `COALESCE(${col}, '') LIKE ? COLLATE NOCASE`);
    tokenClauses.push(`(${orParts.join(' OR ')})`);
    for (let i = 0; i < columnsSql.length; i++) args.push(like);
  }
  return { sql: tokenClauses.join(' AND '), args };
}

export function searchUnifiedCompatibility(
  db: Database,
  rawQuery: string,
): UnifiedCompatResult {
  const tokens = rawQuery.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { tvs: [], panels: [], parts: [] };
  }

  const tvCols = [
    'tv.TvId',
    'tv.TvBrand',
    'tv.TvModelName',
    'tv.Model',
    'tv.VersionNo',
    'tv.ChassisModel',
    'tv.Panel',
    'tv.Mainboard',
    'tv.Power',
    'tv.TCon',
    'tv.Size',
  ];
  const panelCols = [
    'pan.PanelId1',
    'pan.PanelId2',
    'pan.Brand',
    'pan.Size',
    'pan.StickerId',
    'pan.MainCof',
    'pan.SecondCof',
    'pan.Resolution',
  ];
  const partCols = [
    'p.ProductId1',
    'p.ProductId2',
    'p.SortId',
    'p.Type',
    'p.Specifications',
    'p.Location',
    'p.ForSearch',
  ];

  const tvDirect = buildTokenAndClause(tvCols, tokens);
  const tvViaPanel = buildTokenAndClause(panelCols, tokens);
  const tvViaPart = buildTokenAndClause(partCols, tokens);

  const tvRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT DISTINCT tv.*
     FROM TvModels tv
     WHERE (
       ${tvDirect.sql}
       OR EXISTS (
         SELECT 1 FROM PanelInfos pan
         WHERE TRIM(COALESCE(tv.Panel, '')) <> ''
           AND LOWER(TRIM(tv.Panel)) IN (LOWER(TRIM(pan.PanelId1)), LOWER(TRIM(COALESCE(pan.PanelId2, ''))))
           AND (${tvViaPanel.sql})
       )
       OR EXISTS (
         SELECT 1 FROM ProductTvLinks ptl
         JOIN ProductModels p ON p.ProductId1 = ptl.ProductId
         WHERE ptl.TvId = tv.TvId
           AND p.IsArchived = 0
           AND (${tvViaPart.sql})
       )
     )
     ORDER BY COALESCE(tv.TvBrand, '') ASC, COALESCE(tv.TvModelName, tv.Model, tv.TvId) ASC
     LIMIT 50`,
    [...tvDirect.args, ...tvViaPanel.args, ...tvViaPart.args],
  );
  const tvs = tvRows.map(mapTvRow);

  const panelDirect = buildTokenAndClause(panelCols, tokens);
  const panelRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT DISTINCT pan.*
     FROM PanelInfos pan
     WHERE ${panelDirect.sql}
     ORDER BY COALESCE(pan.Brand, '') ASC, pan.PanelId1 ASC
     LIMIT 30`,
    panelDirect.args,
  );
  const panelMap = new Map<string, PanelInfo>();
  for (const pan of panelRows.map(mapPanelRow)) {
    panelMap.set(pan.panelId1, pan);
  }

  const tvPanelCodes = Array.from(
    new Set(tvs.map((t) => t.panel?.trim().toLowerCase() ?? '').filter(Boolean)),
  );
  if (tvPanelCodes.length > 0) {
    const placeholders = tvPanelCodes.map(() => '?').join(', ');
    const linkedPanelRows = queryAll<Record<string, unknown>>(
      db,
      `SELECT DISTINCT pan.*
       FROM PanelInfos pan
       WHERE LOWER(TRIM(pan.PanelId1)) IN (${placeholders})
          OR LOWER(TRIM(COALESCE(pan.PanelId2, ''))) IN (${placeholders})`,
      [...tvPanelCodes, ...tvPanelCodes],
    );
    for (const pan of linkedPanelRows.map(mapPanelRow)) {
      if (!panelMap.has(pan.panelId1)) panelMap.set(pan.panelId1, pan);
    }
  }

  const partDirect = buildTokenAndClause(partCols, tokens);
  const directPartRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.* FROM ProductModels p WHERE p.IsArchived = 0 AND (${partDirect.sql}) LIMIT 60`,
    partDirect.args,
  );
  const partMap = new Map<string, ProductModel>();
  for (const part of directPartRows.map(mapProductRow)) {
    partMap.set(part.productId1, part);
  }

  const matchedTvIds = tvs.map((t) => t.tvId);
  if (matchedTvIds.length > 0) {
    const placeholders = matchedTvIds.map(() => '?').join(', ');
    const linkedPartRows = queryAll<Record<string, unknown>>(
      db,
      `SELECT DISTINCT p.*
       FROM ProductModels p
       JOIN ProductTvLinks ptl ON ptl.ProductId = p.ProductId1
       WHERE p.IsArchived = 0
         AND ptl.TvId IN (${placeholders})`,
      matchedTvIds,
    );
    for (const part of linkedPartRows.map(mapProductRow)) {
      if (!partMap.has(part.productId1)) partMap.set(part.productId1, part);
    }
  }

  const parts = Array.from(partMap.values())
    .sort((a, b) => {
      const aAvail = a.quantity > 0 ? 0 : 1;
      const bAvail = b.quantity > 0 ? 0 : 1;
      if (aAvail !== bAvail) return aAvail - bAvail;
      return compareSortIdNatural(a.sortId, b.sortId, a.productId1, b.productId1);
    })
    .slice(0, 80);

  return { tvs, panels: Array.from(panelMap.values()), parts };
}
