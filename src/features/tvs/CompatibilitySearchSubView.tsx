import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import { isBlankOrPlaceholder } from '../../db/decimal';
import type { UnifiedCompatResult } from '../../db/queries/compatSearch';
import { getStockStatus } from '../../db/queries/inventory';
import { useI18n } from '../../i18n';
import { getPartTypeColor } from '../../i18n/labels';

interface CompatibilitySearchSubViewProps {
  results: UnifiedCompatResult;
  onSelectTv: (tvId: string) => void;
  onSelectPanel: (panelId1: string) => void;
  onSelectPart: (productId1: string) => void;
}

export function CompatibilitySearchSubView({
  results,
  onSelectTv,
  onSelectPanel,
  onSelectPart,
}: CompatibilitySearchSubViewProps) {
  const { t, dir } = useI18n();
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const total = results.tvs.length + results.panels.length + results.parts.length;

  if (total === 0) {
    return <div className="card text-muted">{t.noResults}</div>;
  }

  return (
    <div className="compact-list">
      {results.panels.map((pan) => (
        <button
          key={`pan-${pan.panelId1}`}
          type="button"
          className="compact-row"
          onClick={() => onSelectPanel(pan.panelId1)}
        >
          <div className="compact-row-main">
            <div className="compact-row-line1">
              <span className="badge badge-warning">{t.compatBadgePanel}</span>
              <strong className="mono-code">
                <Ltr>{pan.panelId1}</Ltr>
              </strong>
            </div>
            <div className="compact-row-line2">
              <Ltr>{[pan.brand, pan.size, pan.mainCof, pan.resolution].filter(Boolean).join(' · ') || '—'}</Ltr>
            </div>
          </div>
          <ChevronIcon size={17} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        </button>
      ))}

      {results.tvs.map((tv) => {
        const title = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
        const sub = [tv.tvId, tv.size, tv.panel, tv.tCon].filter(Boolean).join(' · ');
        const hasVersion = !isBlankOrPlaceholder(tv.versionNo);
        return (
          <button
            key={`tv-${tv.tvId}`}
            type="button"
            className="compact-row"
            onClick={() => onSelectTv(tv.tvId)}
          >
            <div className="compact-row-main">
              <div className="compact-row-line1">
                <span className="badge badge-accent">{t.compatBadgeTv}</span>
                <strong style={{ fontSize: '0.94rem' }}>
                  <bdi dir="auto">{title || tv.tvId}</bdi>
                </strong>
                {hasVersion && (
                  <span className="version-chip mono-code">
                    <Ltr>{tv.versionNo!.trim()}</Ltr>
                  </span>
                )}
              </div>
              <div className="compact-row-line2 mono-code">
                <Ltr>{sub || tv.tvId}</Ltr>
              </div>
            </div>
            <ChevronIcon size={17} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          </button>
        );
      })}

      {results.parts.map((part) => {
        const status = getStockStatus(part.quantity);
        const qtyClass =
          status === 'in_stock' ? 'qty-in-stock' : status === 'low' ? 'qty-low' : 'qty-out';
        const loc = part.location?.trim();
        return (
          <button
            key={`part-${part.productId1}`}
            type="button"
            className="compact-row"
            onClick={() => onSelectPart(part.productId1)}
          >
            <div className="compact-row-main">
              <div className="compact-row-line1">
                <span className="badge badge-success">{t.compatBadgePart}</span>
                <strong className="mono-code">
                  <Ltr>{part.productId1}</Ltr>
                </strong>
                {part.type && (
                  <span className="badge" style={{ fontSize: '0.73rem', padding: '0.1rem 0.4rem' }}>
                    <span
                      className="type-square"
                      style={{ backgroundColor: getPartTypeColor(part.type) }}
                    />
                    <Ltr>{part.type}</Ltr>
                  </span>
                )}
                {loc && (
                  <span className="location-dark-pill mono-code">
                    <MapPin size={11} />
                    <Ltr>{loc}</Ltr>
                  </span>
                )}
              </div>
              <div className="compact-row-line2">
                <Ltr>{part.sortId?.trim() || '—'}</Ltr>
              </div>
            </div>
            <div className="qty-col">
              <div className={`qty-num ${qtyClass}`}>
                <Ltr>{part.quantity}</Ltr>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
