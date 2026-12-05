import type { Database } from 'sql.js';
import { parseContactLines } from '../decimal';
import { queryAll } from '../sqliteEngine';
import type {
  MasterPrefixRow,
  MasterTypeOption,
  ShopGuideCategoryKey,
  ShopGuideRuleDto,
  StoreSettingsProfile,
  TvModelPrefixDto,
} from '../types';

const GUIDE_CATEGORY_ORDER: Record<ShopGuideCategoryKey, number> = {
  TvInspection: 0,
  CodingAndIds: 1,
  EntryAndPanels: 2,
  LinkingAndOrders: 3,
};

export function getAppSettingsMap(db: Database): Map<string, string | null> {
  const rows = queryAll<{ SettingKey: string; SettingValue: string | null }>(
    db,
    `SELECT SettingKey, SettingValue FROM AppSettings`,
  );
  return new Map(rows.map((r) => [r.SettingKey, r.SettingValue]));
}

export function getStoreSettingsProfile(db: Database): StoreSettingsProfile {
  const map = getAppSettingsMap(db);
  const storeNameAr = map.get('Print.Store.StoreNameAr')?.trim() || 'مركز قطع غيار التلفزيونات';
  const storeNameEn = map.get('Print.Store.StoreNameEn')?.trim() || 'TV Spare Parts Center';
  const fallbackName = map.get('Print.Store.StoreName')?.trim() || storeNameAr;
  const expiryRaw = Number(map.get('Orders.ExpiryDays') ?? '15');
  const ordersExpiryDays = Number.isFinite(expiryRaw) && expiryRaw >= 1 && expiryRaw <= 365 ? expiryRaw : 15;

  return {
    storeName: fallbackName,
    storeNameAr,
    storeNameEn,
    storeTagline: map.get('Print.Store.StoreTagline')?.trim() || null,
    phones: parseContactLines(map.get('Print.Store.Phone')),
    addresses: parseContactLines(map.get('Print.Store.Address')),
    warrantyNote: map.get('Print.Store.WarrantyNote')?.trim() || null,
    logoDataUri: map.get('Print.Store.LogoDataUri')?.trim() || null,
    ordersExpiryDays,
  };
}

export function getShopGuideRules(db: Database): {
  rules: ShopGuideRuleDto[];
  hasSettingKey: boolean;
} {
  const map = getAppSettingsMap(db);
  if (!map.has('ShopGuideRulesJson')) {
    return { rules: [], hasSettingKey: false };
  }
  const raw = map.get('ShopGuideRulesJson');
  if (!raw || !raw.trim()) {
    return { rules: [], hasSettingKey: true };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { rules: [], hasSettingKey: true };
    }
    const rules = (parsed as ShopGuideRuleDto[])
      .filter((r) => r && typeof r.id === 'string' && typeof r.categoryKey === 'string')
      .sort((a, b) => {
        const catA = GUIDE_CATEGORY_ORDER[a.categoryKey] ?? 99;
        const catB = GUIDE_CATEGORY_ORDER[b.categoryKey] ?? 99;
        if (catA !== catB) return catA - catB;
        if ((a.sortOrder ?? 0) !== (b.sortOrder ?? 0)) return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
        return a.id.localeCompare(b.id);
      });
    return { rules, hasSettingKey: true };
  } catch {
    return { rules: [], hasSettingKey: true };
  }
}

export function getTvModelPrefixes(db: Database): {
  prefixes: TvModelPrefixDto[];
  hasSettingKey: boolean;
} {
  const map = getAppSettingsMap(db);
  if (!map.has('TvModelPrefixesJson')) {
    return { prefixes: [], hasSettingKey: false };
  }
  const raw = map.get('TvModelPrefixesJson');
  if (!raw || !raw.trim()) {
    return { prefixes: [], hasSettingKey: true };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return { prefixes: [], hasSettingKey: true };
    }
    const prefixes = (parsed as TvModelPrefixDto[])
      .filter((p) => p && typeof p.prefixCode === 'string')
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.prefixCode.localeCompare(b.prefixCode));
    return { prefixes, hasSettingKey: true };
  } catch {
    return { prefixes: [], hasSettingKey: true };
  }
}

export function getInventoryPartTypes(db: Database): MasterTypeOption[] {
  const rows = queryAll<{ TypeName: string; SortOrder: number }>(
    db,
    `SELECT TypeName, SortOrder
     FROM MasterTypes
     WHERE UPPER(TRIM(TypeName)) <> 'CONTRL'
       AND ShowInInventoryFilter = 1
     ORDER BY SortOrder ASC, TypeName ASC`,
  );
  return rows.map((r) => ({
    typeName: r.TypeName,
    sortOrder: Number(r.SortOrder ?? 0),
  }));
}

export function getMasterPrefixes(db: Database): MasterPrefixRow[] {
  const rows = queryAll<{
    PrefixCode: string;
    TypeName: string;
    Description: string | null;
    StatCategory: string | null;
    IsSegmented: number;
    SortOrder: number;
  }>(
    db,
    `SELECT PrefixCode, TypeName, Description, StatCategory, IsSegmented, SortOrder
     FROM MasterPrefixes
     WHERE UPPER(TRIM(PrefixCode)) NOT IN ('SSS', 'Q01E501', 'Q01E502')
       AND UPPER(TRIM(TypeName)) <> 'CONTRL'
     ORDER BY SortOrder ASC, PrefixCode ASC`,
  );
  return rows.map((r) => ({
    prefixCode: r.PrefixCode,
    typeName: r.TypeName,
    description: r.Description ?? null,
    statCategory: r.StatCategory ?? null,
    isSegmented: Number(r.IsSegmented ?? 0) === 1,
    sortOrder: Number(r.SortOrder ?? 0),
  }));
}
