import type { Database } from 'sql.js';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  X,
} from 'lucide-react';
import { useMemo } from 'react';
import { Ltr } from '../../components/Ltr';
import { isBlankOrPlaceholder } from '../../db/decimal';
import { getPartDetail } from '../../db/queries/inventory';
import { matchesAllTokens, normalizeAndTokenize, normalizeSearchText } from '../../db/searchIndex';
import type { TvModel, UserRoleKind } from '../../db/types';
import { useI18n } from '../../i18n';
import { formatDocStatus, formatUnitLabel, getPartTypeColor } from '../../i18n/labels';
import { resolveEffectivePartCost } from '../../sync/unlockPolicy';
import { PartMetricsCard } from './PartMetricsCard';
import { StockAdjustBar } from './StockAdjustBar';

interface PartDetailContentProps {
  db: Database;
  dbRevision: number;
  productId1: string | null;
  searchQuery?: string;
  canViewCost: boolean;
  userRole: UserRoleKind;
  serverUrl: string;
  authToken?: string;
  decryptedPartCosts: Record<string, number> | null;
  onRequestUnlockCosts?: () => void;
  showCloseButton: boolean;
  onClose?: () => void;
  onCopy: (text: string) => void;
  onSelectTv: (tvId: string) => void;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
}

function doesTvMatchSearch(tv: TvModel, searchQuery?: string): boolean {
  const tokens = normalizeAndTokenize(searchQuery ?? '');
  if (tokens.length === 0) return false;
  const haystack = normalizeSearchText(
    [
      tv.tvId,
      tv.tvBrand,
      tv.primaryModel,
      tv.model,
      tv.chassisModel,
      tv.panel,
      tv.versionNo,
    ]
      .filter(Boolean)
      .join(' '),
  );
  return matchesAllTokens(haystack, tokens);
}

export function PartDetailContent({
  db,
  dbRevision,
  productId1,
  searchQuery,
  canViewCost,
  userRole,
  serverUrl,
  authToken,
  decryptedPartCosts,
  onRequestUnlockCosts,
  showCloseButton,
  onClose,
  onCopy,
  onSelectTv,
  onStockAdjusted,
}: PartDetailContentProps) {
  const { t, lang, dir } = useI18n();
  const detail = useMemo(
    () => (productId1 ? getPartDetail(db, productId1) : null),
    [db, dbRevision, productId1],
  );

  if (!productId1 || !detail) {
    return (
      <div className="card text-muted" style={{ textAlign: 'center', padding: '2rem' }}>
        {t.selectItemPrompt}
      </div>
    );
  }

  const { part, linkedTvs, reservations, matchedPanels } = detail;
  const resolvedCost = resolveEffectivePartCost(
    canViewCost,
    decryptedPartCosts,
    part.productId1,
    part.cost,
  );
  const hasDriveUrl = Boolean(part.picture && /^https?:\/\//i.test(part.picture.trim()));
  const unitText = formatUnitLabel(part.unit, lang);
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="stack-md">
      <div className="row-between">
        <div className="stack-sm" style={{ gap: '0.35rem', minWidth: 0 }}>
          <h2 className="text-primary-title mono-code" style={{ fontSize: '1.2rem' }}>
            <Ltr>{part.productId1}</Ltr>
          </h2>
          <div className="row-wrap" style={{ gap: '0.4rem' }}>
            {part.type && (
              <span className="badge">
                <span
                  className="type-square"
                  style={{ backgroundColor: getPartTypeColor(part.type) }}
                />
                <Ltr>{part.type}</Ltr>
              </span>
            )}
            {part.sortId && (
              <span className="badge badge-accent mono-code">
                <Ltr>{part.sortId}</Ltr>
              </span>
            )}
          </div>
        </div>

        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onCopy(part.productId1)}
          >
            <Copy size={15} />
            <span>{t.copyCode}</span>
          </button>
          {showCloseButton && onClose && (
            <button type="button" className="btn btn-sm" aria-label={t.closeLabel} onClick={onClose}>
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <PartMetricsCard
        part={part}
        canViewCost={canViewCost}
        resolvedCost={resolvedCost}
        hasSyncedCostBundle={Boolean(decryptedPartCosts)}
        onRequestUnlockCosts={onRequestUnlockCosts}
      />

      <StockAdjustBar
        partId={part.productId1}
        currentQty={part.quantity}
        userRole={userRole}
        serverUrl={serverUrl}
        authToken={authToken}
        onStockAdjusted={onStockAdjusted}
      />

      {hasDriveUrl && (
        <a
          href={part.picture!}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          <ExternalLink size={16} />
          <span>{t.openDrivePhoto}</span>
        </a>
      )}

      {reservations.length > 0 && (
        <div className="stack-sm">
          <h3 className="text-primary-title">{t.activeReservationsLabel}</h3>
          {reservations.map((res) => (
            <div key={res.orderId} className="card row-between" style={{ padding: '0.625rem' }}>
              <div>
                <strong>{res.partyName}</strong>
                <div className="text-muted">
                  <Ltr>{res.orderDate.slice(0, 10)}</Ltr> · {formatDocStatus(res.orderStatus, lang)}
                </div>
              </div>
              <span className="badge badge-warning">
                <Ltr>{res.orderedQty}</Ltr> {unitText}
              </span>
            </div>
          ))}
        </div>
      )}

      {matchedPanels.length > 0 && (
        <div className="stack-sm">
          <h3 className="text-primary-title">{t.matchedPanelsLabel}</h3>
          {matchedPanels.map((pan) => (
            <div key={pan.panelId1} className="card" style={{ padding: '0.625rem' }}>
              <div className="mono-code"><Ltr>{pan.panelId1}</Ltr></div>
              <div className="text-muted">
                <Ltr>{[pan.brand, pan.size, pan.resolution, pan.mainCof].filter(Boolean).join(' · ') || '—'}</Ltr>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="stack-sm">
        <h3 className="text-primary-title">
          {t.compatibleTvsLabel} (<Ltr>{linkedTvs.length}</Ltr>)
        </h3>
        {linkedTvs.length === 0 ? (
          <div className="text-muted">{t.noResults}</div>
        ) : (
          <div className="compact-list">
            {linkedTvs.map((tv) => {
              const title = [tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ').trim();
              const sub = [tv.tvId, tv.size].filter(Boolean).join(' · ');
              const isMatched = doesTvMatchSearch(tv, searchQuery);
              const hasVersion = !isBlankOrPlaceholder(tv.versionNo);
              return (
                <button
                  key={tv.tvId}
                  type="button"
                  className={`compact-row ${isMatched ? 'compact-row-match' : ''}`}
                  onClick={() => onSelectTv(tv.tvId)}
                >
                  <div className="compact-row-main">
                    <div className="compact-row-line1">
                      {title ? (
                        <strong style={{ fontSize: '0.92rem' }}>
                          <bdi dir="auto">{title}</bdi>
                        </strong>
                      ) : (
                        <span className="badge badge-warning">
                          <AlertTriangle size={13} />
                          <span>{t.unnamedTvBadge}</span>
                        </span>
                      )}
                      {hasVersion && (
                        <span className="version-chip mono-code">
                          <Ltr>{tv.versionNo!.trim()}</Ltr>
                        </span>
                      )}
                      {isMatched && (
                        <span className="badge badge-warning">{t.matchedSearchBadge}</span>
                      )}
                    </div>
                    <div className="compact-row-line2 mono-code">
                      <Ltr>{sub || tv.tvId}</Ltr>
                    </div>
                  </div>
                  <ChevronIcon size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
