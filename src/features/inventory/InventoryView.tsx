import type { Database } from 'sql.js';
import { useEffect, useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { searchParts, type StockFilterMode } from '../../db/queries/inventory';
import { getInventoryPartTypes } from '../../db/queries/settings';
import type { ProductModel } from '../../db/types';
import { useI18n } from '../../i18n';
import { PartDetailSheet } from './PartDetailSheet';

const PAGE_SIZE = 50;

interface InventoryViewProps {
  db: Database;
  isUnlocked: boolean;
  onCopy: (text: string) => void;
  onJumpToTv: (tvId: string) => void;
}

export function InventoryView({
  db,
  isUnlocked,
  onCopy,
  onJumpToTv,
}: InventoryViewProps) {
  const { t } = useI18n();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [stockFilter, setStockFilter] = useState<StockFilterMode>('in_stock');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setLimit(PAGE_SIZE);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const partTypes = useMemo(() => getInventoryPartTypes(db), [db]);

  const { items, totalCount } = useMemo(
    () =>
      searchParts(db, {
        search: debouncedSearch,
        typeFilter,
        stockFilter,
        limit,
        offset: 0,
      }),
    [db, debouncedSearch, typeFilter, stockFilter, limit],
  );

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <input
          type="search"
          className="input"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t.searchPartsPlaceholder}
        />

        <div className="segmented">
          {(
            [
              { id: 'in_stock', label: t.stockInStock },
              { id: 'all', label: t.stockAll },
              { id: 'backstock', label: t.stockBackstock },
            ] as { id: StockFilterMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`segmented-btn ${stockFilter === mode.id ? 'active' : ''}`}
              onClick={() => {
                setStockFilter(mode.id);
                setLimit(PAGE_SIZE);
              }}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="chip-scroll">
          <button
            type="button"
            className={`chip ${typeFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => {
              setTypeFilter('ALL');
              setLimit(PAGE_SIZE);
            }}
          >
            {t.allTypes}
          </button>
          {partTypes.map((pt) => (
            <button
              key={pt.typeName}
              type="button"
              className={`chip ${typeFilter === pt.typeName ? 'active' : ''}`}
              onClick={() => {
                setTypeFilter(pt.typeName);
                setLimit(PAGE_SIZE);
              }}
            >
              <Ltr>{pt.typeName}</Ltr>
            </button>
          ))}
        </div>

        <div className="text-muted">
          {t.resultsCount}: <Ltr>{totalCount}</Ltr>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="card text-muted">{t.noResults}</div>
      ) : (
        <div className="grid-2">
          {items.map((part: ProductModel) => (
            <div
              key={part.productId1}
              className="card card-interactive stack-sm"
              onClick={() => setSelectedPartId(part.productId1)}
            >
              <div className="row-between">
                <div style={{ minWidth: 0 }}>
                  <div className="mono-code" style={{ fontSize: '1rem', wordBreak: 'break-word' }}>
                    <Ltr>{part.productId1}</Ltr>
                  </div>
                  {part.productId2 && (
                    <div className="text-muted mono-code">
                      <Ltr>{part.productId2}</Ltr>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="btn btn-sm"
                  aria-label={t.copyCode}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopy(part.productId1);
                  }}
                >
                  📋
                </button>
              </div>

              <div className="row-wrap">
                {part.sortId && (
                  <span className="badge badge-accent">
                    <Ltr>{part.sortId}</Ltr>
                  </span>
                )}
                {part.location && (
                  <span className="badge">
                    📍 <Ltr>{part.location}</Ltr>
                  </span>
                )}
                {part.type && (
                  <span className="badge">
                    <Ltr>{part.type}</Ltr>
                  </span>
                )}
              </div>

              {(part.specifications || part.ledLayout || part.portLayout) && (
                <div className="text-muted" style={{ fontSize: '0.84rem' }}>
                  <Ltr>{part.specifications || part.ledLayout || part.portLayout}</Ltr>
                </div>
              )}

              <div className="row-between">
                <div className="row-wrap">
                  <span className={`badge ${part.quantity > 0 ? 'badge-success' : 'badge-danger'}`}>
                    {t.storeQtyLabel}: <Ltr>{part.quantity}</Ltr>
                  </span>
                  {part.backstockQty > 0 && (
                    <span className="badge badge-warning">
                      {t.backstockLabel}: <Ltr>{part.backstockQty}</Ltr>
                    </span>
                  )}
                </div>

                <div className="row-wrap">
                  <span className="badge badge-accent">
                    <Ltr>${formatMoney(part.price)}</Ltr>
                  </span>
                  {isUnlocked && (
                    <span className="badge badge-danger">
                      {t.costLabel}: <Ltr>${formatMoney(part.cost)}</Ltr>
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length < totalCount && (
        <button
          type="button"
          className="btn"
          style={{ width: '100%' }}
          onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
        >
          {t.loadMore} (<Ltr>{items.length} / {totalCount}</Ltr>)
        </button>
      )}

      <PartDetailSheet
        db={db}
        productId1={selectedPartId}
        isUnlocked={isUnlocked}
        onClose={() => setSelectedPartId(null)}
        onCopy={onCopy}
        onSelectTv={(tvId) => {
          setSelectedPartId(null);
          onJumpToTv(tvId);
        }}
      />
    </div>
  );
}
