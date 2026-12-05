import type { Database } from 'sql.js';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getPartDetail, getStockStatus } from '../../db/queries/inventory';
import type { UserRoleKind } from '../../db/types';
import { useI18n } from '../../i18n';
import { formatDocStatus, formatUnitLabel, getPartTypeColor } from '../../i18n/labels';
import { StockAdjustBar } from './StockAdjustBar';

interface PartDetailContentProps {
  db: Database;
  dbRevision: number;
  productId1: string | null;
  canViewCost: boolean;
  userRole: UserRoleKind;
  serverUrl: string;
  authToken?: string;
  decryptedPartCosts: Record<string, number> | null;
  showCloseButton: boolean;
  onClose?: () => void;
  onCopy: (text: string) => void;
  onSelectTv: (tvId: string) => void;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
}

export function PartDetailContent({
  db,
  dbRevision,
  productId1,
  canViewCost,
  userRole,
  serverUrl,
  authToken,
  decryptedPartCosts,
  showCloseButton,
  onClose,
  onCopy,
  onSelectTv,
  onStockAdjusted,
}: PartDetailContentProps) {
  const { t, lang, dir } = useI18n();
  const detail = useMemo(
    () => (productId1 ? getPartDetail(db, productId1) : null),
    [db, dbRevision, productId1],
  );

  if (!productId1 || !detail) {
    return (
      <div className="card text-muted" style={{ textAlign: 'center', padding: '2rem' }}>
        {t.selectItemPrompt}
      </div>
    );
  }

  const { part, linkedTvs, reservations, matchedPanels } = detail;
  const resolvedCost = decryptedPartCosts?.[part.productId1] ?? part.cost;
  const status = getStockStatus(part.quantity);
  const statusLabel =
    status === 'in_stock'
      ? t.statusAvailable
      : status === 'low'
        ? t.statusLow
        : t.statusOut;
  const statusClass =
    status === 'in_stock' ? 'qty-in-stock' : status === 'low' ? 'qty-low' : 'qty-out';
  const hasDriveUrl = Boolean(part.picture && /^https?:\/\//i.test(part.picture.trim()));
  const unitText = formatUnitLabel(part.unit, lang);
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="stack-md">
      <div className="row-between">
        <div className="stack-sm" style={{ gap: '0.35rem', minWidth: 0 }}>
          <h2 className="text-primary-title mono-code" style={{ fontSize: '1.2rem' }}>
            <Ltr>{part.productId1}</Ltr>
          </h2>
          <div className="row-wrap" style={{ gap: '0.4rem' }}>
            {part.type && (
              <span className="badge">
                <span
                  className="type-square"
                  style={{ backgroundColor: getPartTypeColor(part.type) }}
                />
                <Ltr>{part.type}</Ltr>
              </span>
            )}
            {part.sortId && (
              <span className="badge badge-accent mono-code">
                <Ltr>{part.sortId}</Ltr>
              </span>
            )}
          </div>
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onCopy(part.productId1)}
          >
            <Copy size={15} />
            <span>{t.copyCode}</span>
          </button>
          {showCloseButton && onClose && (
            <button type="button" className="btn btn-sm" aria-label={t.closeLabel} onClick={onClose}>
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="stat-grid-4">
        <div className="stat-tile">
          <span className="stat-tile-label">{t.storeQtyLabel}</span>
          <span className={`stat-tile-value ${statusClass}`}>
            <Ltr>{part.quantity}</Ltr> {unitText}
          </span>
          <span className={`qty-status ${statusClass}`}>{statusLabel}</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile-label">{t.locationLabel}</span>
          <span className="stat-tile-value mono-code">
            <Ltr>{part.location?.trim() || '—'}</Ltr>
          </span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile-label">{t.priceLabel}</span>
          <span className="stat-tile-value" style={{ color: 'var(--accent)' }}>
            <Ltr>${formatMoney(part.price)}</Ltr>
          </span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile-label">{t.backstockLabel}</span>
          <span className="stat-tile-value">
            <Ltr>{part.backstockQty}</Ltr> {unitText}
          </span>
        </div>

        {canViewCost && (
          <div className="stat-tile" style={{ borderColor: 'var(--danger-border)' }}>
            <span className="stat-tile-label">{t.costLabel}</span>
            <span className="stat-tile-value" style={{ color: 'var(--danger-text)' }}>
              <Ltr>${formatMoney(resolvedCost)}</Ltr>
            </span>
          </div>
        )}
      </div>

      <StockAdjustBar
        partId={part.productId1}
        currentQty={part.quantity}
        userRole={userRole}
        serverUrl={serverUrl}
        authToken={authToken}
        onStockAdjusted={onStockAdjusted}
      />

      <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
        <div className="row-between">
          <span className="text-muted">{t.partId2Label}</span>
          <strong className="mono-code"><Ltr>{part.productId2?.trim() || '—'}</Ltr></strong>
        </div>
        <div className="row-between">
          <span className="text-muted">{t.specsLabel}</span>
          <strong><Ltr>{part.specifications?.trim() || '—'}</Ltr></strong>
        </div>
        {part.portLayout && (
          <div className="row-between">
            <span className="text-muted">{t.portLayoutLabel}</span>
            <strong><Ltr>{part.portLayout}</Ltr></strong>
          </div>
        )}
        {part.ledLayout && (
          <div className="row-between">
            <span className="text-muted">{t.ledLayoutLabel}</span>
            <strong><Ltr>{part.ledLayout}</Ltr></strong>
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
          <ExternalLink size={16} />
          <span>{t.openDrivePhoto}</span>
        </a>
      )}

      {reservations.length > 0 && (
        <div className="stack-sm">
          <h3 className="text-primary-title">{t.activeReservationsLabel}</h3>
          {reservations.map((res) => (
            <div key={res.orderId} className="card row-between" style={{ padding: '0.625rem' }}>
              <div>
                <strong>{res.partyName}</strong>
                <div className="text-muted">
                  <Ltr>{res.orderDate.slice(0, 10)}</Ltr> · {formatDocStatus(res.orderStatus, lang)}
                </div>
              </div>
              <span className="badge badge-warning">
                <Ltr>{res.orderedQty}</Ltr> {unitText}
              </span>
            </div>
          ))}
        </div>
      )}

      {matchedPanels.length > 0 && (
        <div className="stack-sm">
          <h3 className="text-primary-title">{t.matchedPanelsLabel}</h3>
          {matchedPanels.map((pan) => (
            <div key={pan.panelId1} className="card" style={{ padding: '0.625rem' }}>
              <div className="mono-code"><Ltr>{pan.panelId1}</Ltr></div>
              <div className="text-muted">
                <Ltr>{[pan.brand, pan.size, pan.resolution, pan.mainCof].filter(Boolean).join(' · ') || '—'}</Ltr>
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
          <div className="compact-list">
            {linkedTvs.map((tv) => {
              const title = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
              const sub = [tv.tvId, tv.size].filter(Boolean).join(' · ');
              return (
                <button
                  key={tv.tvId}
                  type="button"
                  className="compact-row"
                  onClick={() => onSelectTv(tv.tvId)}
                >
                  <div className="compact-row-main">
                    {title ? (
                      <strong style={{ fontSize: '0.92rem' }}>
                        <Ltr>{title}</Ltr>
                      </strong>
                    ) : (
                      <span className="badge badge-warning">
                        <AlertTriangle size={13} />
                        <span>{t.unnamedTvBadge}</span>
                      </span>
                    )}
                    <div className="compact-row-line2 mono-code">
                      <Ltr>{sub || tv.tvId}</Ltr>
                    </div>
                  </div>
                  <ChevronIcon size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
