import type { Database } from 'sql.js';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { PullToRefreshBar } from '../../components/PullToRefreshBar';
import { SearchFirstEmptyState } from '../../components/SearchFirstEmptyState';
import { searchParts } from '../../db/queries/inventory';
import { getInventoryPartTypes } from '../../db/queries/settings';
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
import { InventoryChipsBar } from './InventoryChipsBar';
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
  onTriggerSync: () => void;
  onCopy: (text: string) => void;
  onJumpToTv: (tvId: string) => void;
  onSelectDbFile: (file: File) => void;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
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
  onTriggerSync,
  onCopy,
  onJumpToTv,
  onSelectDbFile,
  onStockAdjusted,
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
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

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
          })
        : { items: [], totalCount: 0 },
    [db, dbRevision, showResults, debouncedSearch, typeFilter, stockFilter, sortMode, limit],
  );

  const activeFilterCount =
    (stockFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'ALL' ? 1 : 0) +
    (sortMode !== 'sortIdAsc' ? 1 : 0);

  const sortLabelMap: Record<InventorySortMode, string> = {
    sortIdAsc: t.sortSortIdAsc,
    newest: t.sortNewest,
    qty_desc: t.sortQtyDesc,
    qty_asc: t.sortQtyAsc,
  };

  return (
    <PullToRefreshBar
      canServerSync={canServerSync}
      syncing={syncing}
      onTriggerSync={onTriggerSync}
      onSelectDbFile={onSelectDbFile}
    >
      <div className="split-layout">
        <div className="stack-md">
          <div className="sticky-search-card stack-sm">
            <div className="search-row">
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
                  placeholder={t.searchPartsPlaceholder}
                />
              </div>

              <button
                type="button"
                className="btn filter-btn"
                aria-label={t.filtersTitle}
                onClick={() => setFilterOpen(true)}
              >
                <SlidersHorizontal size={17} />
                {activeFilterCount > 0 && (
                  <span className="filter-count-badge">
                    <Ltr>{activeFilterCount}</Ltr>
                  </span>
                )}
              </button>
            </div>

            <InventoryChipsBar
              partTypes={partTypes}
              typeFilter={typeFilter}
              stockFilter={stockFilter}
              onSelectType={(typeName) => {
                setTypeFilter(typeName);
                setLimit(PAGE_SIZE);
              }}
              onClearStock={() => {
                setStockFilter('all');
                setLimit(PAGE_SIZE);
              }}
            />

            <div className="row-between text-muted" style={{ fontSize: '0.8rem' }}>
              <span>
                {showResults ? (
                  <>
                    <Ltr>{totalCount.toLocaleString()}</Ltr> {t.resultsCount}
                  </>
                ) : (
                  <>
                    {t.availableToSearchPrefix}: <Ltr>{totals.partsTotal.toLocaleString()}</Ltr>
                  </>
                )}
              </span>
              <span>
                {t.sortOrderLabel}: {sortLabelMap[sortMode]} · {t.sortCompactMeta}
              </span>
            </div>
          </div>

          {!showResults ? (
            <SearchFirstEmptyState
              prompt={t.searchFirstInventoryPrompt}
              availableCount={totals.partsTotal}
              unitLabel={t.unitPartLabel}
              onShowAll={() => setShowAllOverride(true)}
            />
          ) : items.length === 0 ? (
            <div className="card text-muted">{t.noResults}</div>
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
              canViewCost={canViewCost}
              userRole={userRole}
              serverUrl={serverUrl}
              authToken={authToken}
              decryptedPartCosts={decryptedPartCosts}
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
          canViewCost={canViewCost}
          userRole={userRole}
          serverUrl={serverUrl}
          authToken={authToken}
          decryptedPartCosts={decryptedPartCosts}
          onClose={() => setSelectedPartId(null)}
          onCopy={onCopy}
          onSelectTv={(tvId) => {
            setSelectedPartId(null);
            onJumpToTv(tvId);
          }}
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
          setTypeFilter('ALL');
          setStockFilter('in_stock');
          setSortMode('sortIdAsc');
          setShowAllOverride(false);
          setLimit(PAGE_SIZE);
        }}
        onClose={() => setFilterOpen(false)}
      />
    </PullToRefreshBar>
  );
}
