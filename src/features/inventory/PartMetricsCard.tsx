import { Eye, EyeOff, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getStockStatus } from '../../db/queries/inventory';
import type { ProductModel } from '../../db/types';
import { useI18n } from '../../i18n';
import { formatUnitLabel } from '../../i18n/labels';

export function formatPartCostDisplay(cost: number | null | undefined): string {
  if (cost === null || cost === undefined || !Number.isFinite(cost) || cost <= 0) {
    return '—';
  }
  return `$${formatMoney(cost)}`;
}

interface PartMetricsCardProps {
  part: ProductModel;
  canViewCost: boolean;
  resolvedCost: number | null | undefined;
  hasSyncedCostBundle?: boolean;
  onRequestUnlockCosts?: () => void;
}

export function PartMetricsCard({
  part,
  canViewCost,
  resolvedCost,
  hasSyncedCostBundle = true,
  onRequestUnlockCosts,
}: PartMetricsCardProps) {
  const { t, lang } = useI18n();
  const [costRevealed, setCostRevealed] = useState(false);

  useEffect(() => {
    setCostRevealed(false);
  }, [part.productId1]);

  const status = getStockStatus(part.quantity);
  const statusLabel =
    status === 'in_stock'
      ? t.statusAvailable
      : status === 'low'
        ? t.statusLow
        : t.statusOut;
  const statusClass =
    status === 'in_stock' ? 'qty-in-stock' : status === 'low' ? 'qty-low' : 'qty-out';
  const dotClass =
    status === 'in_stock' ? 'dot-in-stock' : status === 'low' ? 'dot-low' : 'dot-out';
  const unitText = formatUnitLabel(part.unit, lang);
  const loc = part.location?.trim();
  const formattedCost = formatPartCostDisplay(resolvedCost);

  return (
    <div className="stack-md">
      <div className="card metrics-unified-card stack-sm">
        <div className="metrics-top-row">
          <div className="metric-cell">
            <span className="stat-tile-label">{t.storeQtyLabel}</span>
            <div className="row-wrap" style={{ gap: '0.45rem', alignItems: 'baseline' }}>
              <span className={`metric-qty-hero ${statusClass}`}>
                <Ltr>{part.quantity}</Ltr>
              </span>
              <span className="text-muted" style={{ fontWeight: 700 }}>{unitText}</span>
            </div>
            <span className={`qty-status-row ${statusClass}`}>
              <span className={`status-dot ${dotClass}`} aria-hidden="true" />
              <span>{statusLabel}</span>
            </span>
          </div>

          <div className="metric-cell" style={{ alignItems: 'flex-start', justifyContent: 'center' }}>
            <span className="stat-tile-label">{t.locationLabel}</span>
            {loc ? (
              <span className="location-dark-pill location-dark-pill-lg mono-code">
                <MapPin size={14} />
                <Ltr>{loc}</Ltr>
              </span>
            ) : (
              <span className="stat-tile-value">—</span>
            )}
          </div>
        </div>

        <div className={`metrics-bottom-row ${canViewCost ? 'cols-3' : 'cols-2'}`}>
          <div className="metric-cell">
            <span className="stat-tile-label">{t.priceLabel}</span>
            <span className="stat-tile-value" style={{ color: 'var(--accent)' }}>
              <Ltr>${formatMoney(part.price)}</Ltr>
            </span>
          </div>

          {canViewCost && (
            <div className="metric-cell metric-cell-cost">
              <div className="cost-header-row">
                <span className="stat-tile-label">{t.costLabel}</span>
                <button
                  type="button"
                  className="cost-eye-btn"
                  aria-label={costRevealed ? t.hideCostLabel : t.showCostLabel}
                  onClick={() => setCostRevealed((v) => !v)}
                >
                  {costRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <span className="stat-tile-value" style={{ color: 'var(--danger-text)' }}>
                {costRevealed ? <Ltr>{formattedCost}</Ltr> : '••••'}
              </span>
              {!hasSyncedCostBundle && (resolvedCost === null || resolvedCost === undefined || resolvedCost <= 0) && (
                onRequestUnlockCosts ? (
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ minHeight: '1.85rem', padding: '0.15rem 0.5rem', fontSize: '0.78rem' }}
                    onClick={onRequestUnlockCosts}
                  >
                    {t.unlockCostsBtn}
                  </button>
                ) : (
                  <span className="text-muted" style={{ fontSize: '0.78rem', lineHeight: 1.25 }}>
                    {t.costNotSyncedHint}
                  </span>
                )
              )}
            </div>
          )}

          <div className="metric-cell">
            <span className="stat-tile-label">{t.backstockLabel}</span>
            <span className="stat-tile-value">
              <Ltr>{part.backstockQty}</Ltr> {unitText}
            </span>
          </div>
        </div>
      </div>

      <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
        {part.productId2?.trim() && (
          <div className="row-between">
            <span className="text-muted">{t.boardNumberLabel}</span>
            <strong className="mono-code">
              <bdi dir="ltr">{part.productId2.trim()}</bdi>
            </strong>
          </div>
        )}

        <div className="row-between">
          <span className="text-muted">{t.specsLabel}</span>
          <strong style={{ textAlign: 'end', overflowWrap: 'anywhere' }}>
            <bdi dir="auto">{part.specifications?.trim() || '—'}</bdi>
          </strong>
        </div>

        {part.portLayout && (
          <div className="row-between">
            <span className="text-muted">{t.portLayoutLabel}</span>
            <strong>
              <bdi dir="auto">{part.portLayout}</bdi>
            </strong>
          </div>
        )}

        {part.ledLayout && (
          <div className="row-between">
            <span className="text-muted">{t.ledLayoutLabel}</span>
            <strong>
              <bdi dir="auto">{part.ledLayout}</bdi>
            </strong>
          </div>
        )}

        {part.note && (
          <div className="spec-note-row">
            <span className="text-muted">{t.notesLabel}</span>
            <bdi dir="auto" className="spec-note-val">
              {part.note}
            </bdi>
          </div>
        )}

        {part.backstockNote && (
          <div className="spec-note-row">
            <span className="text-muted">{t.backstockNoteLabel}</span>
            <bdi dir="auto" className="spec-note-val">
              {part.backstockNote}
            </bdi>
          </div>
        )}
      </div>
    </div>
  );
}
