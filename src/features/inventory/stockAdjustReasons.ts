import type { UserRoleKind } from '../../db/types';

export type StockAdjustMode = 'deduct' | 'add';

export interface AdjustPresetReason {
  id: string;
  canonicalAr: string;
  labelEn: string;
}

export const DEDUCT_REASON_PRESETS: readonly AdjustPresetReason[] = [
  { id: 'internal_repair', canonicalAr: 'صيانة داخلية', labelEn: 'Internal Repair' },
  { id: 'tech_test', canonicalAr: 'تجربة فني', labelEn: 'Tech Test' },
  { id: 'damaged', canonicalAr: 'تالف', labelEn: 'Damaged' },
  { id: 'other', canonicalAr: 'أخرى', labelEn: 'Other' },
];

export const ADD_REASON_PRESETS: readonly AdjustPresetReason[] = [
  { id: 'supply', canonicalAr: 'توريد', labelEn: 'Supply' },
  { id: 'repair_return', canonicalAr: 'مرتجع صيانة', labelEn: 'Repair Return' },
  { id: 'customer_return', canonicalAr: 'مرتجع زبون', labelEn: 'Customer Return' },
  { id: 'other', canonicalAr: 'أخرى', labelEn: 'Other' },
];

export function canUserSeeStockAdjust(role: UserRoleKind): boolean {
  return role === 'Admin' || role === 'Operator';
}

export function getPresetsForMode(mode: StockAdjustMode): readonly AdjustPresetReason[] {
  return mode === 'deduct' ? DEDUCT_REASON_PRESETS : ADD_REASON_PRESETS;
}

export function formatStockAdjustReason(presetReasonAr: string, note: string): string {
  const base = presetReasonAr.trim() || 'أخرى';
  const cleanNote = note.trim();
  return cleanNote ? `${base} — ${cleanNote}` : base;
}
