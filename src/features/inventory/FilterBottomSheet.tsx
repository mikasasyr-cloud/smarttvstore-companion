import { RotateCcw, X } from 'lucide-react';
import type { InventorySortMode, MasterTypeOption, StockFilterMode } from '../../db/types';
import { useI18n } from '../../i18n';
import { Ltr } from '../../components/Ltr';

interface FilterBottomSheetProps {
  open: boolean;
  partTypes: MasterTypeOption[];
  typeFilter: string;
  stockFilter: StockFilterMode;
  sortMode: InventorySortMode;
  onChangeType: (val: string) => void;
  onChangeStock: (val: StockFilterMode) => void;
  onChangeSort: (val: InventorySortMode) => void;
  onReset: () => void;
  onClose: () => void;
}

export function FilterBottomSheet({
  open,
  partTypes,
  typeFilter,
  stockFilter,
  sortMode,
  onChangeType,
  onChangeStock,
  onChangeSort,
  onReset,
  onClose,
}: FilterBottomSheetProps) {
  const { t } = useI18n();
  if (!open) return null;

  const stockOptions: { id: StockFilterMode; label: string }[] = [
    { id: 'in_stock', label: t.stockInStock },
    { id: 'all', label: t.stockAll },
    { id: 'low', label: t.stockLow },
    { id: 'out', label: t.stockOut },
    { id: 'backstock', label: t.stockBackstock },
  ];

  const sortOptions: { id: InventorySortMode; label: string }[] = [
    { id: 'sortIdAsc', label: t.sortSortIdAsc },
    { id: 'newest', label: t.sortNewest },
    { id: 'qty_desc', label: t.sortQtyDesc },
    { id: 'qty_asc', label: t.sortQtyAsc },
  ];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet stack-md" onClick={(e) => e.stopPropagation()}>
        <div className="drag-handle" aria-hidden="true" />

        <div className="row-between">
          <h2 className="text-primary-title">{t.filtersTitle}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
            <span>{t.closeLabel}</span>
          </button>
        </div>

        <div className="stack-sm">
          <div className="text-muted" style={{ fontWeight: 700 }}>{t.storeQtyLabel}</div>
          <div className="row-wrap">
            {stockOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip ${stockFilter === opt.id ? 'active' : ''}`}
                onClick={() => onChangeStock(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="stack-sm">
          <div className="text-muted" style={{ fontWeight: 700 }}>{t.partTypeLabel}</div>
          <div className="row-wrap">
            <button
              type="button"
              className={`chip ${typeFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => onChangeType('ALL')}
            >
              {t.allTypes}
            </button>
            {partTypes.map((pt) => (
              <button
                key={pt.typeName}
                type="button"
                className={`chip ${typeFilter === pt.typeName ? 'active' : ''}`}
                onClick={() => onChangeType(pt.typeName)}
              >
                <Ltr>{pt.typeName}</Ltr>
              </button>
            ))}
          </div>
        </div>

        <div className="stack-sm">
          <div className="text-muted" style={{ fontWeight: 700 }}>{t.sortOrderLabel}</div>
          <div className="row-wrap">
            {sortOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip ${sortMode === opt.id ? 'active' : ''}`}
                onClick={() => onChangeSort(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="row-between" style={{ paddingTop: '0.5rem' }}>
          <button type="button" className="btn btn-sm" onClick={onReset}>
            <RotateCcw size={15} />
            <span>{t.resetFiltersBtn}</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {t.applyFiltersBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
