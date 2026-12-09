import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateAndOpenWithSqlJs } from '../sqliteEngine';
import { getPartDetail, searchParts } from './inventory';
import { createMockSchema, loadTestSqlJs, seedMockData } from './mockDb';
import { getTvDetail, searchTvModels } from './tvs';
import { listAppUsers } from './users';

describe('29-Table SQLite Schema (Migration #9 RepairTickets) & Offline Typography Parity', () => {
  it('loads 29-table SQLite snapshots including RepairTickets and RepairTechnician users seamlessly', async () => {
    const SQL = await loadTestSqlJs();
    const db = new SQL.Database();
    createMockSchema(db);
    seedMockData(db);

    db.run(`
      CREATE TABLE DatabaseInfos (Id INTEGER PRIMARY KEY, NameCode TEXT NOT NULL, Explanation TEXT NOT NULL, Category TEXT NOT NULL);
      CREATE TABLE LookupValues (LookupId INTEGER PRIMARY KEY, Category TEXT NOT NULL, Value TEXT NOT NULL, SortOrder INTEGER NOT NULL);
      CREATE TABLE UserGuideEntries (GuideId INTEGER PRIMARY KEY, TabIndex INTEGER NOT NULL, SortOrder INTEGER NOT NULL, RelatedPartType TEXT NOT NULL, RuleTextAr TEXT NOT NULL, RuleTextEn TEXT NOT NULL, ImagePath TEXT, UpdatedBy TEXT);
      CREATE TABLE Translations (TransKey TEXT PRIMARY KEY, TextEn TEXT NOT NULL, TextAr TEXT NOT NULL);
      CREATE TABLE AuditLogs (LogId INTEGER PRIMARY KEY, LogDate TEXT NOT NULL, UserName TEXT NOT NULL, ActionType TEXT NOT NULL, TableName TEXT NOT NULL, RecordId TEXT NOT NULL);
      CREATE TABLE AmendmentRequests (RequestId INTEGER PRIMARY KEY, InvoiceId INTEGER NOT NULL, DocNumber TEXT NOT NULL, RequestType TEXT NOT NULL, RequestedBy TEXT NOT NULL, RequestDate TEXT NOT NULL, RequestStatus TEXT NOT NULL);
      CREATE TABLE StockMovements (MovementId INTEGER PRIMARY KEY, MovementDate TEXT NOT NULL, ProductId TEXT NOT NULL, MovementType TEXT NOT NULL, Direction TEXT NOT NULL, StockLocation TEXT NOT NULL, QtyBefore INTEGER NOT NULL, QtyChange INTEGER NOT NULL, QtyAfter INTEGER NOT NULL, RecordedBy TEXT NOT NULL);
      CREATE TABLE Stocktakes (StocktakeId INTEGER PRIMARY KEY, StocktakeNumber TEXT NOT NULL, StocktakeDate TEXT NOT NULL, ProductId TEXT NOT NULL, StockLocation TEXT NOT NULL, SystemQty INTEGER NOT NULL, CountedQty INTEGER NOT NULL, VarianceQty INTEGER NOT NULL, ReconcileStatus TEXT NOT NULL, CountedBy TEXT NOT NULL);
      CREATE TABLE ExchangeRateLogs (RateLogId INTEGER PRIMARY KEY, CurrencyCode TEXT NOT NULL, OldRate TEXT NOT NULL, NewRate TEXT NOT NULL, UpdatedBy TEXT NOT NULL, UpdatedDate TEXT NOT NULL);
      CREATE TABLE InvoiceItems (InvoiceItemId INTEGER PRIMARY KEY, InvoiceId INTEGER NOT NULL, LineNumber INTEGER NOT NULL, ItemCategory TEXT NOT NULL, ProductId TEXT, ItemDescription TEXT NOT NULL, Qty INTEGER NOT NULL, UnitPrice TEXT NOT NULL, DiscountAmount TEXT NOT NULL, DiscountPct TEXT NOT NULL, LineTotal TEXT NOT NULL, StockDeducted INTEGER NOT NULL, ReturnedQty INTEGER NOT NULL);
      CREATE TABLE PaymentVouchers (VoucherId INTEGER PRIMARY KEY, VoucherNumber TEXT NOT NULL, VoucherType TEXT NOT NULL, PartyId INTEGER NOT NULL, VoucherDate TEXT NOT NULL, CurrencyCode TEXT NOT NULL, ExchangeRate TEXT NOT NULL, TotalAmount TEXT NOT NULL, AllocatedAmount TEXT NOT NULL, UnallocatedAmount TEXT NOT NULL, PaymentMethod TEXT NOT NULL, CashPartAmount TEXT NOT NULL, BankPartAmount TEXT NOT NULL, AllocationMode TEXT NOT NULL, VoucherStatus TEXT NOT NULL, IsReversed INTEGER NOT NULL, RecordedBy TEXT NOT NULL);
      CREATE TABLE PaymentAllocations (AllocationId INTEGER PRIMARY KEY, VoucherId INTEGER NOT NULL, VoucherNumber TEXT NOT NULL, InvoiceId INTEGER NOT NULL, DocNumber TEXT NOT NULL, CurrencyCode TEXT NOT NULL, AllocatedAmount TEXT NOT NULL, AllocationDate TEXT NOT NULL, AllocatedBy TEXT NOT NULL, IsReversed INTEGER NOT NULL);
      CREATE TABLE RepairTickets (
        TicketId INTEGER PRIMARY KEY,
        TicketNumber TEXT NOT NULL,
        CustomerName TEXT NOT NULL,
        CustomerPhone TEXT,
        TvBrand TEXT,
        TvModel TEXT,
        FaultDescription TEXT NOT NULL,
        RepairStatus TEXT NOT NULL DEFAULT 'Received',
        AssignedTechnician TEXT,
        EstimatedCost TEXT NOT NULL DEFAULT '0',
        CreatedAtUtc TEXT NOT NULL
      );
      INSERT INTO RepairTickets VALUES (1, 'REP-2026-001', 'Omar', '+2010000000', 'SAMSUNG', 'UA43KU7000', 'No Backlight', 'InProgress', 'tech1', '25.0000', '2026-12-09T09:00:00Z');
      INSERT INTO AppUsers VALUES ('tech1', 'PBKDF2-SHA256:100000:AA==', 'AA==', 'RepairTechnician', NULL, NULL, 0, NULL);
    `);

    const exported = db.export();
    db.close();

    const reopened = validateAndOpenWithSqlJs(SQL, exported);
    const stmt = reopened.prepare(
      `SELECT COUNT(*) AS c FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`,
    );
    stmt.step();
    expect(Number(stmt.getAsObject().c)).toBe(29);
    stmt.free();

    expect(
      searchParts(reopened, {
        search: 'BN41-02528A',
        typeFilter: 'ALL',
        stockFilter: 'in_stock',
        limit: 20,
        offset: 0,
      }).totalCount,
    ).toBe(1);
    expect(getPartDetail(reopened, 'BN41-02528A')?.linkedTvs).toHaveLength(1);
    expect(searchTvModels(reopened, { search: 'KU7000', limit: 20, offset: 0 }).totalCount).toBe(1);
    expect(getTvDetail(reopened, 'SAE-001')?.matchedPanels).toHaveLength(1);
    expect(listAppUsers(reopened).find((u) => u.userName === 'tech1')?.userRole).toBe(
      'RepairTechnician',
    );
    reopened.close();
  });

  it('bundles valid wOF2 IBM Plex Sans Arabic font binaries offline and configures SW precache', () => {
    const fontsDir = path.resolve(process.cwd(), 'public/fonts');
    const expectedFiles = [
      'ibm-plex-sans-arabic-400-arabic.woff2',
      'ibm-plex-sans-arabic-400-latin.woff2',
      'ibm-plex-sans-arabic-500-arabic.woff2',
      'ibm-plex-sans-arabic-500-latin.woff2',
      'ibm-plex-sans-arabic-600-arabic.woff2',
      'ibm-plex-sans-arabic-600-latin.woff2',
      'ibm-plex-sans-arabic-700-arabic.woff2',
      'ibm-plex-sans-arabic-700-latin.woff2',
    ];

    for (const file of expectedFiles) {
      const buf = fs.readFileSync(path.join(fontsDir, file));
      expect(buf.byteLength).toBeGreaterThan(5000);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('wOF2');
    }

    const fontsCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/fonts.css'), 'utf8');
    const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const viteConfig = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');

    expect(fontsCss).toContain("font-family: 'IBM Plex Sans Arabic'");
    expect(fontsCss).toContain('font-display: swap;');
    expect(fontsCss).not.toContain('googleapis.com');
    expect(indexHtml).not.toContain('googleapis.com');
    expect(tokensCss).toContain('#0F172A');
    expect(tokensCss).toContain('#475569');
    expect(tokensCss).toContain("'IBM Plex Sans Arabic', 'Segoe UI', system-ui, sans-serif");
    expect(tokensCss).toContain('font-variant-numeric: tabular-nums;');
    expect(viteConfig).toContain('woff2');
    expect(viteConfig).toContain("cacheId: 'smarttvstore-companion-v1.1.0'");
  });
});
