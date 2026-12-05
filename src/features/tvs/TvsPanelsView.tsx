import type { Database } from 'sql.js';
import { AlertTriangle, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { PullToRefreshBar } from '../../components/PullToRefreshBar';
import { searchPanelInfos, searchTvModels } from '../../db/queries/tvs';
import { useI18n } from '../../i18n';
import { useIsWideLayout } from '../../utils/mediaQuery';
import { PartDetailSheet } from '../inventory/PartDetailSheet';
import { PanelDetailSheet } from './PanelDetailSheet';
import { PanelListSubView } from './PanelListSubView';
import { TvCompareSubView } from './TvCompareSubView';
import { TvDetailContent } from './TvDetailContent';
import { TvDetailSheet } from './TvDetailSheet';

type TvSubTab = 'models' | 'compare' | 'panels';
const PAGE_SIZE = 50;

interface TvsPanelsViewProps {
  db: Database;
  canViewCost: boolean;
  initialTvId: string | null;
  onClearInitialTv: () => void;
  onCopy: (text: string) => void;
  onSelectDbFile: (file: File) => void;
}

export function TvsPanelsView({
  db,
  canViewCost,
  initialTvId,
  onClearInitialTv,
  onCopy,
  onSelectDbFile,
}: TvsPanelsViewProps) {
  const { t, dir } = useI18n();
  const isWide = useIsWideLayout();
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const [subTab, setSubTab] = useState<TvSubTab>('models');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const [selectedTvId, setSelectedTvId] = useState<string | null>(initialTvId);
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  useEffect(() => {
    if (initialTvId) {
      setSubTab('models');
      setSelectedTvId(initialTvId);
      onClearInitialTv();
    }
  }, [initialTvId, onClearInitialTv]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setLimit(PAGE_SIZE);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const tvResults = useMemo(
    () =>
      subTab === 'models'
        ? searchTvModels(db, { search: debouncedSearch, limit, offset: 0 })
        : { items: [], totalCount: 0 },
    [db, subTab, debouncedSearch, limit],
  );

  const panelResults = useMemo(
    () =>
      subTab === 'panels'
        ? searchPanelInfos(db, { search: debouncedSearch, limit, offset: 0 })
        : { items: [], totalCount: 0 },
    [db, subTab, debouncedSearch, limit],
  );

  const headerControls = (
    <div className="sticky-search-card stack-sm">
      <div className="segmented">
        <button
          type="button"
          className={`segmented-btn ${subTab === 'models' ? 'active' : ''}`}
          onClick={() => {
            setSubTab('models');
            setSearchInput('');
            setLimit(PAGE_SIZE);
          }}
        >
          {t.tabTvModels}
        </button>
        <button
          type="button"
          className={`segmented-btn ${subTab === 'compare' ? 'active' : ''}`}
          onClick={() => setSubTab('compare')}
        >
          {t.tabCompareTvs}
        </button>
        <button
          type="button"
          className={`segmented-btn ${subTab === 'panels' ? 'active' : ''}`}
          onClick={() => {
            setSubTab('panels');
            setSearchInput('');
            setLimit(PAGE_SIZE);
          }}
        >
          {t.tabPanelInfo}
        </button>
      </div>

      {subTab !== 'compare' && (
        <>
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <Search size={17} />
            </span>
            <input
              type="search"
              className="input search-input-padded"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={subTab === 'models' ? t.searchTvPlaceholder : t.searchPanelPlaceholder}
            />
          </div>
          <div className="text-muted" style={{ fontSize: '0.8rem' }}>
            <Ltr>
              {(subTab === 'models' ? tvResults.totalCount : panelResults.totalCount).toLocaleString()}
            </Ltr>{' '}
            {t.resultsCount}
          </div>
        </>
      )}
    </div>
  );

  return (
    <PullToRefreshBar onSelectDbFile={onSelectDbFile}>
      <div className="stack-md">
        {subTab === 'compare' ? (
          <>
            {headerControls}
            <TvCompareSubView db={db} />
          </>
        ) : subTab === 'models' ? (
          <div className="split-layout">
            <div className="stack-md">
              {headerControls}

              {tvResults.items.length === 0 ? (
                <div className="card text-muted">{t.noResults}</div>
              ) : (
                <div className="compact-list">
                  {tvResults.items.map((tv) => {
                    const title = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
                    const meta = [tv.tvId, tv.size, tv.panel].filter(Boolean).join(' · ');
                    return (
                      <button
                        key={tv.tvId}
                        type="button"
                        className={`compact-row ${selectedTvId === tv.tvId ? 'selected' : ''}`}
                        onClick={() => setSelectedTvId(tv.tvId)}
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

              {tvResults.items.length < tvResults.totalCount && (
                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%' }}
                  onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
                >
                  {t.loadMore} (<Ltr>{tvResults.items.length} / {tvResults.totalCount}</Ltr>)
                </button>
              )}
            </div>

            <div className="split-detail-pane">
              <div className="card">
                <TvDetailContent
                  db={db}
                  tvId={selectedTvId}
                  canViewCost={canViewCost}
                  showCloseButton={false}
                  onCopy={onCopy}
                  onSelectPart={(pid) => setSelectedPartId(pid)}
                  onSelectPanel={(panId) => setSelectedPanelId(panId)}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="stack-md">
            {headerControls}
            <PanelListSubView
              items={panelResults.items}
              totalCount={panelResults.totalCount}
              onSelectPanel={(panId) => setSelectedPanelId(panId)}
              onLoadMore={() => setLimit((prev) => prev + PAGE_SIZE)}
            />
          </div>
        )}
      </div>

      {!isWide && (
        <TvDetailSheet
          db={db}
          tvId={selectedTvId}
          canViewCost={canViewCost}
          onClose={() => setSelectedTvId(null)}
          onCopy={onCopy}
          onSelectPart={(pid) => {
            setSelectedTvId(null);
            setSelectedPartId(pid);
          }}
          onSelectPanel={(panId) => {
            setSelectedTvId(null);
            setSelectedPanelId(panId);
          }}
        />
      )}

      <PanelDetailSheet
        db={db}
        panelId1={selectedPanelId}
        onClose={() => setSelectedPanelId(null)}
        onCopy={onCopy}
        onSelectTv={(tvId) => {
          setSelectedPanelId(null);
          setSubTab('models');
          setSelectedTvId(tvId);
        }}
      />

      <PartDetailSheet
        db={db}
        productId1={selectedPartId}
        canViewCost={canViewCost}
        onClose={() => setSelectedPartId(null)}
        onCopy={onCopy}
        onSelectTv={(tvId) => {
          setSelectedPartId(null);
          setSubTab('models');
          setSelectedTvId(tvId);
        }}
      />
    </PullToRefreshBar>
  );
}
