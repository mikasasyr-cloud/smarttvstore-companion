import type { Database } from 'sql.js';
import { MapPin } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getCustomerOrders } from '../../db/queries/orders';
import { useI18n } from '../../i18n';
import { formatDocStatus } from '../../i18n/labels';
import { buildOrdersFromPayload } from '../../sync/financeAdapter';
import type { CompanionFinancePayload } from '../../sync/types';

export function FinanceOrdersSubView({
  db,
  expiryDays,
  decryptedFinance,
}: {
  db: Database;
  expiryDays: number;
  decryptedFinance: CompanionFinancePayload | null;
}) {
  const { t, lang } = useI18n();
  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'all'>('active');

  const orders = useMemo(
    () =>
      decryptedFinance
        ? buildOrdersFromPayload(decryptedFinance, db, { statusFilter, expiryDays })
        : getCustomerOrders(db, { statusFilter, expiryDays }),
    [db, decryptedFinance, statusFilter, expiryDays],
  );

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <div className="orders-filter-chips">
          {(
            [
              { id: 'active', label: t.ordersActive },
              { id: 'completed', label: t.ordersCompleted },
              { id: 'all', label: t.ordersAll },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip ${statusFilter === s.id ? 'active' : ''}`}
              style={{ padding: '0.42rem 0.9rem' }}
              onClick={() => setStatusFilter(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="text-muted" style={{ fontSize: '0.8rem' }}>
          <Ltr>{orders.length}</Ltr> {t.resultsCount}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="card text-muted">{t.noResults}</div>
      ) : (
        <div className="grid-2">
          {orders.map((ord) => (
            <div key={ord.orderId} className="card stack-sm">
              <div className="row-between">
                <strong>{ord.partyName}</strong>
                <div className="row-wrap">
                  <span
                    className={`badge ${
                      ord.orderStatus === 'Completed'
                        ? 'badge-success'
                        : ord.orderStatus === 'Cancelled'
                          ? 'badge-danger'
                          : 'badge-accent'
                    }`}
                  >
                    {formatDocStatus(ord.orderStatus, lang)}
                  </span>
                  {ord.isOverdue && <span className="badge badge-danger">{t.overdueBadge}</span>}
                </div>
              </div>

              <div className="mono-code">
                <Ltr>{ord.productId || ord.customPartName || '—'}</Ltr>
              </div>

              <div className="row-wrap">
                {ord.sortId && <span className="badge badge-accent"><Ltr>{ord.sortId}</Ltr></span>}
                {ord.partLocation && (
                  <span className="badge">
                    <MapPin size={13} />
                    <Ltr>{ord.partLocation}</Ltr>
                  </span>
                )}
              </div>

              <div className="row-between text-muted">
                <span>
                  {t.orderedQtyLabel}: <Ltr>{ord.orderedQty}</Ltr> ({t.storeQtyLabel}: <Ltr>{ord.storeQty}</Ltr>)
                </span>
                <span>
                  {t.agreedPriceLabel}: <Ltr>${formatMoney(ord.agreedPrice)}</Ltr>
                </span>
              </div>

              <div className="text-muted">
                <Ltr>{ord.orderDate.slice(0, 10)}</Ltr>
                {ord.orderNotes ? ` · ${ord.orderNotes}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
