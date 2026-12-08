import fs from 'node:fs';
import path from 'node:path';
import type { SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { doPanelCodesMatch, normalizePanelCode } from '../panelMatcher';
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
import { formatPartCostDisplay } from '../../features/inventory/PartMetricsCard';
import { compareSortIdNatural, getInventoryStatusCounts, getPartDetail, getStockStatus, searchParts } from './inventory';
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

    // Normalized Panel-to-TV matching (primary/secondary codes, brackets, parentheses, whitespace)
    expect(normalizePanelCode('  CY-GK043HGEV1H (Samsung)  ')).toBe('cy-gk043hgev1h');
    expect(doPanelCodesMatch('LC430DUE(FJ)(A1)', 'LC430DUE', null)).toBe(true);
    expect(doPanelCodesMatch('V400HJ6-PE1 [Rev.C1]', 'OTHER-1', 'V400HJ6-PE1 / ALT-2')).toBe(true);

    db.run(`
      INSERT INTO TvModels VALUES
        ('LE-010', 'LG', 'LED', '43LK5700', '43"', NULL, NULL, '01', 'LC430DUE(FJ)(A1) [LG]', NULL, NULL, NULL),
        ('LE-011', 'SAMSUNG', 'LED', '43NU7100', '43"', NULL, NULL, 'FA01', 'CY-GK043-ALT (Rev 2)', NULL, NULL, NULL);
      INSERT INTO PanelInfos VALUES
        ('LC430DUE', 'LG', '43"', NULL, NULL, '1920x1080', NULL, NULL, NULL, NULL, NULL);
    `);

    const lgPanDetail = getPanelDetail(db, 'LC430DUE');
    expect(lgPanDetail?.matchingTvs.map((t) => t.tvId)).toEqual(['LE-010']);

    const samPanDetail = getPanelDetail(db, 'CY-GK043HGEV1H');
    expect(samPanDetail?.matchingTvs.map((t) => t.tvId)).toEqual(['LE-011', 'SAE-001']);

    const lgTvDetail = getTvDetail(db, 'LE-010');
    expect(lgTvDetail?.matchedPanels.map((p) => p.panelId1)).toEqual(['LC430DUE']);

    // Cost display & privacy formatting
    expect(formatPartCostDisplay(0)).toBe('—');
    expect(formatPartCostDisplay(null)).toBe('—');
    expect(formatPartCostDisplay(undefined)).toBe('—');
    expect(formatPartCostDisplay(-5)).toBe('—');
    expect(formatPartCostDisplay(18.5)).toBe('$18.50');

    // Enforce 2-tab TVs header and zero unit cost leak inside TV linked parts list
    const tvsHeaderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/tvs/TvsSearchHeader.tsx'),
      'utf8',
    );
    const tvDetailSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/features/tvs/TvDetailContent.tsx'),
      'utf8',
    );
    expect(tvsHeaderSrc).toContain("(['models', 'panels'] as const)");
    expect(tvsHeaderSrc).not.toContain("'compat'");
    expect(tvDetailSrc).not.toContain('costLabel');

    db.close();
  });
});
