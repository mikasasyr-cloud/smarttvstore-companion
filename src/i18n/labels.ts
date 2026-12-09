import type { UserRoleKind } from '../db/types';
import type { Lang, Translations } from './types';

const STAGE_AR: Record<string, string> = {
  salesinvoice: 'فاتورة مبيعات',
  purchaseinvoice: 'فاتورة مشتريات',
  salesreturn: 'مرتجع مبيعات',
  purchasereturn: 'مرتجع مشتريات',
  quotation: 'عرض سعر',
};

const STAGE_EN: Record<string, string> = {
  salesinvoice: 'Sales Invoice',
  purchaseinvoice: 'Purchase Invoice',
  salesreturn: 'Sales Return',
  purchasereturn: 'Purchase Return',
  quotation: 'Quotation',
};

const STATUS_AR: Record<string, string> = {
  posted: 'مرحّلة',
  draft: 'مسودة',
  cancelled: 'ملغاة',
  open: 'مفتوح',
  reserved: 'محجوز',
  completed: 'مكتمل',
  pending: 'قيد الانتظار',
};

const STATUS_EN: Record<string, string> = {
  posted: 'Posted',
  draft: 'Draft',
  cancelled: 'Cancelled',
  open: 'Open',
  reserved: 'Reserved',
  completed: 'Completed',
  pending: 'Pending',
};

const PARTY_ROLE_AR: Record<string, string> = {
  customer: 'عميل',
  supplier: 'مورد',
  both: 'عميل ومورد',
};

const PARTY_ROLE_EN: Record<string, string> = {
  customer: 'Customer',
  supplier: 'Supplier',
  both: 'Both',
};

const TX_TYPE_AR: Record<string, string> = {
  ...STAGE_AR,
  invoicereceipt: 'سند قبض فاتورة',
  invoicepayment: 'سند دفع فاتورة',
  voucherreceipt: 'سند قبض',
  voucherpayment: 'سند دفع',
  receipt_reversal: 'عكس سند قبض',
  payment_reversal: 'عكس سند دفع',
};

export function formatUnitLabel(unit: string | null, lang: Lang): string {
  const norm = (unit ?? '').trim().toLowerCase();
  if (!norm || norm === 'pcs' || norm === 'piece' || norm === 'pieces' || norm === 'pc') {
    return lang === 'ar' ? 'قطعة' : 'Pcs';
  }
  return unit!.trim();
}

export function formatDocStage(stage: string, lang: Lang): string {
  const key = stage.trim().toLowerCase();
  return (lang === 'ar' ? STAGE_AR[key] : STAGE_EN[key]) ?? stage;
}

export function formatDocStatus(status: string, lang: Lang): string {
  const key = status.trim().toLowerCase();
  return (lang === 'ar' ? STATUS_AR[key] : STATUS_EN[key]) ?? status;
}

export function formatPartyRole(role: string, lang: Lang): string {
  const key = role.trim().toLowerCase();
  return (lang === 'ar' ? PARTY_ROLE_AR[key] : PARTY_ROLE_EN[key]) ?? role;
}

export function formatTxType(txType: string, lang: Lang): string {
  const key = txType.trim().toLowerCase();
  if (lang === 'ar') return TX_TYPE_AR[key] ?? txType;
  return txType;
}

export function formatUserRole(role: UserRoleKind, t: Translations): string {
  if (role === 'Admin') return t.roleAdmin;
  if (role === 'Viewer') return t.roleViewer;
  if (role === 'RepairTechnician') return t.roleRepairTechnician;
  return t.roleOperator;
}

export function formatRelativeTime(isoDate: string, t: Translations): string {
  const ms = Date.parse(isoDate);
  if (!Number.isFinite(ms)) return isoDate.slice(0, 16);
  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return t.justNow;
  if (diffMin < 60) return t.minutesAgo.replace('{n}', String(diffMin));
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return t.hoursAgo.replace('{n}', String(diffHours));
  const diffDays = Math.floor(diffHours / 24);
  return t.daysAgo.replace('{n}', String(diffDays));
}

const PART_TYPE_COLORS: Record<string, string> = {
  control: '#3b5bdb',
  main: '#3b5bdb',
  power: '#d97706',
  't-con': '#0891b2',
  tcon: '#0891b2',
  led: '#059669',
  inverter: '#7c3aed',
  plasma: '#db2777',
};

const GUIDE_TYPE_AR: Record<string, string> = {
  general: 'عام',
  control: 'كونترول',
  main: 'كونترول',
  mainboard: 'كونترول',
  power: 'بور',
  't-con': 'تيكون',
  tcon: 'تيكون',
  led: 'ليد',
  plasma: 'بلازما',
  inverter: 'إنفرتر',
  panel: 'شاشة',
  tv: 'تلفاز',
};

export function formatGuidePartType(partType: string, lang: Lang): string {
  const clean = partType.trim();
  if (!clean || lang !== 'ar') return clean;
  const key = clean.toLowerCase();
  if (GUIDE_TYPE_AR[key]) return GUIDE_TYPE_AR[key];
  for (const [k, arLabel] of Object.entries(GUIDE_TYPE_AR)) {
    if (key.includes(k)) return arLabel;
  }
  return clean;
}

export function getPartTypeColor(typeName: string | null): string {
  const norm = (typeName ?? '').trim().toLowerCase();
  for (const [k, color] of Object.entries(PART_TYPE_COLORS)) {
    if (norm.includes(k)) return color;
  }
  return '#64748b';
}
