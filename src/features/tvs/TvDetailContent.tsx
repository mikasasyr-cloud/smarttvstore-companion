import type { Database } from 'sql.js';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Monitor,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney, isBlankOrPlaceholder } from '../../db/decimal';
import { getStockStatus } from '../../db/queries/inventory';
import { getTvDetail } from '../../db/queries/tvs';
import { useI18n } from '../../i18n';
import { getPartTypeColor } from '../../i18n/labels';

interface TvDetailContentProps {
  db: Database;
  dbRevision: number;
  tvId: string | null;
  canViewCost: boolean;
  decryptedPartCosts: Record<string, number> | null;
  showCloseButton: boolean;
  onClose?: () => void;
  onCopy: (text: string) => void;
  onSelectPart: (productId1: string) => void;
  onSelectPanel: (panelId1: string) => void;
}

export function TvDetailContent({
  db,
  dbRevision,
  tvId,
  canViewCost,
  decryptedPartCosts,
  showCloseButton,
  onClose,
  onCopy,
  onSelectPart,
  onSelectPanel,
}: TvDetailContentProps) {
  const { t, dir } = useI18n();
  const detail = useMemo(() => (tvId ? getTvDetail(db, tvId) : null), [db, dbRevision, tvId]);

  if (!tvId || !detail) {
    return (
      <div className="card text-muted" style={{ textAlign: 'center', padding: '2rem' }}>
        {t.selectItemPrompt}
      </div>
    );
  }

  const { tv, linkedParts, matchedPanels } = detail;
  const displayName = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const infoRows: [string, string | null][] = [
    [t.brandLabel, tv.tvBrand],
    [t.sizeLabel, tv.size],
    [t.displayTypeLabel, tv.displayType],
    [t.chassisLabel, tv.chassisModel],
    [t.versionLabel, tv.versionNo],
    [t.panelCodeLabel, tv.panel],
    [t.mainboardLabel, tv.mainboard],
    [t.powerBoardLabel, tv.power],
    [t.tConLabel, tv.tCon],
  ];

  return (
    <div className="stack-md">
      <div className="row-between">
        <div className="stack-sm" style={{ gap: '0.35rem', minWidth: 0 }}>
          {displayName ? (
            <h2 className="text-primary-title">
              <Ltr>{displayName}</Ltr>
            </h2>
          ) : (
            <span className="badge badge-warning">
              <AlertTriangle size={14} />
              <span>{t.unnamedTvBadge}</span>
            </span>
          )}
          <div className="row-wrap" style={{ gap: '0.4rem' }}>
            <span className="badge badge-accent mono-code">
              <Ltr>{tv.tvId}</Ltr>
            </span>
            {!isBlankOrPlaceholder(tv.versionNo) && (
              <span className="version-chip mono-code">
                <Ltr>{tv.versionNo!.trim()}</Ltr>
              </span>
            )}
          </div>
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onCopy(tv.primaryModel || tv.tvId)}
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

      <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
        {infoRows.map(([label, val]) => (
          <div key={label} className="row-between">
            <span className="text-muted">{label}</span>
            <strong className="mono-code"><Ltr>{val?.trim() || '—'}</Ltr></strong>
          </div>
        ))}
      </div>

      {matchedPanels.length > 0 && (
        <div className="stack-sm">
          <h3 className="text-primary-title">{t.matchedPanelsLabel}</h3>
          {matchedPanels.map((pan) => (
            <button
              key={pan.panelId1}
              type="button"
              className="card card-interactive row-between"
              style={{ padding: '0.625rem', textAlign: 'start', width: '100%' }}
              onClick={() => onSelectPanel(pan.panelId1)}
            >
              <div>
                <div className="mono-code"><Ltr>{pan.panelId1}</Ltr></div>
                <div className="text-muted">
                  <Ltr>{[pan.size, pan.resolution, pan.mainCof, pan.secondCof].filter(Boolean).join(' · ') || '—'}</Ltr>
                </div>
              </div>
              <Monitor size={18} style={{ color: 'var(--accent)' }} />
            </button>
          ))}
        </div>
      )}

      <div className="stack-sm">
        <h3 className="text-primary-title">
          {t.linkedPartsLabel} (<Ltr>{linkedParts.length}</Ltr>)
        </h3>
        {linkedParts.length === 0 ? (
          <div className="text-muted">{t.noResults}</div>
        ) : (
          <div className="compact-list">
            {linkedParts.map((part) => {
              const st = getStockStatus(part.quantity);
              const qtyClass =
                st === 'in_stock' ? 'qty-in-stock' : st === 'low' ? 'qty-low' : 'qty-out';
              const resolvedCost = decryptedPartCosts?.[part.productId1] ?? part.cost;
              return (
                <button
                  key={part.productId1}
                  type="button"
                  className="compact-row"
                  onClick={() => onSelectPart(part.productId1)}
                >
                  <div className="compact-row-main">
                    <div className="compact-row-line1">
                      <strong className="mono-code"><Ltr>{part.productId1}</Ltr></strong>
                      {part.type && (
                        <span className="badge" style={{ fontSize: '0.75rem' }}>
                          <span
                            className="type-square"
                            style={{ backgroundColor: getPartTypeColor(part.type) }}
                          />
                          <Ltr>{part.type}</Ltr>
                        </span>
                      )}
                    </div>
                    <div className="compact-row-line2">
                      <Ltr>{part.sortId?.trim() || '—'}</Ltr> · {t.locationLabel}{' '}
                      <Ltr>{part.location?.trim() || '—'}</Ltr>
                    </div>
                    {(part.price > 0 || (canViewCost && resolvedCost > 0)) && (
                      <div
                        className="row-wrap"
                        style={{ gap: '0.6rem', fontSize: '0.78rem', marginTop: '0.15rem' }}
                      >
                        {part.price > 0 && (
                          <span style={{ whiteSpace: 'nowrap', color: 'var(--accent)', fontWeight: 700 }}>
                            {t.priceLabel}: <Ltr>${formatMoney(part.price)}</Ltr>
                          </span>
                        )}
                        {canViewCost && resolvedCost > 0 && (
                          <span style={{ whiteSpace: 'nowrap', color: 'var(--danger-text)', fontWeight: 700 }}>
                            {t.costLabel}: <Ltr>${formatMoney(resolvedCost)}</Ltr>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="row-wrap" style={{ gap: '0.35rem' }}>
                    <span className={`qty-num ${qtyClass}`} style={{ fontSize: '1.1rem' }}>
                      <Ltr>{part.quantity}</Ltr>
                    </span>
                    <ChevronIcon size={16} style={{ color: 'var(--text-secondary)' }} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
