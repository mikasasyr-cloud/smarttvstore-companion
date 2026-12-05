import type { Database } from 'sql.js';
import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { PullToRefreshBar } from '../../components/PullToRefreshBar';
import { SearchFirstEmptyState } from '../../components/SearchFirstEmptyState';
import { searchPanelInfos, searchTvModels } from '../../db/queries/tvs';
import { getSearchableTotals, shouldShowCatalogResults } from '../../db/searchPolicy';
import type { UserRoleKind } from '../../db/types';
import { useI18n } from '../../i18n';
import { useIsWideLayout } from '../../utils/mediaQuery';
import { PartDetailSheet } from '../inventory/PartDetailSheet';
import { PanelDetailSheet } from './PanelDetailSheet';
import { PanelListSubView } from './PanelListSubView';
import { TvCompareSubView } from './TvCompareSubView';
import { TvDetailContent } from './TvDetailContent';
import { TvDetailSheet } from './TvDetailSheet';
import { TvModelListSubView } from './TvModelListSubView';

type TvSubTab = 'models' | 'compare' | 'panels';
const PAGE_SIZE = 50;

interface TvsPanelsViewProps {
  db: Database;
  dbRevision: number;
  canViewCost: boolean;
  userRole: UserRoleKind;
  serverUrl: string;
  authToken?: string;
  decryptedPartCosts: Record<string, number> | null;
  canServerSync: boolean;
  syncing: boolean;
  onTriggerSync: () => void;
  initialTvId: string | null;
  onClearInitialTv: () => void;
  onCopy: (text: string) => void;
  onSelectDbFile: (file: File) => void;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
}

export function TvsPanelsView({
  db,
  dbRevision,
  canViewCost,
  userRole,
  serverUrl,
  authToken,
  decryptedPartCosts,
  canServerSync,
  syncing,
  onTriggerSync,
  initialTvId,
  onClearInitialTv,
  onCopy,
  onSelectDbFile,
  onStockAdjusted,
}: TvsPanelsViewProps) {
  const { t } = useI18n();
  const isWide = useIsWideLayout();

  const [subTab, setSubTab] = useState<TvSubTab>('models');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [showAllOverride, setShowAllOverride] = useState(false);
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
    if (!searchInput.trim()) {
      setDebouncedSearch('');
      setLimit(PAGE_SIZE);
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setLimit(PAGE_SIZE);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const totals = useMemo(() => getSearchableTotals(db), [db, dbRevision]);
  const showResults = shouldShowCatalogResults(debouncedSearch, showAllOverride);

  const tvResults = useMemo(
    () =>
      subTab === 'models' && showResults
        ? searchTvModels(db, { search: debouncedSearch, limit, offset: 0 })
        : { items: [], totalCount: 0 },
    [db, dbRevision, subTab, showResults, debouncedSearch, limit],
  );

  const panelResults = useMemo(
    () =>
      subTab === 'panels' && showResults
        ? searchPanelInfos(db, { search: debouncedSearch, limit, offset: 0 })
        : { items: [], totalCount: 0 },
    [db, dbRevision, subTab, showResults, debouncedSearch, limit],
  );

  const headerControls = (
    <div className="sticky-search-card stack-sm">
      <div className="segmented">
        {(['models', 'compare', 'panels'] as const).map((tabId) => (
          <button
            key={tabId}
            type="button"
            className={`segmented-btn ${subTab === tabId ? 'active' : ''}`}
            onClick={() => {
              setSubTab(tabId);
              if (tabId !== 'compare') {
                setSearchInput('');
                setShowAllOverride(false);
                setLimit(PAGE_SIZE);
              }
            }}
          >
            {tabId === 'models' ? t.tabTvModels : tabId === 'compare' ? t.tabCompareTvs : t.tabPanelInfo}
          </button>
        ))}
      </div>

      {subTab !== 'compare' && (
        <>
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <Search size={17} />
            </span>
            <input
              type="search"
              dir="auto"
              className="input search-input-padded"
              value={searchInput}
              onChange={(e) => {
                const nextVal = e.target.value;
                setSearchInput(nextVal);
                if (!nextVal.trim()) {
                  setDebouncedSearch('');
                  setShowAllOverride(false);
                }
              }}
              placeholder={subTab === 'models' ? t.searchTvPlaceholder : t.searchPanelPlaceholder}
            />
          </div>
          <div className="text-muted" style={{ fontSize: '0.8rem' }}>
            {showResults ? (
              <>
                <Ltr>
                  {(subTab === 'models' ? tvResults.totalCount : panelResults.totalCount).toLocaleString()}
                </Ltr>{' '}
                {t.resultsCount}
              </>
            ) : (
              <>
                {t.availableToSearchPrefix}:{' '}
                <Ltr>
                  {(subTab === 'models' ? totals.tvsTotal : totals.panelsTotal).toLocaleString()}
                </Ltr>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <PullToRefreshBar
      canServerSync={canServerSync}
      syncing={syncing}
      onTriggerSync={onTriggerSync}
      onSelectDbFile={onSelectDbFile}
    >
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
              {!showResults ? (
                <SearchFirstEmptyState
                  prompt={t.searchFirstTvPrompt}
                  availableCount={totals.tvsTotal}
                  unitLabel={t.unitTvLabel}
                  onShowAll={() => setShowAllOverride(true)}
                />
              ) : (
                <TvModelListSubView
                  items={tvResults.items}
                  totalCount={tvResults.totalCount}
                  selectedTvId={selectedTvId}
                  onSelectTv={(tvId) => setSelectedTvId(tvId)}
                  onLoadMore={() => setLimit((prev) => prev + PAGE_SIZE)}
                />
              )}
            </div>

            <div className="split-detail-pane">
              <div className="card">
                <TvDetailContent
                  db={db}
                  dbRevision={dbRevision}
                  tvId={selectedTvId}
                  canViewCost={canViewCost}
                  decryptedPartCosts={decryptedPartCosts}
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
            {!showResults ? (
              <SearchFirstEmptyState
                prompt={t.searchFirstPanelPrompt}
                availableCount={totals.panelsTotal}
                unitLabel={t.unitPanelLabel}
                onShowAll={() => setShowAllOverride(true)}
              />
            ) : (
              <PanelListSubView
                items={panelResults.items}
                totalCount={panelResults.totalCount}
                onSelectPanel={(panId) => setSelectedPanelId(panId)}
                onLoadMore={() => setLimit((prev) => prev + PAGE_SIZE)}
              />
            )}
          </div>
        )}
      </div>

      {!isWide && (
        <TvDetailSheet
          db={db}
          dbRevision={dbRevision}
          tvId={selectedTvId}
          canViewCost={canViewCost}
          decryptedPartCosts={decryptedPartCosts}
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
        dbRevision={dbRevision}
        productId1={selectedPartId}
        canViewCost={canViewCost}
        userRole={userRole}
        serverUrl={serverUrl}
        authToken={authToken}
        decryptedPartCosts={decryptedPartCosts}
        onClose={() => setSelectedPartId(null)}
        onCopy={onCopy}
        onSelectTv={(tvId) => {
          setSelectedPartId(null);
          setSubTab('models');
          setSelectedTvId(tvId);
        }}
        onStockAdjusted={onStockAdjusted}
      />
    </PullToRefreshBar>
  );
}
