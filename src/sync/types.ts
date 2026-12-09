import type { UserRoleKind } from '../db/types';

export interface ServerPingResponse {
  status: string;
  app: string;
  version: string;
  serverTimeUtc: string;
  dbLastModifiedUtc: string;
}

export interface ServerLoginResponse {
  token: string;
  userName: string;
  role: UserRoleKind;
  expiresAtUtc: string;
}

export interface EncryptedFinanceEnvelope {
  alg: string;
  kdf: string;
  iterations: number;
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
  tagBase64: string;
}

export interface EncryptedFinanceBundleRecord {
  financeBundle: EncryptedFinanceEnvelope;
  syncedAtUtc: string;
}

export interface EncryptedCostsBundleRecord {
  costsBundle: EncryptedFinanceEnvelope;
  syncedAtUtc: string;
}

export interface CompanionCostsPayload {
  partCosts: Record<string, number>;
}

export interface CompanionFinanceCurrency {
  currencyCode: string;
  currencyName: string;
  currencySymbol: string;
  exchangeRateToUsd: number;
  isBaseCurrency: boolean;
  isActive: boolean;
}

export interface CompanionFinanceCashbox {
  cashboxId: number;
  cashboxName: string;
  currencyCode: string;
  openingBalance: number;
  currentBalance: number;
  isActive: boolean;
}

export interface CompanionFinanceInvoice {
  invoiceId: number;
  docNumber: string;
  docStage: string;
  docStatus: string;
  partyId: number;
  docDate: string;
  netTotal: number;
  paidAmount: number;
  currencyCode: string;
  exchangeRate: number;
}

export interface CompanionFinancePartyBalance {
  currencyCode: string;
  totalForUs: number;
  totalAgainstUs: number;
  netBalance: number;
  estimatedUsdBalance: number;
}

export interface CompanionFinanceParty {
  partyId: number;
  partyName: string;
  partyRole: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  estimatedUsdNetBalance: number;
  openInvoiceCount: number;
  balancesByCurrency: CompanionFinancePartyBalance[];
}

export interface CompanionFinanceOrder {
  orderId: number;
  partyId: number;
  productId: string | null;
  customPartName: string | null;
  orderedQty: number;
  agreedPrice: number;
  orderDate: string;
  orderStatus: string;
  orderNotes: string | null;
}

export interface CompanionFinancePayload {
  partCosts: Record<string, number>;
  currencies: CompanionFinanceCurrency[];
  cashboxes: CompanionFinanceCashbox[];
  invoices: CompanionFinanceInvoice[];
  parties: CompanionFinanceParty[];
  orders: CompanionFinanceOrder[];
}

export interface StockAdjustRequest {
  partId: string;
  delta: number;
  reason?: string;
}

export interface StockAdjustResponse {
  partId: string;
  previousQuantity: number;
  newQuantity: number;
  updatedAtUtc: string;
}

export interface ApiErrorShape {
  errorCode: string;
  messageEn: string;
  messageAr: string;
}
