import type { Database } from 'sql.js';
import { useEffect, useMemo, useState } from 'react';
import { PullToRefreshBar } from '../../components/PullToRefreshBar';
import { SearchFirstEmptyState } from '../../components/SearchFirstEmptyState';
import { searchUnifiedCompatibility } from '../../db/queries/compatSearch';
import { searchPanelInfos, searchTvModels } from '../../db/queries/tvs';
import { buildCatalogSearchIndex } from '../../db/searchIndex';
import { getSearchableTotals, shouldShowCatalogResults } from '../../db/searchPolicy';
import type { UserRoleKind } from '../../db/types';
import { useI18n } from '../../i18n';
import { useIsWideLayout } from '../../utils/mediaQuery';
import { PartDetailSheet } from '../inventory/PartDetailSheet';
import { CompatibilitySearchSubView } from './CompatibilitySearchSubView';
import { PanelDetailSheet } from './PanelDetailSheet';
import { PanelListSubView } from './PanelListSubView';
import { TvDetailContent } from './TvDetailContent';
import { TvDetailSheet } from './TvDetailSheet';
import { TvModelListSubView } from './TvModelListSubView';
import { TvsSearchHeader, type TvSubTab } from './TvsSearchHeader';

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
  const catalogIndex = useMemo(() => buildCatalogSearchIndex(db), [db, dbRevision]);
  const showResults =
    subTab === 'compat'
      ? debouncedSearch.trim().length > 0
      : shouldShowCatalogResults(debouncedSearch, showAllOverride);

  const tvResults = useMemo(
    () =>
      subTab === 'models' && showResults
        ? searchTvModels(db, { search: debouncedSearch, limit, offset: 0, prebuiltIndex: catalogIndex })
        : { items: [], totalCount: 0 },
    [db, catalogIndex, subTab, showResults, debouncedSearch, limit],
  );

  const panelResults = useMemo(
    () =>
      subTab === 'panels' && showResults
        ? searchPanelInfos(db, { search: debouncedSearch, limit, offset: 0, prebuiltIndex: catalogIndex })
        : { items: [], totalCount: 0 },
    [db, catalogIndex, subTab, showResults, debouncedSearch, limit],
  );

  const compatResults = useMemo(
    () =>
      subTab === 'compat' && showResults
        ? searchUnifiedCompatibility(db, debouncedSearch, catalogIndex)
        : { tvs: [], panels: [], parts: [] },
    [db, catalogIndex, subTab, showResults, debouncedSearch],
  );

  const activeCount =
    subTab === 'models'
      ? tvResults.totalCount
      : subTab === 'panels'
        ? panelResults.totalCount
        : compatResults.tvs.length + compatResults.panels.length + compatResults.parts.length;

  const availableCount =
    subTab === 'panels'
      ? totals.panelsTotal
      : subTab === 'compat'
        ? totals.tvsTotal + totals.panelsTotal
        : totals.tvsTotal;

  const headerControls = (
    <TvsSearchHeader
      subTab={subTab}
      searchInput={searchInput}
      showResults={showResults}
      activeCount={activeCount}
      availableCount={availableCount}
      onSelectTab={(tabId) => {
        setSubTab(tabId);
        setSearchInput('');
        setDebouncedSearch('');
        setShowAllOverride(false);
        setLimit(PAGE_SIZE);
      }}
      onSearchChange={(nextVal) => {
        setSearchInput(nextVal);
        if (!nextVal.trim()) {
          setDebouncedSearch('');
          setShowAllOverride(false);
        }
      }}
    />
  );

  return (
    <PullToRefreshBar
      canServerSync={canServerSync}
      syncing={syncing}
      onTriggerSync={onTriggerSync}
      onSelectDbFile={onSelectDbFile}
    >
      <div className="stack-md">
        {subTab === 'compat' ? (
          <div className="stack-md">
            {headerControls}
            {!showResults ? (
              <SearchFirstEmptyState
                prompt={t.searchFirstCompatPrompt}
                availableCount={availableCount}
                unitLabel={t.unitTvLabel}
              />
            ) : (
              <CompatibilitySearchSubView
                results={compatResults}
                onSelectTv={(tvId) => setSelectedTvId(tvId)}
                onSelectPanel={(panId) => setSelectedPanelId(panId)}
                onSelectPart={(pid) => setSelectedPartId(pid)}
              />
            )}
          </div>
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

      {(!isWide || subTab === 'compat') && (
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
          setSelectedTvId(tvId);
        }}
        onStockAdjusted={onStockAdjusted}
      />
    </PullToRefreshBar>
  );
}
