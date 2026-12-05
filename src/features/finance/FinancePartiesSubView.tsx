import type { Database } from 'sql.js';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getPartyBalances } from '../../db/queries/parties';
import { useI18n } from '../../i18n';
import { formatPartyRole } from '../../i18n/labels';
import { buildPartiesFromPayload } from '../../sync/financeAdapter';
import type { CompanionFinancePayload } from '../../sync/types';
import { useIsWideLayout } from '../../utils/mediaQuery';
import { PartyDetailContent } from './PartyDetailContent';
import { PartyDetailSheet } from './PartyDetailSheet';

export function FinancePartiesSubView({
  db,
  decryptedFinance,
}: {
  db: Database;
  decryptedFinance: CompanionFinancePayload | null;
}) {
  const { t, lang, dir } = useI18n();
  const isWide = useIsWideLayout();
  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'for_us' | 'against_us'>('all');
  const [selectedPartyId, setSelectedPartyId] = useState<number | null>(null);

  const parties = useMemo(
    () =>
      decryptedFinance
        ? buildPartiesFromPayload(decryptedFinance, { search, filter })
        : getPartyBalances(db, { search, filter }),
    [db, decryptedFinance, search, filter],
  );

  return (
    <div className="split-layout">
      <div className="stack-md">
        <div className="sticky-search-card stack-sm">
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <Search size={17} />
            </span>
            <input
              type="search"
              dir="auto"
              className="input search-input-padded"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchPartiesPlaceholder}
            />
          </div>

          <div className="segmented">
            {(
              [
                { id: 'all', label: t.filterAll },
                { id: 'for_us', label: t.filterForUs },
                { id: 'against_us', label: t.filterAgainstUs },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`segmented-btn ${filter === f.id ? 'active' : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="text-muted" style={{ fontSize: '0.8rem' }}>
            <Ltr>{parties.length}</Ltr> {t.resultsCount}
          </div>
        </div>

        {parties.length === 0 ? (
          <div className="card text-muted">{t.noResults}</div>
        ) : (
          <div className="compact-list">
            {parties.map((party) => {
              const isForUs = party.totalEstimatedUsd > 0.0001;
              const isAgainstUs = party.totalEstimatedUsd < -0.0001;

              return (
                <button
                  key={party.partyId}
                  type="button"
                  className={`compact-row ${selectedPartyId === party.partyId ? 'selected' : ''}`}
                  onClick={() => setSelectedPartyId(party.partyId)}
                >
                  <div className="compact-row-main">
                    <div className="compact-row-line1">
                      <strong>{party.partyName}</strong>
                      <span className="badge" style={{ fontSize: '0.75rem' }}>
                        {formatPartyRole(party.partyRole, lang)}
                      </span>
                    </div>
                    <div className="compact-row-line2">
                      <span
                        className={
                          isForUs ? 'qty-in-stock' : isAgainstUs ? 'qty-out' : 'text-muted'
                        }
                        style={{ fontWeight: 700 }}
                      >
                        {t.netLabel}:{' '}
                        <Ltr>
                          {isForUs ? '+' : ''}${formatMoney(party.totalEstimatedUsd)}
                        </Ltr>
                      </span>
                      {party.openInvoiceCount > 0 && (
                        <span>
                          {' '}· {t.openInvoicesCount}: <Ltr>{party.openInvoiceCount}</Ltr>
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronIcon size={18} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="split-detail-pane">
        <div className="card">
          <PartyDetailContent
            db={db}
            partyId={selectedPartyId}
            decryptedFinance={decryptedFinance}
            showCloseButton={false}
          />
        </div>
      </div>

      {!isWide && (
        <PartyDetailSheet
          db={db}
          partyId={selectedPartyId}
          decryptedFinance={decryptedFinance}
          onClose={() => setSelectedPartyId(null)}
        />
      )}
    </div>
  );
}
