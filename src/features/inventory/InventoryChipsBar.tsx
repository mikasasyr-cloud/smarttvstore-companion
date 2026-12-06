import { X } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import type { InventoryStatusCounts } from '../../db/queries/inventory';
import type { MasterTypeOption, StockFilterMode } from '../../db/types';
import { useI18n } from '../../i18n';
import { getPartTypeColor } from '../../i18n/labels';

interface InventoryChipsBarProps {
  partTypes: MasterTypeOption[];
  typeFilter: string;
  stockFilter: StockFilterMode;
  statusCounts: InventoryStatusCounts;
  onSelectType: (typeName: string) => void;
  onSelectStock: (mode: StockFilterMode) => void;
}

export function InventoryChipsBar({
  partTypes,
  typeFilter,
  stockFilter,
  statusCounts,
  onSelectType,
  onSelectStock,
}: InventoryChipsBarProps) {
  const { t } = useI18n();

  const statusPills: {
    mode: StockFilterMode;
    label: string;
    count: number;
    dotClass?: string;
  }[] = [
    { mode: 'all', label: t.stockStatusAllPill, count: statusCounts.all },
    { mode: 'in_stock', label: t.stockStatusInStockPill, count: statusCounts.inStock, dotClass: 'dot-in-stock' },
    { mode: 'low', label: t.stockStatusLowPill, count: statusCounts.low, dotClass: 'dot-low' },
    { mode: 'out', label: t.stockStatusOutPill, count: statusCounts.out, dotClass: 'dot-out' },
  ];

  return (
    <div className="stack-sm" style={{ gap: '0.4rem' }}>
      <div className="chip-scroll">
        {statusPills.map((pill) => (
          <button
            key={pill.mode}
            type="button"
            className={`chip status-pill ${stockFilter === pill.mode ? 'active' : ''}`}
            onClick={() => onSelectStock(pill.mode)}
          >
            {pill.dotClass && <span className={`status-dot ${pill.dotClass}`} aria-hidden="true" />}
            <span>{pill.label}</span>
            <span className="pill-count">
              <Ltr>{pill.count.toLocaleString()}</Ltr>
            </span>
          </button>
        ))}

        {stockFilter === 'backstock' && (
          <button type="button" className="chip active" onClick={() => onSelectStock('all')}>
            <span>{t.stockBackstock}</span>
            <X size={14} />
          </button>
        )}
      </div>

      <div className="chip-scroll">
        <button
          type="button"
          className={`chip ${typeFilter === 'ALL' ? 'active' : ''}`}
          onClick={() => onSelectType('ALL')}
        >
          {t.allTypes}
        </button>

        {partTypes.map((pt) => (
          <button
            key={pt.typeName}
            type="button"
            className={`chip ${typeFilter === pt.typeName ? 'active' : ''}`}
            onClick={() => onSelectType(pt.typeName)}
          >
            <span
              className="type-square"
              style={{ backgroundColor: getPartTypeColor(pt.typeName) }}
            />
            <Ltr>{pt.typeName}</Ltr>
          </button>
        ))}
      </div>
    </div>
  );
}
