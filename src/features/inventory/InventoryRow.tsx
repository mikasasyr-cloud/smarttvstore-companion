import { Ltr } from '../../components/Ltr';
import { getStockStatus } from '../../db/queries/inventory';
import type { ProductModel } from '../../db/types';
import { useI18n } from '../../i18n';
import { getPartTypeColor } from '../../i18n/labels';

interface InventoryRowProps {
  part: ProductModel;
  selected: boolean;
  onSelect: () => void;
}

export function InventoryRow({ part, selected, onSelect }: InventoryRowProps) {
  const { t } = useI18n();
  const status = getStockStatus(part.quantity);
  const statusText =
    status === 'in_stock'
      ? t.statusAvailable
      : status === 'low'
        ? t.statusLow
        : t.statusOut;
  const qtyClass =
    status === 'in_stock' ? 'qty-in-stock' : status === 'low' ? 'qty-low' : 'qty-out';

  return (
    <button
      type="button"
      className={`compact-row ${selected ? 'selected' : ''}`}
      onClick={onSelect}
    >
      <div className="compact-row-main">
        <div className="compact-row-line1">
          <strong className="mono-code" style={{ fontSize: '0.96rem' }}>
            <Ltr>{part.productId1}</Ltr>
          </strong>
          {part.type && (
            <span className="badge" style={{ fontSize: '0.75rem', padding: '0.1rem 0.45rem' }}>
              <span
                className="type-square"
                style={{ backgroundColor: getPartTypeColor(part.type) }}
              />
              <Ltr>{part.type}</Ltr>
            </span>
          )}
        </div>

        <div className="compact-row-line2">
          <Ltr>{part.sortId?.trim() || '—'}</Ltr> · {t.locationLabel}{' '}
          <Ltr>{part.location?.trim() || '—'}</Ltr>
        </div>
      </div>

      <div className="qty-col">
        <div className={`qty-num ${qtyClass}`}>
          <Ltr>{part.quantity}</Ltr>
        </div>
        <div className={`qty-status ${qtyClass}`}>{statusText}</div>
      </div>
    </button>
  );
}
