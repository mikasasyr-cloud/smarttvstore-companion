import type { SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseContactLines } from '../decimal';
import { getCashboxBalances, getFinanceSummary } from './cashboxes';
import { createMockSchema, loadTestSqlJs, seedMockData } from './mockDb';
import { getCustomerOrders } from './orders';
import { getPartyBalances, getPartyDetail } from './parties';
import {
  getShopGuideRules,
  getStoreSettingsProfile,
  getTvModelPrefixes,
} from './settings';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await loadTestSqlJs();
});

describe('Finance, parties, orders, and StoreSettings queries', () => {
  it('computes cashbox reconciliation, party ForUs/AgainstUs/Net, and settings JSON', () => {
    const db = new SQL.Database();
    createMockSchema(db);
    seedMockData(db);

    const cashboxes = getCashboxBalances(db);
    expect(cashboxes).toHaveLength(2);
    expect(cashboxes[1].cashboxName).toBe('Main USD');
    expect(cashboxes[1].reconciledBalance).toBe(250);
    expect(cashboxes[0].cashboxName).toBe('Local EGP');
    expect(cashboxes[0].reconciledBalance).toBe(3500);

    const financeSummary = getFinanceSummary(db);
    expect(financeSummary.totalTreasuryUsd).toBe(320);

    const forUs = getPartyBalances(db, { search: '', filter: 'for_us' });
    expect(forUs).toHaveLength(1);
    expect(forUs[0].partyName).toBe('Ahmed Tech');
    expect(forUs[0].totalEstimatedUsd).toBe(50);
    expect(forUs[0].openInvoiceCount).toBe(1);

    const againstUs = getPartyBalances(db, { search: '', filter: 'against_us' });
    expect(againstUs).toHaveLength(1);
    expect(againstUs[0].partyName).toBe('Delta Parts Supplier');
    expect(againstUs[0].totalEstimatedUsd).toBe(-100);

    const partyDetail = getPartyDetail(db, 1);
    expect(partyDetail?.phones[0]).toEqual({
      value: '+201112223334',
      label: 'Mobile',
      print: true,
    });

    const orders = getCustomerOrders(db, { statusFilter: 'active', expiryDays: 10 });
    expect(orders).toHaveLength(1);
    expect(orders[0].orderStatus).toBe('Open');

    const profile = getStoreSettingsProfile(db);
    expect(profile.storeNameAr).toBe('مركز النجم الذكي');
    expect(profile.phones).toHaveLength(2);
    expect(profile.phones[1].print).toBe(false);
    expect(parseContactLines('123 (Home) [noprint]')[0].print).toBe(false);

    const guide = getShopGuideRules(db);
    expect(guide.hasSettingKey).toBe(true);
    expect(guide.rules).toHaveLength(1);

    const tvPrefixes = getTvModelPrefixes(db);
    expect(tvPrefixes.hasSettingKey).toBe(true);
    expect(tvPrefixes.prefixes[0].prefixCode).toBe('SAE');

    db.close();
  });

  it('gracefully handles missing ShopGuideRulesJson and TvModelPrefixesJson in older backups', () => {
    const db = new SQL.Database();
    createMockSchema(db);
    expect(getShopGuideRules(db)).toEqual({ rules: [], hasSettingKey: false });
    expect(getTvModelPrefixes(db)).toEqual({ prefixes: [], hasSettingKey: false });
    db.close();
  });
});
