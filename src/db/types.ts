export interface DbMetadata {
  fileName: string;
  fileSizeBytes: number;
  importedAtIso: string;
  partsCount: number;
  tvsCount: number;
  panelsCount: number;
}

export interface ProductModel {
  productId1: string;
  sortId: string | null;
  location: string | null;
  productId2: string | null;
  type: string | null;
  quantity: number;
  unit: string | null;
  picture: string | null;
  specifications: string | null;
  portLayout: string | null;
  ledLayout: string | null;
  cost: number;
  price: number;
  note: string | null;
  backstockQty: number;
  backstockNote: string | null;
  forSearch: string | null;
}

export interface TvModel {
  tvId: string;
  tvBrand: string | null;
  displayType: string | null;
  tvModelName: string | null;
  size: string | null;
  model: string | null;
  primaryModel: string;
  chassisModel: string | null;
  versionNo: string | null;
  panel: string | null;
  mainboard: string | null;
  power: string | null;
  tCon: string | null;
}

export interface PanelInfo {
  panelId1: string;
  brand: string | null;
  size: string | null;
  panelId2: string | null;
  stickerId: string | null;
  resolution: string | null;
  connectorType: string | null;
  signalInterface: string | null;
  mainCof: string | null;
  numOfMc: number | null;
  secondCof: string | null;
}

export interface PartReservationInfo {
  orderId: number;
  partyId: number;
  partyName: string;
  orderedQty: number;
  orderStatus: string;
  orderDate: string;
}

export interface PartDetail {
  part: ProductModel;
  linkedTvs: TvModel[];
  reservations: PartReservationInfo[];
  matchedPanels: PanelInfo[];
}

export interface TvDetail {
  tv: TvModel;
  linkedParts: ProductModel[];
  matchedPanels: PanelInfo[];
}

export interface PanelDetail {
  panel: PanelInfo;
  matchingTvs: TvModel[];
}

export interface MasterTypeOption {
  typeName: string;
  sortOrder: number;
}

export interface MasterPrefixRow {
  prefixCode: string;
  typeName: string;
  description: string | null;
  statCategory: string | null;
  isSegmented: boolean;
  sortOrder: number;
}

export interface ContactLine {
  value: string;
  label: string | null;
  print: boolean;
}

export interface StoreSettingsProfile {
  storeName: string;
  storeNameAr: string;
  storeNameEn: string;
  storeTagline: string | null;
  phones: ContactLine[];
  addresses: ContactLine[];
  warrantyNote: string | null;
  logoDataUri: string | null;
  ordersExpiryDays: number;
}

export interface TvModelPrefixDto {
  id: string;
  brand: string;
  screenType: string;
  prefixCode: string;
  description: string;
  sortOrder: number;
}

export type ShopGuideCategoryKey =
  | 'TvInspection'
  | 'CodingAndIds'
  | 'EntryAndPanels'
  | 'LinkingAndOrders';

export interface ShopGuideRuleDto {
  id: string;
  categoryKey: ShopGuideCategoryKey;
  relatedPartType: string;
  sortOrder: number;
  ruleTextAr: string;
  ruleTextEn: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export interface CashboxBalance {
  cashboxId: number;
  cashboxName: string;
  currencyCode: string;
  openingBalance: number;
  currentBalance: number;
  reconciledBalance: number;
  estimatedUsdBalance: number;
  isActive: boolean;
}

export interface InvoiceSummary {
  invoiceId: number;
  docNumber: string;
  docStage: string;
  docStatus: string;
  partyId: number;
  partyName: string;
  docDate: string;
  netTotal: number;
  paidAmount: number;
  currencyCode: string;
  exchangeRate: number;
}

export interface FinanceSummary {
  cashboxes: CashboxBalance[];
  totalTreasuryUsd: number;
  todaySalesUsd: number;
  monthSalesUsd: number;
  monthPurchasesUsd: number;
  monthExpensesUsd: number;
  recentInvoices: InvoiceSummary[];
}

export interface PartyCurrencyBalance {
  currencyCode: string;
  totalForUs: number;
  totalAgainstUs: number;
  netBalance: number;
  estimatedUsdBalance: number;
  lastActivityDate: string | null;
}

export interface PartySummary {
  partyId: number;
  partyName: string;
  partyRole: string;
  phone: string | null;
  address: string | null;
  balances: PartyCurrencyBalance[];
  totalEstimatedUsd: number;
  openInvoiceCount: number;
  lastActivityDate: string | null;
}

export interface AccountTransactionRow {
  transId: number;
  transDate: string;
  transType: string;
  productId: string | null;
  customItemName: string | null;
  qty: number;
  amountForUs: number;
  amountAgainstUs: number;
  currencyCode: string;
  transNotes: string | null;
}

export interface PartyDetail {
  partyId: number;
  partyName: string;
  partyRole: string;
  phones: ContactLine[];
  addresses: ContactLine[];
  notes: string | null;
  balances: PartyCurrencyBalance[];
  totalEstimatedUsd: number;
  recentInvoices: InvoiceSummary[];
  recentTransactions: AccountTransactionRow[];
}

export type UserRoleKind = 'Admin' | 'Operator' | 'Viewer' | 'RepairTechnician';

export interface AppUserRecord {
  userName: string;
  passwordHash: string;
  passwordSalt: string;
  userRole: UserRoleKind;
  userNote: string | null;
  failedAttempts: number;
  lockoutUntil: string | null;
  isDisabled: boolean;
}

export interface AuthSession {
  userName: string;
  role: UserRoleKind;
  isPrivacyLocked: boolean;
  token?: string;
  tokenExpiresAtUtc?: string;
}

export type StockStatusLevel = 'in_stock' | 'low' | 'out';
export type StockFilterMode = 'in_stock' | 'all' | 'low' | 'out' | 'backstock';
export type InventorySortMode = 'sortIdAsc' | 'newest' | 'qty_desc' | 'qty_asc';

export interface CustomerOrderRow {
  orderId: number;
  productId: string | null;
  sortId: string | null;
  partLocation: string | null;
  customPartName: string | null;
  partyId: number;
  partyName: string;
  orderedQty: number;
  storeQty: number;
  agreedPrice: number;
  orderDate: string;
  orderStatus: 'Open' | 'Reserved' | 'Completed' | 'Cancelled' | string;
  orderNotes: string | null;
  isOverdue: boolean;
}
