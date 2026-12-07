import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import { isBlankOrPlaceholder } from '../../db/decimal';
import type { TvModel } from '../../db/types';
import { useI18n } from '../../i18n';

interface TvModelListSubViewProps {
  items: TvModel[];
  totalCount: number;
  selectedTvId: string | null;
  onSelectTv: (tvId: string) => void;
  onLoadMore: () => void;
}

export function TvModelListSubView({
  items,
  totalCount,
  selectedTvId,
  onSelectTv,
  onLoadMore,
}: TvModelListSubViewProps) {
  const { t, dir } = useI18n();
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="stack-md">
      {items.length === 0 ? (
        <div className="card text-muted">{t.noResults}</div>
      ) : (
        <div className="compact-list">
          {items.map((tv) => {
            const title = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
            const meta = [tv.tvId, tv.size, tv.panel].filter(Boolean).join(' · ');
            const hasVersion = !isBlankOrPlaceholder(tv.versionNo);
            return (
              <button
                key={tv.tvId}
                type="button"
                className={`compact-row ${selectedTvId === tv.tvId ? 'selected' : ''}`}
                onClick={() => onSelectTv(tv.tvId)}
              >
                <div className="compact-row-main">
                  <div className="compact-row-line1">
                    {title ? (
                      <strong style={{ fontSize: '0.96rem' }}>
                        <Ltr>{title}</Ltr>
                      </strong>
                    ) : (
                      <span className="badge badge-warning">
                        <AlertTriangle size={13} />
                        <span>{t.unnamedTvBadge}</span>
                      </span>
                    )}
                    {hasVersion && (
                      <span className="version-chip mono-code">
                        <Ltr>{tv.versionNo!.trim()}</Ltr>
                      </span>
                    )}
                    {tv.displayType && (
                      <span className="badge" style={{ fontSize: '0.75rem' }}>
                        <Ltr>{tv.displayType}</Ltr>
                      </span>
                    )}
                  </div>
                  <div className="compact-row-line2 mono-code">
                    <Ltr>{meta || tv.tvId}</Ltr>
                  </div>
                </div>
                <ChevronIcon size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
              </button>
            );
          })}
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
