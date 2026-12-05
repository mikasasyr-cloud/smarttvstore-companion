import type { Database } from 'sql.js';
import type { InventorySortMode, StockFilterMode } from './types';
import { queryOne } from './sqliteEngine';

export interface InventorySearchGate {
  debouncedSearch: string;
  typeFilter: string;
  stockFilter: StockFilterMode;
  sortMode?: InventorySortMode;
  showAllOverride: boolean;
}

export function shouldShowInventoryResults(gate: InventorySearchGate): boolean {
  if (gate.showAllOverride) return true;
  if (gate.debouncedSearch.trim().length > 0) return true;
  if (gate.typeFilter !== 'ALL') return true;
  if (
    gate.stockFilter === 'low' ||
    gate.stockFilter === 'out' ||
    gate.stockFilter === 'backstock'
  ) {
    return true;
  }
  return false;
}

export function shouldShowCatalogResults(
  debouncedSearch: string,
  showAllOverride: boolean,
): boolean {
  return showAllOverride || debouncedSearch.trim().length > 0;
}

export function getSearchableTotals(db: Database): {
  partsTotal: number;
  tvsTotal: number;
  panelsTotal: number;
} {
  const partsRow = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM ProductModels WHERE IsArchived = 0`,
  );
  const tvsRow = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM TvModels`);
  const panelsRow = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM PanelInfos`);
  return {
    partsTotal: Number(partsRow?.c ?? 0),
    tvsTotal: Number(tvsRow?.c ?? 0),
    panelsTotal: Number(panelsRow?.c ?? 0),
  };
}
