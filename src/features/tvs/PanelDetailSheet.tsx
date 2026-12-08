import type { Database } from 'sql.js';
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, X } from 'lucide-react';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { isBlankOrPlaceholder } from '../../db/decimal';
import { getPanelDetail } from '../../db/queries/tvs';
import { useI18n } from '../../i18n';

interface PanelDetailSheetProps {
  db: Database;
  panelId1: string | null;
  onClose: () => void;
  onCopy: (text: string) => void;
  onSelectTv: (tvId: string) => void;
}

export function PanelDetailSheet({
  db,
  panelId1,
  onClose,
  onCopy,
  onSelectTv,
}: PanelDetailSheetProps) {
  const { t, dir } = useI18n();
  const detail = useMemo(
    () => (panelId1 ? getPanelDetail(db, panelId1) : null),
    [db, panelId1],
  );

  if (!panelId1 || !detail) return null;
  const { panel, matchingTvs } = detail;
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const specs: [string, string | number | null][] = [
    [t.brandLabel, panel.brand],
    [t.sizeLabel, panel.size],
    [t.panelId2Label, panel.panelId2],
    [t.stickerIdLabel, panel.stickerId],
    [t.resolutionLabel, panel.resolution],
    [t.connectorTypeLabel, panel.connectorType],
    [t.signalInterfaceLabel, panel.signalInterface],
    [t.mainCofLabel, panel.mainCof],
    [t.mcQtyLabel, panel.numOfMc],
    [t.secondCofLabel, panel.secondCof],
  ];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="drag-handle" aria-hidden="true" />
        <div className="row-between">
          <h2 className="text-primary-title mono-code">
            <Ltr>{panel.panelId1}</Ltr>
          </h2>
          <div className="row-wrap">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onCopy(panel.panelId1)}>
              <Copy size={15} />
              <span>{t.copyCode}</span>
            </button>
            <button type="button" className="btn btn-sm" aria-label={t.closeLabel} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
          {specs.map(([label, val]) => (
            <div key={label} className="row-between">
              <span className="text-muted">{label}</span>
              <strong className="mono-code">
                <Ltr>{val !== null && val !== undefined && String(val).trim() !== '' ? String(val) : '—'}</Ltr>
              </strong>
            </div>
          ))}
        </div>

        <div className="stack-sm">
          <h3 className="text-primary-title">
            {t.matchingTvsLabel} (<Ltr>{matchingTvs.length}</Ltr>)
          </h3>
          {matchingTvs.length === 0 ? (
            <div className="text-muted">{t.noResults}</div>
          ) : (
            <div className="compact-list">
              {matchingTvs.map((tv) => {
                const title = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
                return (
                  <button
                    key={tv.tvId}
                    type="button"
                    className="compact-row"
                    onClick={() => onSelectTv(tv.tvId)}
                  >
                    <div className="compact-row-main">
                      <div className="compact-row-line1">
                        {title ? (
                          <strong><Ltr>{title}</Ltr></strong>
                        ) : (
                          <span className="badge badge-warning">
                            <AlertTriangle size={13} />
                            <span>{t.unnamedTvBadge}</span>
                          </span>
                        )}
                        {!isBlankOrPlaceholder(tv.versionNo) && (
                          <span className="version-chip mono-code">
                            <Ltr>{tv.versionNo!.trim()}</Ltr>
                          </span>
                        )}
                      </div>
                      <div className="compact-row-line2 mono-code">
                        <Ltr>{[tv.tvId, tv.size].filter(Boolean).join(' · ') || tv.tvId}</Ltr>
                      </div>
                    </div>
                    <ChevronIcon size={16} style={{ color: 'var(--text-secondary)' }} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
