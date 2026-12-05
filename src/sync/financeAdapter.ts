import type { Database } from 'sql.js';
import { parseContactLines, round4 } from '../db/decimal';
import { queryAll } from '../db/sqliteEngine';
import type {
  CashboxBalance,
  CustomerOrderRow,
  FinanceSummary,
  InvoiceSummary,
  PartyDetail,
  PartySummary,
} from '../db/types';
import type { CompanionFinancePayload } from './types';

function buildRateMap(payload: CompanionFinancePayload): Map<string, number> {
  const map = new Map<string, number>();
  for (const cur of payload.currencies) {
    const rate = cur.exchangeRateToUsd > 0 ? cur.exchangeRateToUsd : 1;
    map.set(cur.currencyCode.trim().toUpperCase(), rate);
  }
  return map;
}

export function buildFinanceSummaryFromPayload(
  payload: CompanionFinancePayload,
): FinanceSummary {
  const rateMap = buildRateMap(payload);
  const partyNameMap = new Map(payload.parties.map((p) => [p.partyId, p.partyName]));

  const cashboxes: CashboxBalance[] = payload.cashboxes.map((c) => {
    const cur = c.currencyCode.trim().toUpperCase() || 'USD';
    const rate = cur === 'USD' ? 1 : (rateMap.get(cur) ?? 1);
    return {
      cashboxId: c.cashboxId,
      cashboxName: c.cashboxName,
      currencyCode: c.currencyCode,
      openingBalance: c.openingBalance,
      currentBalance: c.currentBalance,
      reconciledBalance: c.currentBalance,
      estimatedUsdBalance: round4(c.currentBalance / rate),
      isActive: c.isActive,
    };
  });

  const totalTreasuryUsd = round4(
    cashboxes.filter((c) => c.isActive).reduce((acc, c) => acc + c.estimatedUsdBalance, 0),
  );

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const monthPrefix = todayPrefix.slice(0, 7);
  let todaySalesUsd = 0;
  let monthSalesUsd = 0;
  let monthPurchasesUsd = 0;

  for (const inv of payload.invoices) {
    if (inv.docStatus !== 'Posted') continue;
    const rate = inv.exchangeRate > 0 ? inv.exchangeRate : 1;
    const usd = inv.netTotal / rate;
    if (inv.docStage === 'SalesInvoice') {
      if (inv.docDate.startsWith(todayPrefix)) todaySalesUsd += usd;
      if (inv.docDate.startsWith(monthPrefix)) monthSalesUsd += usd;
    } else if (inv.docStage === 'PurchaseInvoice') {
      if (inv.docDate.startsWith(monthPrefix)) monthPurchasesUsd += usd;
    }
  }

  const recentInvoices: InvoiceSummary[] = payload.invoices
    .filter((i) => i.docStatus !== 'Cancelled')
    .slice(0, 15)
    .map((inv) => ({
      ...inv,
      partyName: partyNameMap.get(inv.partyId) ?? `#${inv.partyId}`,
    }));

  return {
    cashboxes,
    totalTreasuryUsd,
    todaySalesUsd: round4(todaySalesUsd),
    monthSalesUsd: round4(monthSalesUsd),
    monthPurchasesUsd: round4(monthPurchasesUsd),
    monthExpensesUsd: 0,
    recentInvoices,
  };
}

export function buildPartiesFromPayload(
  payload: CompanionFinancePayload,
  params: { search: string; filter: 'all' | 'for_us' | 'against_us' },
): PartySummary[] {
  const q = params.search.trim().toLowerCase();
  const list: PartySummary[] = [];

  for (const p of payload.parties) {
    if (q) {
      const hay = `${p.partyName} ${p.phone ?? ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    if (params.filter === 'for_us' && p.estimatedUsdNetBalance <= 0.0001) continue;
    if (params.filter === 'against_us' && p.estimatedUsdNetBalance >= -0.0001) continue;

    list.push({
      partyId: p.partyId,
      partyName: p.partyName,
      partyRole: p.partyRole,
      phone: p.phone,
      address: p.address,
      balances: p.balancesByCurrency.map((b) => ({ ...b, lastActivityDate: null })),
      totalEstimatedUsd: p.estimatedUsdNetBalance,
      openInvoiceCount: p.openInvoiceCount,
      lastActivityDate: null,
    });
  }

  list.sort((a, b) => Math.abs(b.totalEstimatedUsd) - Math.abs(a.totalEstimatedUsd));
  return list;
}

export function buildPartyDetailFromPayload(
  payload: CompanionFinancePayload,
  partyId: number,
): PartyDetail | null {
  const p = payload.parties.find((x) => x.partyId === partyId);
  if (!p) return null;

  const recentInvoices: InvoiceSummary[] = payload.invoices
    .filter((i) => i.partyId === partyId && i.docStatus !== 'Cancelled')
    .slice(0, 20)
    .map((inv) => ({ ...inv, partyName: p.partyName }));

  return {
    partyId: p.partyId,
    partyName: p.partyName,
    partyRole: p.partyRole,
    phones: parseContactLines(p.phone),
    addresses: parseContactLines(p.address),
    notes: p.notes,
    balances: p.balancesByCurrency.map((b) => ({ ...b, lastActivityDate: null })),
    totalEstimatedUsd: p.estimatedUsdNetBalance,
    recentInvoices,
    recentTransactions: [],
  };
}

export function buildOrdersFromPayload(
  payload: CompanionFinancePayload,
  db: Database,
  params: { statusFilter: 'active' | 'completed' | 'all'; expiryDays?: number },
): CustomerOrderRow[] {
  const expiryDays = params.expiryDays ?? 15;
  const partyMap = new Map(payload.parties.map((p) => [p.partyId, p.partyName]));
  const partRows = queryAll<{
    ProductId1: string;
    SortId: string | null;
    Location: string | null;
    Quantity: number;
  }>(db, `SELECT ProductId1, SortId, Location, Quantity FROM ProductModels`);
  const partMap = new Map(partRows.map((r) => [r.ProductId1, r]));

  const nowMs = Date.now();
  const expiryMs = expiryDays * 24 * 60 * 60 * 1000;

  return payload.orders
    .map((ord): CustomerOrderRow => {
      const part = ord.productId ? partMap.get(ord.productId) : undefined;
      const status =
        ord.orderStatus.trim().toLowerCase() === 'pending' ? 'Open' : ord.orderStatus;
      const parsedMs = Date.parse(ord.orderDate);
      const isOverdue =
        (status === 'Open' || status === 'Reserved') &&
        Number.isFinite(parsedMs) &&
        nowMs - parsedMs > expiryMs;

      return {
        orderId: ord.orderId,
        productId: ord.productId,
        sortId: part?.SortId ?? null,
        partLocation: part?.Location ?? null,
        customPartName: ord.customPartName,
        partyId: ord.partyId,
        partyName: partyMap.get(ord.partyId) ?? `#${ord.partyId}`,
        orderedQty: ord.orderedQty,
        storeQty: Number(part?.Quantity ?? 0),
        agreedPrice: ord.agreedPrice,
        orderDate: ord.orderDate,
        orderStatus: status,
        orderNotes: ord.orderNotes,
        isOverdue,
      };
    })
    .filter((o) => {
      if (params.statusFilter === 'active') {
        return o.orderStatus === 'Open' || o.orderStatus === 'Reserved';
      }
      if (params.statusFilter === 'completed') {
        return o.orderStatus === 'Completed' || o.orderStatus === 'Cancelled';
      }
      return true;
    });
}
