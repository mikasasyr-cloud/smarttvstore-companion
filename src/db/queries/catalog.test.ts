import type { SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  getSearchableTotals,
  shouldShowCatalogResults,
  shouldShowInventoryResults,
} from '../searchPolicy';
import {
  InvalidDatabaseError,
  normalizeSqliteWalHeader,
  validateAndOpenWithSqlJs,
} from '../sqliteEngine';
import { compareSortIdNatural, getInventoryStatusCounts, getPartDetail, getStockStatus, searchParts } from './inventory';
import { searchUnifiedCompatibility } from './compatSearch';
import { createMockSchema, loadTestSqlJs, seedMockData } from './mockDb';
import { getInventoryPartTypes, getMasterPrefixes } from './settings';
import {
  getPanelDetail,
  getTvDetail,
  searchPanelInfos,
  searchTvModels,
} from './tvs';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await loadTestSqlJs();
});

describe('SQLite catalog, TVs, and panels queries', () => {
  it('validates SQLite magic header and required tables', () => {
    const badBytes = new Uint8Array(128);
    expect(() => validateAndOpenWithSqlJs(SQL, badBytes)).toThrow(InvalidDatabaseError);

    const emptyDb = new SQL.Database();
    emptyDb.run(`CREATE TABLE Foo (Id INTEGER PRIMARY KEY);`);
    const exportedEmpty = emptyDb.export();
    emptyDb.close();
    expect(() => validateAndOpenWithSqlJs(SQL, exportedEmpty)).toThrow(InvalidDatabaseError);
  });

  it('normalizes WAL-mode header bytes (18 & 19 = 0x02) and opens Desktop backups cleanly', () => {
    const db = new SQL.Database();
    createMockSchema(db);
    seedMockData(db);
    const exported = db.export();
    db.close();

    // Simulate Desktop EF Core WAL journal mode bytes 18 & 19 = 0x02
    const walBytes = new Uint8Array(exported);
    walBytes[18] = 0x02;
    walBytes[19] = 0x02;

    const normalized = normalizeSqliteWalHeader(walBytes);
    expect(normalized[18]).toBe(1);
    expect(normalized[19]).toBe(1);
    // Does not mutate caller buffer
    expect(walBytes[18]).toBe(2);
    expect(walBytes[19]).toBe(2);

    const reopened = validateAndOpenWithSqlJs(SQL, walBytes);
    const searchRes = searchParts(reopened, {
      search: 'BN41-02528A',
      typeFilter: 'ALL',
      stockFilter: 'in_stock',
      limit: 50,
      offset: 0,
    });
    expect(searchRes.totalCount).toBe(1);
    reopened.close();
  });

  it('queries inventory parts, compatibility links, TVs, and panels accurately', () => {
    const db = new SQL.Database();
    createMockSchema(db);
    seedMockData(db);

    const types = getInventoryPartTypes(db);
    expect(types.map((t) => t.typeName)).toEqual(['Control', 'Power']);

    const prefixes = getMasterPrefixes(db);
    expect(prefixes.map((p) => p.prefixCode)).toEqual(['MA', 'PO']);

    const searchRes = searchParts(db, {
      search: 'UA43KU7000',
      typeFilter: 'ALL',
      stockFilter: 'in_stock',
      limit: 50,
      offset: 0,
    });
    expect(searchRes.totalCount).toBe(1);
    expect(searchRes.items[0].productId1).toBe('BN41-02528A');

    const partDetail = getPartDetail(db, 'BN41-02528A');
    expect(partDetail?.linkedTvs).toHaveLength(1);
    expect(partDetail?.reservations).toHaveLength(1);
    expect(partDetail?.reservations[0].orderStatus).toBe('Open');
    expect(partDetail?.matchedPanels).toHaveLength(1);

    const tvList = searchTvModels(db, { search: '', limit: 50, offset: 0 });
    expect(tvList.totalCount).toBe(2);
    expect(tvList.items.find((t) => t.tvId === 'SAE-002')?.primaryModel).toBe('32F5000');

    const tvDetail = getTvDetail(db, 'SAE-001');
    expect(tvDetail?.linkedParts[0].productId1).toBe('BN41-02528A');
    expect(tvDetail?.matchedPanels[0].panelId1).toBe('CY-GK043HGEV1H');

    const panels = searchPanelInfos(db, { search: 'NT39567H', limit: 50, offset: 0 });
    expect(panels.totalCount).toBe(1);
    const panDetail = getPanelDetail(db, 'CY-GK043HGEV1H');
    expect(panDetail?.matchingTvs.map((t) => t.tvId)).toEqual(['SAE-001']);

    // Stock status thresholds & low/out filters
    expect(getStockStatus(3)).toBe('in_stock');
    expect(getStockStatus(2)).toBe('low');
    expect(getStockStatus(1)).toBe('low');
    expect(getStockStatus(0)).toBe('out');

    const lowRes = searchParts(db, {
      search: '',
      typeFilter: 'ALL',
      stockFilter: 'low',
      sortMode: 'qty_desc',
      limit: 50,
      offset: 0,
    });
    expect(lowRes.totalCount).toBe(0);

    const outRes = searchParts(db, {
      search: '',
      typeFilter: 'ALL',
      stockFilter: 'out',
      sortMode: 'sortIdAsc',
      limit: 50,
      offset: 0,
    });
    expect(outRes.items.map((p) => p.productId1)).toEqual(['LGP32-13PL1']);

    // Natural Sort ID ordering (Q01E-001 < Q01E-02 < Q01E-38, A01-02 < A01-10, empty last)
    const unsorted = ['Q01E-38', 'Q01E-02', '', 'Q01E-001', 'A01-10', 'A01-02'];
    const sorted = [...unsorted].sort((a, b) => compareSortIdNatural(a, b, a, b));
    expect(sorted).toEqual(['A01-02', 'A01-10', 'Q01E-001', 'Q01E-02', 'Q01E-38', '']);

    // Search-First strictness: empty search with stockFilter 'in_stock' OR 'all' stays empty unless showAllOverride
    expect(
      shouldShowInventoryResults({
        debouncedSearch: '',
        typeFilter: 'ALL',
        stockFilter: 'in_stock',
        sortMode: 'sortIdAsc',
        showAllOverride: false,
      }),
    ).toBe(false);
    expect(
      shouldShowInventoryResults({
        debouncedSearch: '',
        typeFilter: 'ALL',
        stockFilter: 'all',
        sortMode: 'sortIdAsc',
        showAllOverride: false,
      }),
    ).toBe(false);
    expect(
      shouldShowInventoryResults({
        debouncedSearch: 'B',
        typeFilter: 'ALL',
        stockFilter: 'all',
        sortMode: 'sortIdAsc',
        showAllOverride: false,
      }),
    ).toBe(true);
    expect(
      shouldShowInventoryResults({
        debouncedSearch: '',
        typeFilter: 'Control',
        stockFilter: 'in_stock',
        sortMode: 'sortIdAsc',
        showAllOverride: false,
      }),
    ).toBe(true);
    expect(
      shouldShowInventoryResults({
        debouncedSearch: '',
        typeFilter: 'ALL',
        stockFilter: 'low',
        sortMode: 'sortIdAsc',
        showAllOverride: false,
      }),
    ).toBe(true);
    expect(shouldShowCatalogResults('', false)).toBe(false);
    expect(shouldShowCatalogResults('S', false)).toBe(true);
    expect(shouldShowCatalogResults('', true)).toBe(true);
    expect(getSearchableTotals(db)).toEqual({
      partsTotal: 2,
      tvsTotal: 3,
      panelsTotal: 1,
    });
    expect(getInventoryStatusCounts(db, '', 'ALL')).toEqual({
      all: 2,
      inStock: 1,
      low: 0,
      out: 1,
    });
    expect(getInventoryStatusCounts(db, 'UA43KU7000', 'ALL')).toEqual({
      all: 1,
      inStock: 1,
      low: 0,
      out: 0,
    });

    // Unified Compatibility Search by Panel, TV model, and T-CON
    db.run(`UPDATE TvModels SET TCon = 'TCON-6870C' WHERE TvId = 'SAE-001'`);
    expect(searchUnifiedCompatibility(db, '')).toEqual({ tvs: [], panels: [], parts: [] });

    const byPanel = searchUnifiedCompatibility(db, 'CY-GK043HGEV1H');
    expect(byPanel.panels.map((p) => p.panelId1)).toEqual(['CY-GK043HGEV1H']);
    expect(byPanel.tvs.map((tv) => tv.tvId)).toEqual(['SAE-001']);
    expect(byPanel.parts.map((part) => part.productId1)).toEqual(['BN41-02528A']);

    const byTv = searchUnifiedCompatibility(db, 'UA43KU7000');
    expect(byTv.tvs.map((tv) => tv.tvId)).toEqual(['SAE-001']);
    expect(byTv.panels.map((p) => p.panelId1)).toEqual(['CY-GK043HGEV1H']);
    expect(byTv.parts.map((part) => part.productId1)).toEqual(['BN41-02528A']);

    const byTcon = searchUnifiedCompatibility(db, 'TCON-6870C');
    expect(byTcon.tvs.map((tv) => tv.tvId)).toEqual(['SAE-001']);
    expect(byTcon.panels.map((p) => p.panelId1)).toEqual(['CY-GK043HGEV1H']);
    expect(byTcon.parts.map((part) => part.productId1)).toEqual(['BN41-02528A']);

    db.close();
  });
});
