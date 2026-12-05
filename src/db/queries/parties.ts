import type { Database } from 'sql.js';
import {
  centsToNumber,
  parseContactLines,
  parseDecimal,
  parseDecimalStringCents,
  round4,
} from '../decimal';
import { queryAll, queryOne } from '../sqliteEngine';
import type {
  AccountTransactionRow,
  PartyCurrencyBalance,
  PartyDetail,
  PartySummary,
} from '../types';

function getCurrencyRateMap(db: Database): Map<string, number> {
  const rows = queryAll<{ CurrencyCode: string; ExchangeRateToUsd: string }>(
    db,
    `SELECT CurrencyCode, ExchangeRateToUsd FROM Currencies`,
  );
  const map = new Map<string, number>();
  for (const r of rows) {
    const rate = parseDecimal(r.ExchangeRateToUsd, 1);
    map.set(r.CurrencyCode.trim().toUpperCase(), rate > 0 ? rate : 1);
  }
  return map;
}

function computePartyCurrencyBalances(
  db: Database,
  partyIdFilter?: number,
): Map<number, PartyCurrencyBalance[]> {
  const rateMap = getCurrencyRateMap(db);
  const where = partyIdFilter !== undefined ? 'WHERE PartyId = ?' : '';
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT PartyId, CurrencyCode, AmountForUs, AmountAgainstUs, TransDate
     FROM AccountTransactions
     ${where}`,
    partyIdFilter !== undefined ? [partyIdFilter] : [],
  );

  const byParty = new Map<
    number,
    Map<string, { forCents: number; againstCents: number; last: string | null }>
  >();

  for (const r of rows) {
    const pid = Number(r.PartyId);
    const cur = String(r.CurrencyCode ?? '').trim().toUpperCase() || 'USD';
    let curMap = byParty.get(pid);
    if (!curMap) {
      curMap = new Map();
      byParty.set(pid, curMap);
    }
    const agg = curMap.get(cur) ?? { forCents: 0, againstCents: 0, last: null };
    agg.forCents += parseDecimalStringCents(r.AmountForUs);
    agg.againstCents += parseDecimalStringCents(r.AmountAgainstUs);
    const dt = r.TransDate ? String(r.TransDate) : null;
    if (dt && (!agg.last || dt > agg.last)) agg.last = dt;
    curMap.set(cur, agg);
  }

  const result = new Map<number, PartyCurrencyBalance[]>();
  for (const [pid, curMap] of byParty.entries()) {
    const list: PartyCurrencyBalance[] = [];
    for (const [currencyCode, agg] of curMap.entries()) {
      const totalForUs = centsToNumber(agg.forCents);
      const totalAgainstUs = centsToNumber(agg.againstCents);
      const netBalance = centsToNumber(agg.forCents - agg.againstCents);
      const rate = currencyCode === 'USD' ? 1 : (rateMap.get(currencyCode) ?? 1);
      const estimatedUsdBalance = round4(netBalance / rate);
      list.push({
        currencyCode,
        totalForUs,
        totalAgainstUs,
        netBalance,
        estimatedUsdBalance,
        lastActivityDate: agg.last,
      });
    }
    list.sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));
    result.set(pid, list);
  }
  return result;
}

export function getPartyBalances(
  db: Database,
  params: { search: string; filter: 'all' | 'for_us' | 'against_us' },
): PartySummary[] {
  const partyRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT PartyId, PartyName, PartyRole, Phone, Address FROM Parties ORDER BY PartyName ASC`,
  );
  const openRows = queryAll<{ PartyId: number; OpenCount: number }>(
    db,
    `SELECT PartyId, COUNT(*) AS OpenCount
     FROM InvoiceHeaders
     WHERE DocStatus = 'Posted'
       AND DocStage <> 'Quotation'
       AND (CAST(NetTotal AS REAL) - CAST(PaidAmount AS REAL)) > 0.0001
     GROUP BY PartyId`,
  );
  const openMap = new Map(openRows.map((r) => [Number(r.PartyId), Number(r.OpenCount)]));
  const balMap = computePartyCurrencyBalances(db);
  const q = params.search.trim().toLowerCase();

  const summaries: PartySummary[] = [];
  for (const r of partyRows) {
    const partyId = Number(r.PartyId);
    const partyName = String(r.PartyName ?? '');
    const phone = r.Phone ? String(r.Phone) : null;
    if (q) {
      const hay = `${partyName} ${phone ?? ''}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }

    const balances = balMap.get(partyId) ?? [];
    const totalEstimatedUsd = round4(balances.reduce((acc, b) => acc + b.estimatedUsdBalance, 0));
    if (params.filter === 'for_us' && totalEstimatedUsd <= 0.0001) continue;
    if (params.filter === 'against_us' && totalEstimatedUsd >= -0.0001) continue;

    let lastActivityDate: string | null = null;
    for (const b of balances) {
      if (b.lastActivityDate && (!lastActivityDate || b.lastActivityDate > lastActivityDate)) {
        lastActivityDate = b.lastActivityDate;
      }
    }

    summaries.push({
      partyId,
      partyName,
      partyRole: String(r.PartyRole ?? 'Customer'),
      phone,
      address: r.Address ? String(r.Address) : null,
      balances,
      totalEstimatedUsd,
      openInvoiceCount: openMap.get(partyId) ?? 0,
      lastActivityDate,
    });
  }

  summaries.sort((a, b) => Math.abs(b.totalEstimatedUsd) - Math.abs(a.totalEstimatedUsd));
  return summaries;
}

export function getPartyDetail(db: Database, partyId: number): PartyDetail | null {
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT * FROM Parties WHERE PartyId = ? LIMIT 1`,
    [partyId],
  );
  if (!row) return null;

  const balances = computePartyCurrencyBalances(db, partyId).get(partyId) ?? [];
  const totalEstimatedUsd = round4(balances.reduce((acc, b) => acc + b.estimatedUsdBalance, 0));

  const invRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT
       ih.InvoiceId, ih.DocNumber, ih.DocStage, ih.DocStatus,
       ih.PartyId, ? AS PartyName, ih.DocDate,
       ih.NetTotal, ih.PaidAmount, ih.CurrencyCode, ih.ExchangeRate
     FROM InvoiceHeaders ih
     WHERE ih.PartyId = ? AND ih.DocStatus <> 'Cancelled'
     ORDER BY ih.DocDate DESC, ih.InvoiceId DESC
     LIMIT 20`,
    [String(row.PartyName ?? ''), partyId],
  );

  const txRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT TransId, TransDate, TransType, ProductId, CustomItemName, Qty,
            AmountForUs, AmountAgainstUs, CurrencyCode, TransNotes
     FROM AccountTransactions
     WHERE PartyId = ?
     ORDER BY TransDate DESC, TransId DESC
     LIMIT 30`,
    [partyId],
  );

  return {
    partyId,
    partyName: String(row.PartyName ?? ''),
    partyRole: String(row.PartyRole ?? 'Customer'),
    phones: parseContactLines(row.Phone ? String(row.Phone) : null),
    addresses: parseContactLines(row.Address ? String(row.Address) : null),
    notes: row.Notes ? String(row.Notes) : null,
    balances,
    totalEstimatedUsd,
    recentInvoices: invRows.map((r) => ({
      invoiceId: Number(r.InvoiceId),
      docNumber: String(r.DocNumber ?? ''),
      docStage: String(r.DocStage ?? ''),
      docStatus: String(r.DocStatus ?? ''),
      partyId,
      partyName: String(r.PartyName ?? ''),
      docDate: String(r.DocDate ?? ''),
      netTotal: parseDecimal(r.NetTotal, 0),
      paidAmount: parseDecimal(r.PaidAmount, 0),
      currencyCode: String(r.CurrencyCode ?? 'USD'),
      exchangeRate: parseDecimal(r.ExchangeRate, 1),
    })),
    recentTransactions: txRows.map(
      (r): AccountTransactionRow => ({
        transId: Number(r.TransId),
        transDate: String(r.TransDate ?? ''),
        transType: String(r.TransType ?? ''),
        productId: r.ProductId ? String(r.ProductId) : null,
        customItemName: r.CustomItemName ? String(r.CustomItemName) : null,
        qty: Number(r.Qty ?? 0),
        amountForUs: parseDecimal(r.AmountForUs, 0),
        amountAgainstUs: parseDecimal(r.AmountAgainstUs, 0),
        currencyCode: String(r.CurrencyCode ?? 'USD'),
        transNotes: r.TransNotes ? String(r.TransNotes) : null,
      }),
    ),
  };
}
