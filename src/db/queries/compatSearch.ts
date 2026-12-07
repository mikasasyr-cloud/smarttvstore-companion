import type { Database } from 'sql.js';
import {
  buildCatalogSearchIndex,
  matchesAllTokens,
  normalizeAndTokenize,
  type CatalogSearchIndex,
} from '../searchIndex';
import type { PanelInfo, ProductModel, TvModel } from '../types';
import { compareSortIdNatural } from './inventory';

export interface UnifiedCompatResult {
  tvs: TvModel[];
  panels: PanelInfo[];
  parts: ProductModel[];
}

export function searchUnifiedCompatibility(
  db: Database,
  rawQuery: string,
  prebuiltIndex?: CatalogSearchIndex,
): UnifiedCompatResult {
  const tokens = normalizeAndTokenize(rawQuery);
  if (tokens.length === 0) {
    return { tvs: [], panels: [], parts: [] };
  }

  const index = prebuiltIndex ?? buildCatalogSearchIndex(db);
  const tvMap = new Map<string, TvModel>();
  const panelMap = new Map<string, PanelInfo>();
  const partMap = new Map<string, ProductModel>();

  for (const entry of index.tvs) {
    if (matchesAllTokens(entry.searchBlob, tokens)) {
      tvMap.set(entry.tv.tvId, entry.tv);
    }
  }

  for (const entry of index.panels) {
    if (matchesAllTokens(entry.searchBlob, tokens)) {
      panelMap.set(entry.panel.panelId1, entry.panel);
    }
  }

  const tvPanelCodes = new Set(
    Array.from(tvMap.values())
      .map((tv) => tv.panel?.trim().toLowerCase() ?? '')
      .filter(Boolean),
  );
  for (const entry of index.panels) {
    const p1 = entry.panel.panelId1.trim().toLowerCase();
    const p2 = entry.panel.panelId2?.trim().toLowerCase() ?? '';
    if (tvPanelCodes.has(p1) || (p2 && tvPanelCodes.has(p2))) {
      panelMap.set(entry.panel.panelId1, entry.panel);
    }
  }

  for (const entry of index.parts) {
    if (matchesAllTokens(entry.searchBlob, tokens)) {
      partMap.set(entry.part.productId1, entry.part);
    }
  }

  for (const tvId of tvMap.keys()) {
    const tvEntry = index.tvById.get(tvId);
    if (!tvEntry) continue;
    for (const partId of tvEntry.linkedPartIds) {
      const partEntry = index.partById.get(partId);
      if (partEntry) {
        partMap.set(partEntry.part.productId1, partEntry.part);
      }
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

  return {
    tvs: Array.from(tvMap.values()).slice(0, 50),
    panels: Array.from(panelMap.values()).slice(0, 30),
    parts,
  };
}
