import type { Database } from 'sql.js';
import { parseDecimal, round4 } from '../decimal';
import { queryAll, queryOne } from '../sqliteEngine';
import type { CashboxBalance, FinanceSummary, InvoiceSummary } from '../types';

export function getCashboxBalances(db: Database): CashboxBalance[] {
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT
       c.CashboxId,
       c.CashboxName,
       c.CurrencyCode,
       ROUND(CAST(c.OpeningBalance AS REAL), 4) AS OpeningBalance,
       ROUND(CAST(c.CurrentBalance AS REAL), 4) AS CurrentBalance,
       ROUND(
         CAST(c.CurrentBalance AS REAL) /
         CASE
           WHEN UPPER(c.CurrencyCode) = 'USD' THEN 1.0
           WHEN CAST(COALESCE(cur.ExchangeRateToUsd, '1') AS REAL) > 0.0 THEN CAST(cur.ExchangeRateToUsd AS REAL)
           ELSE 1.0
         END,
       4) AS EstimatedUsdBalance,
       ROUND(
         CASE
           WHEN EXISTS (
             SELECT 1 FROM CashboxLedgers l0
             WHERE l0.CashboxId = c.CashboxId
               AND LOWER(l0.MovementType) = 'openingbalance'
           ) THEN 0.0
           ELSE CAST(c.OpeningBalance AS REAL)
         END
         + COALESCE((
             SELECT SUM(CAST(l.AmountIn AS REAL) - CAST(l.AmountOut AS REAL))
             FROM CashboxLedgers l
             WHERE l.CashboxId = c.CashboxId
           ), 0.0),
       4) AS ReconciledBalance,
       c.IsActive
     FROM Cashboxes c
     LEFT JOIN Currencies cur ON UPPER(cur.CurrencyCode) = UPPER(c.CurrencyCode)
     ORDER BY c.IsActive DESC, c.CurrencyCode ASC, c.CashboxId ASC`,
  );

  return rows.map((r) => ({
    cashboxId: Number(r.CashboxId),
    cashboxName: String(r.CashboxName ?? ''),
    currencyCode: String(r.CurrencyCode ?? 'USD'),
    openingBalance: parseDecimal(r.OpeningBalance, 0),
    currentBalance: parseDecimal(r.CurrentBalance, 0),
    reconciledBalance: parseDecimal(r.ReconciledBalance, 0),
    estimatedUsdBalance: parseDecimal(r.EstimatedUsdBalance, 0),
    isActive: Number(r.IsActive ?? 0) === 1,
  }));
}

export function getFinanceSummary(db: Database): FinanceSummary {
  const cashboxes = getCashboxBalances(db);
  const totalTreasuryUsd = round4(
    cashboxes.filter((c) => c.isActive).reduce((acc, c) => acc + c.estimatedUsdBalance, 0),
  );

  const now = new Date();
  const todayPrefix = now.toISOString().slice(0, 10);
  const monthPrefix = now.toISOString().slice(0, 7);

  const invTotals = queryOne<Record<string, unknown>>(
    db,
    `SELECT
       COALESCE(SUM(CASE
         WHEN DocStatus = 'Posted' AND DocStage = 'SalesInvoice' AND substr(DocDate, 1, 10) = ?
         THEN CAST(NetTotal AS REAL) / CASE WHEN CAST(ExchangeRate AS REAL) > 0 THEN CAST(ExchangeRate AS REAL) ELSE 1.0 END
         ELSE 0.0 END), 0.0) AS TodaySalesUsd,
       COALESCE(SUM(CASE
         WHEN DocStatus = 'Posted' AND DocStage = 'SalesInvoice' AND substr(DocDate, 1, 7) = ?
         THEN CAST(NetTotal AS REAL) / CASE WHEN CAST(ExchangeRate AS REAL) > 0 THEN CAST(ExchangeRate AS REAL) ELSE 1.0 END
         ELSE 0.0 END), 0.0) AS MonthSalesUsd,
       COALESCE(SUM(CASE
         WHEN DocStatus = 'Posted' AND DocStage = 'PurchaseInvoice' AND substr(DocDate, 1, 7) = ?
         THEN CAST(NetTotal AS REAL) / CASE WHEN CAST(ExchangeRate AS REAL) > 0 THEN CAST(ExchangeRate AS REAL) ELSE 1.0 END
         ELSE 0.0 END), 0.0) AS MonthPurchasesUsd
     FROM InvoiceHeaders`,
    [todayPrefix, monthPrefix, monthPrefix],
  );

  const expRow = queryOne<{ MonthExpensesUsd: number }>(
    db,
    `SELECT COALESCE(SUM(
       CAST(Amount AS REAL) / CASE WHEN CAST(ExchangeRate AS REAL) > 0 THEN CAST(ExchangeRate AS REAL) ELSE 1.0 END
     ), 0.0) AS MonthExpensesUsd
     FROM Expenses
     WHERE ApprovalStatus = 'Approved' AND substr(ExpenseDate, 1, 7) = ?`,
    [monthPrefix],
  );

  const recentRows = queryAll<Record<string, unknown>>(
    db,
    `SELECT
       ih.InvoiceId, ih.DocNumber, ih.DocStage, ih.DocStatus,
       ih.PartyId, par.PartyName, ih.DocDate,
       ih.NetTotal, ih.PaidAmount, ih.CurrencyCode, ih.ExchangeRate
     FROM InvoiceHeaders ih
     JOIN Parties par ON par.PartyId = ih.PartyId
     WHERE ih.DocStatus <> 'Cancelled'
     ORDER BY ih.DocDate DESC, ih.InvoiceId DESC
     LIMIT 15`,
  );

  const recentInvoices: InvoiceSummary[] = recentRows.map((r) => ({
    invoiceId: Number(r.InvoiceId),
    docNumber: String(r.DocNumber ?? ''),
    docStage: String(r.DocStage ?? ''),
    docStatus: String(r.DocStatus ?? ''),
    partyId: Number(r.PartyId),
    partyName: String(r.PartyName ?? ''),
    docDate: String(r.DocDate ?? ''),
    netTotal: parseDecimal(r.NetTotal, 0),
    paidAmount: parseDecimal(r.PaidAmount, 0),
    currencyCode: String(r.CurrencyCode ?? 'USD'),
    exchangeRate: parseDecimal(r.ExchangeRate, 1),
  }));

  return {
    cashboxes,
    totalTreasuryUsd,
    todaySalesUsd: round4(parseDecimal(invTotals?.TodaySalesUsd, 0)),
    monthSalesUsd: round4(parseDecimal(invTotals?.MonthSalesUsd, 0)),
    monthPurchasesUsd: round4(parseDecimal(invTotals?.MonthPurchasesUsd, 0)),
    monthExpensesUsd: round4(parseDecimal(expRow?.MonthExpensesUsd, 0)),
    recentInvoices,
  };
}
