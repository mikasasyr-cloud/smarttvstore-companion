import { Search, SlidersHorizontal } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import type { InventoryStatusCounts } from '../../db/queries/inventory';
import type { InventorySortMode, MasterTypeOption, StockFilterMode } from '../../db/types';
import { useI18n } from '../../i18n';
import { formatRelativeTime } from '../../i18n/labels';
import { InventoryChipsBar } from './InventoryChipsBar';

interface InventoryFilterHeaderProps {
  searchInput: string;
  typeFilter: string;
  stockFilter: StockFilterMode;
  sortMode: InventorySortMode;
  partTypes: MasterTypeOption[];
  statusCounts: InventoryStatusCounts;
  showResults: boolean;
  totalCount: number;
  partsTotal: number;
  activeFilterCount: number;
  lastSyncIso: string;
  onSearchChange: (value: string) => void;
  onSelectType: (typeName: string) => void;
  onSelectStock: (mode: StockFilterMode) => void;
  onOpenFilterModal: () => void;
}

export function InventoryFilterHeader({
  searchInput,
  typeFilter,
  stockFilter,
  sortMode,
  partTypes,
  statusCounts,
  showResults,
  totalCount,
  partsTotal,
  activeFilterCount,
  lastSyncIso,
  onSearchChange,
  onSelectType,
  onSelectStock,
  onOpenFilterModal,
}: InventoryFilterHeaderProps) {
  const { t } = useI18n();

  const sortLabelMap: Record<InventorySortMode, string> = {
    sortIdAsc: t.sortSortIdAsc,
    newest: t.sortNewest,
    qty_desc: t.sortQtyDesc,
    qty_asc: t.sortQtyAsc,
  };

  const syncRel = lastSyncIso ? formatRelativeTime(lastSyncIso, t) : '';

  return (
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
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPartsPlaceholder}
          />
        </div>

        <button
          type="button"
          className="btn filter-btn"
          aria-label={t.filtersTitle}
          onClick={onOpenFilterModal}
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
        statusCounts={statusCounts}
        onSelectType={onSelectType}
        onSelectStock={onSelectStock}
      />

      <div className="row-between text-muted inventory-meta-line">
        <span>
          {showResults ? (
            <>
              <Ltr>{totalCount.toLocaleString()}</Ltr> {t.resultsCount}
            </>
          ) : (
            <>
              {t.availableToSearchPrefix}: <Ltr>{partsTotal.toLocaleString()}</Ltr>
            </>
          )}
        </span>
        <span>
          {t.sortOrderLabel}: {sortLabelMap[sortMode]}
          {syncRel ? ` · ${t.syncedBadgePrefix} ${syncRel}` : ''}
        </span>
      </div>
    </div>
  );
}
