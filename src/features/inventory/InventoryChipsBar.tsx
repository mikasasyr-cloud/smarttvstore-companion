import { X } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import type { MasterTypeOption, StockFilterMode } from '../../db/types';
import { useI18n } from '../../i18n';

interface InventoryChipsBarProps {
  partTypes: MasterTypeOption[];
  typeFilter: string;
  stockFilter: StockFilterMode;
  onSelectType: (typeName: string) => void;
  onClearStock: () => void;
}

export function InventoryChipsBar({
  partTypes,
  typeFilter,
  stockFilter,
  onSelectType,
  onClearStock,
}: InventoryChipsBarProps) {
  const { t } = useI18n();

  const stockChipLabel: Record<StockFilterMode, string> = {
    in_stock: t.stockInStock,
    all: t.stockAll,
    low: t.stockLow,
    out: t.stockOut,
    backstock: t.stockBackstock,
  };

  return (
    <div className="chip-scroll">
      {stockFilter !== 'all' && (
        <button type="button" className="chip active" onClick={onClearStock}>
          <span>{stockChipLabel[stockFilter]}</span>
          <X size={14} />
        </button>
      )}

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
          <Ltr>{pt.typeName}</Ltr>
        </button>
      ))}
    </div>
  );
}
