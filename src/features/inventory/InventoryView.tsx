import type { Database } from 'sql.js';
import { useEffect, useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { PullToRefreshBar } from '../../components/PullToRefreshBar';
import { SearchFirstEmptyState } from '../../components/SearchFirstEmptyState';
import { getInventoryStatusCounts, searchParts } from '../../db/queries/inventory';
import { getInventoryPartTypes } from '../../db/queries/settings';
import {
  buildCatalogSearchIndex,
  getUnfilteredInventoryMatchCount,
} from '../../db/searchIndex';
import { getSearchableTotals, shouldShowInventoryResults } from '../../db/searchPolicy';
import type {
  InventorySortMode,
  ProductModel,
  StockFilterMode,
  UserRoleKind,
} from '../../db/types';
import { useI18n } from '../../i18n';
import { useIsWideLayout } from '../../utils/mediaQuery';
import { FilterBottomSheet } from './FilterBottomSheet';
import { InventoryFilterHeader } from './InventoryFilterHeader';
import { InventoryRow } from './InventoryRow';
import { PartDetailContent } from './PartDetailContent';
import { PartDetailSheet } from './PartDetailSheet';

const PAGE_SIZE = 50;

interface InventoryViewProps {
  db: Database;
  dbRevision: number;
  canViewCost: boolean;
  userRole: UserRoleKind;
  serverUrl: string;
  authToken?: string;
  decryptedPartCosts: Record<string, number> | null;
  canServerSync: boolean;
  syncing: boolean;
  lastSyncIso: string;
  initialPartId: string | null;
  onClearInitialPart: () => void;
  onTriggerSync: () => void;
  onCopy: (text: string) => void;
  onJumpToTv: (tvId: string) => void;
  onSelectDbFile: (file: File) => void;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
  onRequestUnlockCosts?: () => void;
}

export function InventoryView({
  db,
  dbRevision,
  canViewCost,
  userRole,
  serverUrl,
  authToken,
  decryptedPartCosts,
  canServerSync,
  syncing,
  lastSyncIso,
  initialPartId,
  onClearInitialPart,
  onTriggerSync,
  onCopy,
  onJumpToTv,
  onSelectDbFile,
  onStockAdjusted,
  onRequestUnlockCosts,
}: InventoryViewProps) {
  const { t } = useI18n();
  const isWide = useIsWideLayout();

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<StockFilterMode>('in_stock');
  const [sortMode, setSortMode] = useState<InventorySortMode>('sortIdAsc');
  const [showAllOverride, setShowAllOverride] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(initialPartId);

  useEffect(() => {
    if (initialPartId) {
      setSelectedPartId(initialPartId);
      onClearInitialPart();
    }
  }, [initialPartId, onClearInitialPart]);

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

  const partTypes = useMemo(() => getInventoryPartTypes(db), [db, dbRevision]);
  const totals = useMemo(() => getSearchableTotals(db), [db, dbRevision]);
  const catalogIndex = useMemo(() => buildCatalogSearchIndex(db), [db, dbRevision]);
  const statusCounts = useMemo(
    () => getInventoryStatusCounts(db, debouncedSearch, typeFilter, catalogIndex),
    [db, catalogIndex, debouncedSearch, typeFilter],
  );

  const showResults = shouldShowInventoryResults({
    debouncedSearch,
    typeFilter,
    stockFilter,
    sortMode,
    showAllOverride,
  });

  const { items, totalCount } = useMemo(
    () =>
      showResults
        ? searchParts(db, {
            search: debouncedSearch,
            typeFilter,
            stockFilter,
            sortMode,
            limit,
            offset: 0,
            prebuiltIndex: catalogIndex,
          })
        : { items: [], totalCount: 0 },
    [db, catalogIndex, showResults, debouncedSearch, typeFilter, stockFilter, sortMode, limit],
  );

  const hasRestrictiveFilter = stockFilter !== 'all' || typeFilter !== 'ALL';
  const unfilteredHintCount = useMemo(() => {
    if (!showResults || items.length > 0 || !debouncedSearch.trim() || !hasRestrictiveFilter) {
      return 0;
    }
    return getUnfilteredInventoryMatchCount(catalogIndex, debouncedSearch);
  }, [showResults, items.length, debouncedSearch, hasRestrictiveFilter, catalogIndex]);

  const activeFilterCount =
    (stockFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (sortMode !== 'sortIdAsc' ? 1 : 0);

  return (
    <PullToRefreshBar
      canServerSync={canServerSync}
      syncing={syncing}
      onTriggerSync={onTriggerSync}
      onSelectDbFile={onSelectDbFile}
    >
      <div className="split-layout">
        <div className="stack-md">
          <InventoryFilterHeader
            searchInput={searchInput}
            typeFilter={typeFilter}
            stockFilter={stockFilter}
            sortMode={sortMode}
            partTypes={partTypes}
            statusCounts={statusCounts}
            showResults={showResults}
            totalCount={totalCount}
            partsTotal={totals.partsTotal}
            activeFilterCount={activeFilterCount}
            lastSyncIso={lastSyncIso}
            onSearchChange={(nextVal) => {
              setSearchInput(nextVal);
              if (!nextVal.trim()) {
                setDebouncedSearch('');
                setShowAllOverride(false);
              }
            }}
            onSelectType={(typeName) => {
              setTypeFilter(typeName);
              setLimit(PAGE_SIZE);
            }}
            onSelectStock={(mode) => {
              setStockFilter(mode);
              setLimit(PAGE_SIZE);
            }}
            onOpenFilterModal={() => setFilterOpen(true)}
          />

          {!showResults ? (
            <SearchFirstEmptyState
              prompt={t.searchFirstInventoryPrompt}
              availableCount={totals.partsTotal}
              unitLabel={t.unitPartLabel}
              onShowAll={() => setShowAllOverride(true)}
            />
          ) : items.length === 0 ? (
            <div className="card zero-filter-hint-card">
              <div className="text-muted">{t.noResults}</div>
              {unfilteredHintCount > 0 && (
                <button
                  type="button"
                  className="btn zero-filter-hint-btn"
                  onClick={() => {
                    setStockFilter('all');
                    setTypeFilter('ALL');
                    setLimit(PAGE_SIZE);
                  }}
                >
                  {t.zeroFilterHintTemplate.replace('{count}', unfilteredHintCount.toLocaleString())}
                </button>
              )}
            </div>
          ) : (
            <div className="compact-list">
              {items.map((part: ProductModel) => (
                <InventoryRow
                  key={part.productId1}
                  part={part}
                  selected={selectedPartId === part.productId1}
                  onSelect={() => setSelectedPartId(part.productId1)}
                />
              ))}
            </div>
          )}

          {showResults && items.length < totalCount && (
            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
            >
              {t.loadMore} (<Ltr>{items.length} / {totalCount}</Ltr>)
            </button>
          )}
        </div>

        <div className="split-detail-pane">
          <div className="card">
            <PartDetailContent
              db={db}
              dbRevision={dbRevision}
              productId1={selectedPartId}
              searchQuery={debouncedSearch}
              canViewCost={canViewCost}
              userRole={userRole}
              serverUrl={serverUrl}
              authToken={authToken}
              decryptedPartCosts={decryptedPartCosts}
              onRequestUnlockCosts={onRequestUnlockCosts}
              showCloseButton={false}
              onCopy={onCopy}
              onSelectTv={onJumpToTv}
              onStockAdjusted={onStockAdjusted}
            />
          </div>
        </div>
      </div>

      {!isWide && (
        <PartDetailSheet
          db={db}
          dbRevision={dbRevision}
          productId1={selectedPartId}
          searchQuery={debouncedSearch}
          canViewCost={canViewCost}
          userRole={userRole}
          serverUrl={serverUrl}
          authToken={authToken}
          decryptedPartCosts={decryptedPartCosts}
          onRequestUnlockCosts={onRequestUnlockCosts}
          onClose={() => setSelectedPartId(null)}
          onCopy={onCopy}
          onSelectTv={(tvId) => { setSelectedPartId(null); onJumpToTv(tvId); }}
          onStockAdjusted={onStockAdjusted}
        />
      )}

      <FilterBottomSheet
        open={filterOpen}
        partTypes={partTypes}
        typeFilter={typeFilter}
        stockFilter={stockFilter}
        sortMode={sortMode}
        onChangeType={(v) => { setTypeFilter(v); setLimit(PAGE_SIZE); }}
        onChangeStock={(v) => { setStockFilter(v); setLimit(PAGE_SIZE); }}
        onChangeSort={(v) => { setSortMode(v); setLimit(PAGE_SIZE); }}
        onReset={() => {
          setTypeFilter('ALL'); setStockFilter('in_stock'); setSortMode('sortIdAsc');
          setShowAllOverride(false); setLimit(PAGE_SIZE);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </PullToRefreshBar>
  );
}
