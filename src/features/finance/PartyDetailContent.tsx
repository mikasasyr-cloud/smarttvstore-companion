import type { Database } from 'sql.js';
import { MapPin, Phone, X } from 'lucide-react';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getPartyDetail } from '../../db/queries/parties';
import { useI18n } from '../../i18n';
import {
  formatDocStage,
  formatDocStatus,
  formatPartyRole,
  formatTxType,
} from '../../i18n/labels';
import { buildPartyDetailFromPayload } from '../../sync/financeAdapter';
import type { CompanionFinancePayload } from '../../sync/types';

interface PartyDetailContentProps {
  db: Database;
  partyId: number | null;
  decryptedFinance: CompanionFinancePayload | null;
  showCloseButton: boolean;
  onClose?: () => void;
}

export function PartyDetailContent({
  db,
  partyId,
  decryptedFinance,
  showCloseButton,
  onClose,
}: PartyDetailContentProps) {
  const { t, lang } = useI18n();
  const detail = useMemo(() => {
    if (partyId === null) return null;
    return decryptedFinance
      ? buildPartyDetailFromPayload(decryptedFinance, partyId)
      : getPartyDetail(db, partyId);
  }, [db, partyId, decryptedFinance]);

  if (partyId === null || !detail) {
    return (
      <div className="card text-muted" style={{ textAlign: 'center', padding: '2rem' }}>
        {t.selectItemPrompt}
      </div>
    );
  }

  return (
    <div className="stack-md">
      <div className="row-between">
        <div>
          <h2 className="text-primary-title">{detail.partyName}</h2>
          <span className="badge">{formatPartyRole(detail.partyRole, lang)}</span>
        </div>
        {showCloseButton && onClose && (
          <button type="button" className="btn btn-sm" aria-label={t.closeLabel} onClick={onClose}>
            <X size={16} />
          </button>
        )}
      </div>

      {(detail.phones.length > 0 || detail.addresses.length > 0 || detail.notes) && (
        <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
          {detail.phones.map((p, idx) => (
            <div key={idx} className="row-wrap" style={{ gap: '0.4rem' }}>
              <Phone size={15} style={{ color: 'var(--text-secondary)' }} />
              <Ltr>{p.value}</Ltr> {p.label ? `(${p.label})` : ''}
            </div>
          ))}
          {detail.addresses.map((a, idx) => (
            <div key={idx} className="row-wrap" style={{ gap: '0.4rem' }}>
              <MapPin size={15} style={{ color: 'var(--text-secondary)' }} />
              <span>{a.value} {a.label ? `(${a.label})` : ''}</span>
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
            <div key={b.currencyCode} className="card stack-sm" style={{ padding: '0.625rem' }}>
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
            <div key={inv.invoiceId} className="card row-between" style={{ padding: '0.625rem' }}>
              <div>
                <div className="mono-code"><Ltr>{inv.docNumber}</Ltr></div>
                <div className="text-muted">
                  <Ltr>{inv.docDate.slice(0, 10)}</Ltr> · {formatDocStage(inv.docStage, lang)} ({formatDocStatus(inv.docStatus, lang)})
                </div>
              </div>
              <div style={{ textAlign: 'end' }}>
                <div className="mono-code">
                  <Ltr>{formatMoney(inv.netTotal)} {inv.currencyCode}</Ltr>
                </div>
                <div className="text-muted">
                  <Ltr>{formatMoney(inv.paidAmount)} / {formatMoney(inv.netTotal)}</Ltr>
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
            <div key={tx.transId} className="card row-between" style={{ padding: '0.625rem' }}>
              <div>
                <div><strong>{formatTxType(tx.transType, lang)}</strong></div>
                <div className="text-muted">
                  <Ltr>{tx.transDate.slice(0, 10)}</Ltr>
                  {tx.productId ? <> · <Ltr>{tx.productId}</Ltr></> : ''}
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
  );
}
