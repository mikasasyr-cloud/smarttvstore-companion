import type { UserRoleKind } from '../db/types';

export function resolveEffectivePartCost(
  canViewCost: boolean,
  decryptedPartCosts: Record<string, number> | null,
  partId: string,
  dbCost: number,
): number | null {
  if (!canViewCost) return null;
  if (decryptedPartCosts && Object.prototype.hasOwnProperty.call(decryptedPartCosts, partId)) {
    return decryptedPartCosts[partId];
  }
  return dbCost;
}

export function shouldUseSinglePasswordUnlock(params: {
  role: UserRoleKind | undefined;
  hasDecryptedFinance: boolean;
  hasCachedEncryptedFinance: boolean;
}): boolean {
  if (params.role !== 'Admin') return false;
  return !params.hasDecryptedFinance && params.hasCachedEncryptedFinance;
}
