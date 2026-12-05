import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import type { PanelInfo } from '../../db/types';
import { useI18n } from '../../i18n';

interface PanelListSubViewProps {
  items: PanelInfo[];
  totalCount: number;
  onSelectPanel: (panelId1: string) => void;
  onLoadMore: () => void;
}

export function PanelListSubView({
  items,
  totalCount,
  onSelectPanel,
  onLoadMore,
}: PanelListSubViewProps) {
  const { t, dir } = useI18n();
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="stack-md">
      {items.length === 0 ? (
        <div className="card text-muted">{t.noResults}</div>
      ) : (
        <div className="compact-list">
          {items.map((pan) => (
            <button
              key={pan.panelId1}
              type="button"
              className="compact-row"
              onClick={() => onSelectPanel(pan.panelId1)}
            >
              <div className="compact-row-main">
                <div className="compact-row-line1">
                  <strong className="mono-code"><Ltr>{pan.panelId1}</Ltr></strong>
                  {pan.size && (
                    <span className="badge badge-accent"><Ltr>{pan.size}</Ltr></span>
                  )}
                </div>
                <div className="compact-row-line2 mono-code">
                  <Ltr>
                    {[pan.brand, pan.resolution, pan.mainCof, pan.secondCof]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </Ltr>
                </div>
              </div>
              <ChevronIcon size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            </button>
          ))}
        </div>
      )}

      {items.length < totalCount && (
        <button type="button" className="btn" style={{ width: '100%' }} onClick={onLoadMore}>
          {t.loadMore} (<Ltr>{items.length} / {totalCount}</Ltr>)
        </button>
      )}
    </div>
  );
}
