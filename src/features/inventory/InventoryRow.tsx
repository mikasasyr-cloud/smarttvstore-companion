import { MapPin } from 'lucide-react';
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
  const dotClass =
    status === 'in_stock' ? 'dot-in-stock' : status === 'low' ? 'dot-low' : 'dot-out';
  const loc = part.location?.trim();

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
            <span className="badge" style={{ fontSize: '0.74rem', padding: '0.12rem 0.45rem' }}>
              <span
                className="type-square"
                style={{ backgroundColor: getPartTypeColor(part.type) }}
              />
              <Ltr>{part.type}</Ltr>
            </span>
          )}
          {loc && (
            <span className="location-dark-pill mono-code">
              <MapPin size={11} />
              <Ltr>{loc}</Ltr>
            </span>
          )}
        </div>

        <div className="compact-row-line2">
          <Ltr>{part.sortId?.trim() || '—'}</Ltr>
          {part.productId2?.trim() ? (
            <>
              {' · '}
              <bdi dir="ltr">{part.productId2.trim()}</bdi>
            </>
          ) : null}
        </div>
      </div>

      <div className="qty-col">
        <div className={`qty-num ${qtyClass}`}>
          <Ltr>{part.quantity}</Ltr>
        </div>
        <div className={`qty-status-row ${qtyClass}`}>
          <span className={`status-dot ${dotClass}`} aria-hidden="true" />
          <span>{statusText}</span>
        </div>
      </div>
    </button>
  );
}
