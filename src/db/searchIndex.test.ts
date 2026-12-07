import fs from 'node:fs';
import path from 'node:path';
import type { SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { searchParts } from './queries/inventory';
import { createMockSchema, loadTestSqlJs, seedMockData } from './queries/mockDb';
import { searchTvModels } from './queries/tvs';
import {
  buildCatalogSearchIndex,
  getUnfilteredInventoryMatchCount,
  matchesAllTokens,
  normalizeAndTokenize,
} from './searchIndex';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await loadTestSqlJs();
});

describe('Multi-Token Version Search, Zero-Results Hint & SearchBar Structure', () => {
  it('tokenizes cleanly and enforces strict multi-token AND matching', () => {
    expect(normalizeAndTokenize('  SAMSUNG   55NU7100R  FA01 ')).toEqual([
      'samsung',
      '55nu7100r',
      'fa01',
    ]);
    expect(normalizeAndTokenize('   ')).toEqual([]);

    const blob = 'samsung 55nu7100r fa01 bn41-02635a';
    expect(matchesAllTokens(blob, normalizeAndTokenize('55NU7100R FA'))).toBe(true);
    expect(matchesAllTokens(blob, normalizeAndTokenize('FA01 55NU7100R'))).toBe(true);
    expect(matchesAllTokens(blob, normalizeAndTokenize('55NU7100R F'))).toBe(true);
    expect(matchesAllTokens(blob, normalizeAndTokenize('55NU7100R TH02'))).toBe(false);
  });

  it('matches partial, full, and reversed Version tokens in BOTH TV Comparison and Inventory Parts', () => {
    const db = new SQL.Database();
    createMockSchema(db);
    seedMockData(db);

    db.run(`
      INSERT INTO TvModels VALUES
        ('SAE-FA01', 'SAMSUNG', 'LED', '55NU7100R', '55"', NULL, 'BN94', 'FA01', 'CY-NN055', 'BN41-FA01', 'BN44-FA', 'TCON-FA'),
        ('SAE-TH02', 'SAMSUNG', 'LED', '55NU7100R', '55"', NULL, 'BN94', 'TH02', 'CY-NN055', 'BN41-TH02', 'BN44-TH', 'TCON-TH');
      INSERT INTO ProductModels VALUES
        ('BN41-FA01', 'MA-501', 'C-10', NULL, 'Control', 4, 'Pcs', NULL, NULL, NULL, NULL, '20.0000', '40.0000', NULL, NULL, 0, NULL, NULL, 0),
        ('BN41-TH02', 'MA-502', 'C-11', NULL, 'Control', 0, 'Pcs', NULL, NULL, NULL, NULL, '20.0000', '40.0000', NULL, NULL, 0, NULL, NULL, 0);
      INSERT INTO ProductTvLinks VALUES
        ('BN41-FA01', 'SAE-FA01'),
        ('BN41-TH02', 'SAE-TH02');
    `);

    const index = buildCatalogSearchIndex(db);

    for (const q of ['55NU7100R FA', '55NU7100R F', 'FA01 55NU7100R', 'SAMSUNG 55NU7100R FA01']) {
      const tvRes = searchTvModels(db, { search: q, limit: 20, offset: 0, prebuiltIndex: index });
      expect(tvRes.items.map((tv) => tv.tvId)).toEqual(['SAE-FA01']);

      const partRes = searchParts(db, {
        search: q,
        typeFilter: 'ALL',
        stockFilter: 'in_stock',
        limit: 20,
        offset: 0,
        prebuiltIndex: index,
      });
      expect(partRes.items.map((p) => p.productId1)).toEqual(['BN41-FA01']);
    }

    // Smart zero-results filter hint: TH02 part has Qty = 0 so in_stock hides it, All reveals 1
    const thInStock = searchParts(db, {
      search: '55NU7100R TH02',
      typeFilter: 'ALL',
      stockFilter: 'in_stock',
      limit: 20,
      offset: 0,
      prebuiltIndex: index,
    });
    expect(thInStock.totalCount).toBe(0);
    expect(getUnfilteredInventoryMatchCount(index, '55NU7100R TH02')).toBe(1);

    db.close();
  });

  it('uses flex layout, suppresses native cancel button, and isolates clear button in SearchBarInput', () => {
    const compPath = path.resolve(process.cwd(), 'src/components/SearchBarInput.tsx');
    const cssPath = path.resolve(process.cwd(), 'src/styles/searchUi.css');
    const compSrc = fs.readFileSync(compPath, 'utf8');
    const cssSrc = fs.readFileSync(cssPath, 'utf8');

    expect(compSrc).toContain('type="text"');
    expect(compSrc).toContain('dir="auto"');
    expect(compSrc).toContain('value.length > 0');
    expect(compSrc).toContain("onClick={() => onChange('')}");
    expect(compSrc).toContain('search-bar-clear-btn');

    expect(cssSrc).toContain('display: flex');
    expect(cssSrc).toContain('::-webkit-search-cancel-button');
    expect(cssSrc).not.toContain('position: absolute');
  });
});
