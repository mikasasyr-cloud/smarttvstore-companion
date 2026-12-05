import type { Database } from 'sql.js';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getPartyDetail } from '../../db/queries/parties';
import { useI18n } from '../../i18n';

interface PartyDetailSheetProps {
  db: Database;
  partyId: number | null;
  onClose: () => void;
}

export function PartyDetailSheet({ db, partyId, onClose }: PartyDetailSheetProps) {
  const { t } = useI18n();
  const detail = useMemo(
    () => (partyId !== null ? getPartyDetail(db, partyId) : null),
    [db, partyId],
  );

  if (partyId === null || !detail) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <h2 className="text-primary-title">{detail.partyName}</h2>
            <span className="badge">{detail.partyRole}</span>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            {t.closeLabel}
          </button>
        </div>

        {(detail.phones.length > 0 || detail.addresses.length > 0 || detail.notes) && (
          <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
            {detail.phones.map((p, idx) => (
              <div key={idx}>
                📞 <Ltr>{p.value}</Ltr> {p.label ? `(${p.label})` : ''}
              </div>
            ))}
            {detail.addresses.map((a, idx) => (
              <div key={idx}>
                📍 {a.value} {a.label ? `(${a.label})` : ''}
              </div>
            ))}
            {detail.notes && <div className="text-muted">{detail.notes}</div>}
          </div>
        )}

        <div className="stack-sm">
          {detail.balances.length === 0 ? (
            <div className="badge">{t.settledLabel}</div>
          ) : (
            detail.balances.map((b) => (
              <div key={b.currencyCode} className="card stack-sm" style={{ padding: 10 }}>
                <div className="row-between">
                  <strong><Ltr>{b.currencyCode}</Ltr></strong>
                  <span
                    className={`badge ${
                      b.netBalance > 0.0001
                        ? 'badge-success'
                        : b.netBalance < -0.0001
                          ? 'badge-danger'
                          : ''
                    }`}
                  >
                    {t.netLabel}: <Ltr>{formatMoney(b.netBalance)} {b.currencyCode}</Ltr>
                  </span>
                </div>
                <div className="row-wrap text-muted">
                  <span>{t.forUsLabel}: <Ltr>{formatMoney(b.totalForUs)}</Ltr></span>
                  <span>·</span>
                  <span>{t.againstUsLabel}: <Ltr>{formatMoney(b.totalAgainstUs)}</Ltr></span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="stack-sm">
          <h3 className="text-primary-title">{t.partyInvoicesTitle}</h3>
          {detail.recentInvoices.length === 0 ? (
            <div className="text-muted">{t.noResults}</div>
          ) : (
            detail.recentInvoices.map((inv) => (
              <div key={inv.invoiceId} className="card row-between" style={{ padding: 10 }}>
                <div>
                  <div className="mono-code"><Ltr>{inv.docNumber}</Ltr></div>
                  <div className="text-muted">
                    <Ltr>{inv.docDate.slice(0, 10)}</Ltr> · {inv.docStage}
                  </div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <div className="mono-code">
                    <Ltr>{formatMoney(inv.netTotal)} {inv.currencyCode}</Ltr>
                  </div>
                  <div className="text-muted">
                    {formatMoney(inv.paidAmount)} / {formatMoney(inv.netTotal)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="stack-sm">
          <h3 className="text-primary-title">{t.partyTransactionsTitle}</h3>
          {detail.recentTransactions.length === 0 ? (
            <div className="text-muted">{t.noResults}</div>
          ) : (
            detail.recentTransactions.map((tx) => (
              <div key={tx.transId} className="card row-between" style={{ padding: 10 }}>
                <div>
                  <div><strong><Ltr>{tx.transType}</Ltr></strong></div>
                  <div className="text-muted">
                    <Ltr>{tx.transDate.slice(0, 10)}</Ltr>
                    {tx.productId ? ` · ${tx.productId}` : ''}
                    {tx.transNotes ? ` · ${tx.transNotes}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'end' }}>
                  {tx.amountForUs > 0 && (
                    <span className="badge badge-success">
                      +<Ltr>{formatMoney(tx.amountForUs)} {tx.currencyCode}</Ltr>
                    </span>
                  )}
                  {tx.amountAgainstUs > 0 && (
                    <span className="badge badge-danger">
                      -<Ltr>{formatMoney(tx.amountAgainstUs)} {tx.currencyCode}</Ltr>
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
