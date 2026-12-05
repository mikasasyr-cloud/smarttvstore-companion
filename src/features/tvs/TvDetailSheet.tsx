import type { Database } from 'sql.js';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getTvDetail } from '../../db/queries/tvs';
import { useI18n } from '../../i18n';

interface TvDetailSheetProps {
  db: Database;
  tvId: string | null;
  isUnlocked: boolean;
  onClose: () => void;
  onCopy: (text: string) => void;
  onSelectPart: (productId1: string) => void;
  onSelectPanel: (panelId1: string) => void;
}

export function TvDetailSheet({
  db,
  tvId,
  isUnlocked,
  onClose,
  onCopy,
  onSelectPart,
  onSelectPanel,
}: TvDetailSheetProps) {
  const { t } = useI18n();
  const detail = useMemo(() => (tvId ? getTvDetail(db, tvId) : null), [db, tvId]);

  if (!tvId || !detail) return null;
  const { tv, linkedParts, matchedPanels } = detail;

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
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="row-between">
          <div>
            <h2 className="text-primary-title">
              <Ltr>{[tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ') || tv.tvId}</Ltr>
            </h2>
            <span className="badge badge-accent mono-code">
              <Ltr>{tv.tvId}</Ltr>
            </span>
          </div>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={() => onCopy(tv.primaryModel || tv.tvId)}>
              📋 {t.copyCode}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              {t.closeLabel}
            </button>
          </div>
        </div>

        <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
          {infoRows
            .filter(([, val]) => Boolean(val && val.trim()))
            .map(([label, val]) => (
              <div key={label} className="row-between">
                <span className="text-muted">{label}</span>
                <strong className="mono-code"><Ltr>{val}</Ltr></strong>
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
                style={{ padding: 10, textAlign: 'start', width: '100%' }}
                onClick={() => onSelectPanel(pan.panelId1)}
              >
                <div>
                  <div className="mono-code"><Ltr>{pan.panelId1}</Ltr></div>
                  <div className="text-muted">
                    {[pan.size, pan.resolution, pan.mainCof, pan.secondCof].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <span className="badge badge-accent">🖥️</span>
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
            linkedParts.map((part) => (
              <button
                key={part.productId1}
                type="button"
                className="card card-interactive stack-sm"
                style={{ padding: 10, textAlign: 'start', width: '100%' }}
                onClick={() => onSelectPart(part.productId1)}
              >
                <div className="row-between">
                  <strong className="mono-code"><Ltr>{part.productId1}</Ltr></strong>
                  <div className="row-wrap">
                    {part.sortId && (
                      <span className="badge badge-accent"><Ltr>{part.sortId}</Ltr></span>
                    )}
                    {part.location && (
                      <span className="badge">📍 <Ltr>{part.location}</Ltr></span>
                    )}
                  </div>
                </div>
                <div className="row-between">
                  <div className="row-wrap">
                    <span className={`badge ${part.quantity > 0 ? 'badge-success' : 'badge-danger'}`}>
                      {t.storeQtyLabel}: <Ltr>{part.quantity}</Ltr>
                    </span>
                    {part.type && <span className="badge"><Ltr>{part.type}</Ltr></span>}
                  </div>
                  <div className="row-wrap">
                    <span className="badge badge-accent"><Ltr>${formatMoney(part.price)}</Ltr></span>
                    {isUnlocked && (
                      <span className="badge badge-danger">
                        {t.costLabel}: <Ltr>${formatMoney(part.cost)}</Ltr>
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
