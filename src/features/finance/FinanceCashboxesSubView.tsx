import type { Database } from 'sql.js';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getFinanceSummary } from '../../db/queries/cashboxes';
import { useI18n } from '../../i18n';
import { formatDocStage, formatDocStatus } from '../../i18n/labels';
import { buildFinanceSummaryFromPayload } from '../../sync/financeAdapter';
import type { CompanionFinancePayload } from '../../sync/types';

export function FinanceCashboxesSubView({
  db,
  decryptedFinance,
}: {
  db: Database;
  decryptedFinance: CompanionFinancePayload | null;
}) {
  const { t, lang } = useI18n();
  const summary = useMemo(
    () =>
      decryptedFinance
        ? buildFinanceSummaryFromPayload(decryptedFinance)
        : getFinanceSummary(db),
    [db, decryptedFinance],
  );

  return (
    <div className="stack-md">
      <div className="grid-2">
        <div className="card stack-sm" style={{ borderColor: 'var(--accent-border)' }}>
          <span className="text-muted">{t.totalTreasuryUsd}</span>
          <strong style={{ fontSize: '1.3rem', color: 'var(--accent)' }}>
            <Ltr>${formatMoney(summary.totalTreasuryUsd)}</Ltr>
          </strong>
        </div>
        <div className="card stack-sm">
          <span className="text-muted">{t.todaySalesUsd}</span>
          <strong style={{ fontSize: '1.2rem' }}>
            <Ltr>${formatMoney(summary.todaySalesUsd)}</Ltr>
          </strong>
        </div>
        <div className="card stack-sm">
          <span className="text-muted">{t.monthSalesUsd}</span>
          <strong style={{ fontSize: '1.15rem', color: 'var(--success-text)' }}>
            <Ltr>${formatMoney(summary.monthSalesUsd)}</Ltr>
          </strong>
        </div>
        <div className="card stack-sm">
          <span className="text-muted">{t.monthPurchasesUsd} / {t.monthExpensesUsd}</span>
          <strong style={{ fontSize: '1.05rem', color: 'var(--danger-text)' }}>
            <Ltr>
              ${formatMoney(summary.monthPurchasesUsd)} / ${formatMoney(summary.monthExpensesUsd)}
            </Ltr>
          </strong>
        </div>
      </div>

      <div className="grid-2">
        {summary.cashboxes.map((cb) => (
          <div key={cb.cashboxId} className="card stack-sm">
            <div className="row-between">
              <strong>{cb.cashboxName}</strong>
              <div className="row-wrap">
                <span className="badge badge-accent"><Ltr>{cb.currencyCode}</Ltr></span>
                {!cb.isActive && <span className="badge">{t.inactiveLabel}</span>}
              </div>
            </div>

            <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>
              <Ltr>{formatMoney(cb.currentBalance)} {cb.currencyCode}</Ltr>
            </div>

            <div className="row-between text-muted">
              <span>{t.cashboxOpening}: <Ltr>{formatMoney(cb.openingBalance)}</Ltr></span>
              <span>{t.cashboxReconciled}: <Ltr>{formatMoney(cb.reconciledBalance)}</Ltr></span>
            </div>
          </div>
        ))}
      </div>

      <div className="card stack-sm">
        <h3 className="text-primary-title">{t.recentInvoicesTitle}</h3>
        {summary.recentInvoices.length === 0 ? (
          <div className="text-muted">{t.noResults}</div>
        ) : (
          summary.recentInvoices.map((inv) => (
            <div
              key={inv.invoiceId}
              className="row-between"
              style={{
                padding: '0.5rem 0',
                borderBottom: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div className="mono-code"><Ltr>{inv.docNumber}</Ltr> · {inv.partyName}</div>
                <div className="text-muted">
                  <Ltr>{inv.docDate.slice(0, 10)}</Ltr> · {formatDocStage(inv.docStage, lang)} ({formatDocStatus(inv.docStatus, lang)})
                </div>
              </div>
              <strong className="mono-code">
                <Ltr>{formatMoney(inv.netTotal)} {inv.currencyCode}</Ltr>
              </strong>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
