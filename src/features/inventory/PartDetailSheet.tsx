import type { Database } from 'sql.js';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getPartDetail } from '../../db/queries/inventory';
import { useI18n } from '../../i18n';

interface PartDetailSheetProps {
  db: Database;
  productId1: string | null;
  isUnlocked: boolean;
  onClose: () => void;
  onCopy: (text: string) => void;
  onSelectTv: (tvId: string) => void;
}

export function PartDetailSheet({
  db,
  productId1,
  isUnlocked,
  onClose,
  onCopy,
  onSelectTv,
}: PartDetailSheetProps) {
  const { t } = useI18n();
  const detail = useMemo(
    () => (productId1 ? getPartDetail(db, productId1) : null),
    [db, productId1],
  );

  if (!productId1 || !detail) return null;
  const { part, linkedTvs, reservations, matchedPanels } = detail;
  const hasDriveUrl = Boolean(part.picture && /^https?:\/\//i.test(part.picture.trim()));

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <h2 className="text-primary-title mono-code">
              <Ltr>{part.productId1}</Ltr>
            </h2>
            {part.sortId && (
              <span className="badge badge-accent">
                <Ltr>{part.sortId}</Ltr>
              </span>
            )}
          </div>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onCopy(part.productId1)}
            >
              📋 {t.copyCode}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              {t.closeLabel}
            </button>
          </div>
        </div>

        <div className="row-wrap">
          <span className={`badge ${part.quantity > 0 ? 'badge-success' : 'badge-danger'}`}>
            {t.storeQtyLabel}: <Ltr>{part.quantity}</Ltr> {part.unit ?? ''}
          </span>
          {part.backstockQty > 0 && (
            <span className="badge badge-warning">
              {t.backstockLabel}: <Ltr>{part.backstockQty}</Ltr>
            </span>
          )}
          {part.location && (
            <span className="badge">
              {t.locationLabel}: <Ltr>{part.location}</Ltr>
            </span>
          )}
          <span className="badge badge-accent">
            {t.priceLabel}: <Ltr>${formatMoney(part.price)}</Ltr>
          </span>
          {isUnlocked && (
            <span className="badge badge-danger">
              {t.costLabel}: <Ltr>${formatMoney(part.cost)}</Ltr>
            </span>
          )}
        </div>

        <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
          {part.type && (
            <div>
              <span className="text-muted">{t.partTypeLabel}: </span>
              <strong><Ltr>{part.type}</Ltr></strong>
            </div>
          )}
          {part.productId2 && (
            <div>
              <span className="text-muted">{t.partId2Label}: </span>
              <strong className="mono-code"><Ltr>{part.productId2}</Ltr></strong>
            </div>
          )}
          {part.specifications && (
            <div>
              <span className="text-muted">{t.specsLabel}: </span>
              <span><Ltr>{part.specifications}</Ltr></span>
            </div>
          )}
          {part.portLayout && (
            <div>
              <span className="text-muted">{t.portLayoutLabel}: </span>
              <span><Ltr>{part.portLayout}</Ltr></span>
            </div>
          )}
          {part.ledLayout && (
            <div>
              <span className="text-muted">{t.ledLayoutLabel}: </span>
              <span><Ltr>{part.ledLayout}</Ltr></span>
            </div>
          )}
          {part.note && (
            <div>
              <span className="text-muted">{t.notesLabel}: </span>
              <span>{part.note}</span>
            </div>
          )}
          {part.backstockNote && (
            <div>
              <span className="text-muted">{t.backstockNoteLabel}: </span>
              <span>{part.backstockNote}</span>
            </div>
          )}
        </div>

        {hasDriveUrl && (
          <a
            href={part.picture!}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
          >
            🖼️ {t.openDrivePhoto}
          </a>
        )}

        {reservations.length > 0 && (
          <div className="stack-sm">
            <h3 className="text-primary-title">{t.activeReservationsLabel}</h3>
            {reservations.map((res) => (
              <div key={res.orderId} className="card row-between" style={{ padding: 10 }}>
                <div>
                  <strong>{res.partyName}</strong>
                  <div className="text-muted">
                    <Ltr>{res.orderDate.slice(0, 10)}</Ltr> · {res.orderStatus}
                  </div>
                </div>
                <span className="badge badge-warning">
                  ×<Ltr>{res.orderedQty}</Ltr>
                </span>
              </div>
            ))}
          </div>
        )}

        {matchedPanels.length > 0 && (
          <div className="stack-sm">
            <h3 className="text-primary-title">{t.matchedPanelsLabel}</h3>
            {matchedPanels.map((pan) => (
              <div key={pan.panelId1} className="card" style={{ padding: 10 }}>
                <div className="mono-code"><Ltr>{pan.panelId1}</Ltr></div>
                <div className="text-muted">
                  {[pan.brand, pan.size, pan.resolution, pan.mainCof].filter(Boolean).join(' · ')}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="stack-sm">
          <h3 className="text-primary-title">
            {t.compatibleTvsLabel} (<Ltr>{linkedTvs.length}</Ltr>)
          </h3>
          {linkedTvs.length === 0 ? (
            <div className="text-muted">{t.noResults}</div>
          ) : (
            linkedTvs.map((tv) => (
              <button
                key={tv.tvId}
                type="button"
                className="card card-interactive row-between"
                style={{ padding: 10, textAlign: 'start', width: '100%' }}
                onClick={() => onSelectTv(tv.tvId)}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    <Ltr>{[tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ')}</Ltr>
                  </div>
                  <div className="text-muted">
                    <Ltr>{tv.tvId}</Ltr>
                    {tv.size ? ` · ${tv.size}` : ''}
                    {tv.panel ? ` · ${tv.panel}` : ''}
                  </div>
                </div>
                <span className="badge badge-accent">📺</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
