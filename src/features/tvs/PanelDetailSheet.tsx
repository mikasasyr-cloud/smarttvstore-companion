import type { Database } from 'sql.js';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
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
  const { t } = useI18n();
  const detail = useMemo(
    () => (panelId1 ? getPanelDetail(db, panelId1) : null),
    [db, panelId1],
  );

  if (!panelId1 || !detail) return null;
  const { panel, matchingTvs } = detail;

  const specs: [string, string | number | null][] = [
    [t.brandLabel, panel.brand],
    [t.sizeLabel, panel.size],
    [t.partId2Label, panel.panelId2],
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
        <div className="row-between">
          <h2 className="text-primary-title mono-code">
            <Ltr>{panel.panelId1}</Ltr>
          </h2>
          <div className="row-wrap">
            <button type="button" className="btn btn-sm" onClick={() => onCopy(panel.panelId1)}>
              📋 {t.copyCode}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              {t.closeLabel}
            </button>
          </div>
        </div>

        <div className="card stack-sm" style={{ background: 'var(--bg-surface)' }}>
          {specs
            .filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== '')
            .map(([label, val]) => (
              <div key={label} className="row-between">
                <span className="text-muted">{label}</span>
                <strong className="mono-code"><Ltr>{String(val)}</Ltr></strong>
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
            matchingTvs.map((tv) => (
              <button
                key={tv.tvId}
                type="button"
                className="card card-interactive row-between"
                style={{ padding: 10, textAlign: 'start', width: '100%' }}
                onClick={() => onSelectTv(tv.tvId)}
              >
                <div>
                  <strong><Ltr>{[tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ')}</Ltr></strong>
                  <div className="text-muted">
                    <Ltr>{tv.tvId}</Ltr> {tv.size ? `· ${tv.size}` : ''}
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
