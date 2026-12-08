import type { Database } from 'sql.js';
import { extractPanelMatchKeys } from './panelMatcher';
import { queryAll } from './sqliteEngine';
import type { PanelInfo, ProductModel, TvModel } from './types';
import { mapPanelRow, mapProductRow, mapTvRow } from './queries/mappers';

export interface IndexedPartEntry {
  part: ProductModel;
  rowOrder: number;
  searchBlob: string;
}

export interface IndexedTvEntry {
  tv: TvModel;
  linkedPartIds: string[];
  searchBlob: string;
}

export interface IndexedPanelEntry {
  panel: PanelInfo;
  searchBlob: string;
}

export interface CatalogSearchIndex {
  parts: IndexedPartEntry[];
  tvs: IndexedTvEntry[];
  panels: IndexedPanelEntry[];
  partById: Map<string, IndexedPartEntry>;
  tvById: Map<string, IndexedTvEntry>;
}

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

export function normalizeSearchText(input: string | null | undefined): string {
  return (input ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeAndTokenize(query: string): string[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];
  return normalized.split(' ').filter(Boolean);
}

export function matchesAllTokens(searchBlob: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  for (const tok of tokens) {
    if (!searchBlob.includes(tok)) return false;
  }
  return true;
}

function joinBlob(parts: (string | number | null | undefined)[]): string {
  return normalizeSearchText(
    parts
      .filter((v) => v !== null && v !== undefined && String(v).trim() !== '')
      .join(' '),
  );
}

export function buildCatalogSearchIndex(db: Database): CatalogSearchIndex {
  const partRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.*, p.rowid AS _rowid FROM ProductModels p WHERE p.IsArchived = 0`,
  );
  const tvRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM TvModels WHERE ${NON_BLANK_TV_SQL}
     ORDER BY COALESCE(TvBrand, '') ASC, COALESCE(TvModelName, Model, TvId) ASC`,
  );
  const panelRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM PanelInfos ORDER BY COALESCE(Brand, '') ASC, PanelId1 ASC`,
  );
  const linkRows = queryAll<{ ProductId: string; TvId: string }>(
    db,
    `SELECT ProductId, TvId FROM ProductTvLinks`,
  );

  const rawParts = partRows.map((r) => ({
    part: mapProductRow(r),
    rowOrder: Number(r._rowid ?? 0),
  }));
  const rawTvs = tvRows.map(mapTvRow);
  const rawPanels = panelRows.map(mapPanelRow);

  const tvLookup = new Map<string, TvModel>();
  for (const tv of rawTvs) tvLookup.set(tv.tvId, tv);

  const partLookup = new Map<string, ProductModel>();
  for (const entry of rawParts) partLookup.set(entry.part.productId1, entry.part);

  const partToTvs = new Map<string, TvModel[]>();
  const tvToParts = new Map<string, ProductModel[]>();
  for (const link of linkRows) {
    const pid = String(link.ProductId ?? '');
    const tid = String(link.TvId ?? '');
    const tv = tvLookup.get(tid);
    const part = partLookup.get(pid);
    if (tv) {
      const arr = partToTvs.get(pid) ?? [];
      arr.push(tv);
      partToTvs.set(pid, arr);
    }
    if (part) {
      const arr = tvToParts.get(tid) ?? [];
      arr.push(part);
      tvToParts.set(tid, arr);
    }
  }

  const panelLookupByCode = new Map<string, Map<string, PanelInfo>>();
  for (const pan of rawPanels) {
    for (const rawCode of [pan.panelId1, pan.panelId2]) {
      for (const norm of extractPanelMatchKeys(rawCode)) {
        const bucket = panelLookupByCode.get(norm) ?? new Map<string, PanelInfo>();
        bucket.set(pan.panelId1, pan);
        panelLookupByCode.set(norm, bucket);
      }
    }
  }

  const parts: IndexedPartEntry[] = [];
  const partById = new Map<string, IndexedPartEntry>();
  for (const { part, rowOrder } of rawParts) {
    const linkedTvs = partToTvs.get(part.productId1) ?? [];
    const fields: (string | null | undefined)[] = [
      part.productId1,
      part.productId2,
      part.type,
      part.sortId,
      part.location,
      part.specifications,
      part.portLayout,
      part.ledLayout,
      part.note,
      part.backstockNote,
      part.forSearch,
    ];
    for (const tv of linkedTvs) {
      fields.push(
        tv.tvId,
        tv.tvBrand,
        tv.tvModelName,
        tv.model,
        tv.versionNo,
        tv.chassisModel,
        tv.panel,
        tv.mainboard,
        tv.power,
        tv.tCon,
      );
    }
    const entry: IndexedPartEntry = { part, rowOrder, searchBlob: joinBlob(fields) };
    parts.push(entry);
    partById.set(part.productId1, entry);
  }

  const tvs: IndexedTvEntry[] = [];
  const tvById = new Map<string, IndexedTvEntry>();
  for (const tv of rawTvs) {
    const linkedParts = tvToParts.get(tv.tvId) ?? [];
    const fields: (string | null | undefined)[] = [
      tv.tvId,
      tv.tvBrand,
      tv.displayType,
      tv.tvModelName,
      tv.model,
      tv.size,
      tv.versionNo,
      tv.chassisModel,
      tv.mainboard,
      tv.tCon,
      tv.power,
      tv.panel,
    ];
    const linkedPartIds: string[] = [];
    for (const p of linkedParts) {
      linkedPartIds.push(p.productId1);
      fields.push(p.productId1, p.productId2, p.type, p.sortId, p.ledLayout, p.specifications, p.note);
    }
    const entry: IndexedTvEntry = { tv, linkedPartIds, searchBlob: joinBlob(fields) };
    tvs.push(entry);
    tvById.set(tv.tvId, entry);
  }

  const panelToTvs = new Map<string, Map<string, TvModel>>();
  for (const tv of rawTvs) {
    for (const panCode of extractPanelMatchKeys(tv.panel)) {
      const matchedMap = panelLookupByCode.get(panCode);
      if (!matchedMap) continue;
      for (const pan of matchedMap.values()) {
        const tvMap = panelToTvs.get(pan.panelId1) ?? new Map<string, TvModel>();
        tvMap.set(tv.tvId, tv);
        panelToTvs.set(pan.panelId1, tvMap);
      }
    }
  }

  const panels: IndexedPanelEntry[] = rawPanels.map((pan) => {
    const matchedTvs = Array.from(panelToTvs.get(pan.panelId1)?.values() ?? []);
    const fields: (string | number | null | undefined)[] = [
      pan.panelId1,
      pan.panelId2,
      pan.brand,
      pan.size,
      pan.stickerId,
      pan.resolution,
      pan.connectorType,
      pan.signalInterface,
      pan.mainCof,
      pan.secondCof,
    ];
    for (const tv of matchedTvs) {
      fields.push(tv.tvBrand, tv.primaryModel, tv.versionNo, tv.chassisModel, tv.tCon);
    }
    return { panel: pan, searchBlob: joinBlob(fields) };
  });

  return { parts, tvs, panels, partById, tvById };
}

export function getUnfilteredInventoryMatchCount(
  index: CatalogSearchIndex,
  search: string,
): number {
  const tokens = normalizeAndTokenize(search);
  if (tokens.length === 0) return 0;
  let count = 0;
  for (const entry of index.parts) {
    if (matchesAllTokens(entry.searchBlob, tokens)) count += 1;
  }
  return count;
}
