import type { Database } from 'sql.js';
import { useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { formatMoney } from '../../db/decimal';
import { getPartyBalances } from '../../db/queries/parties';
import { useI18n } from '../../i18n';
import { PartyDetailSheet } from './PartyDetailSheet';

export function FinancePartiesSubView({ db }: { db: Database }) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'for_us' | 'against_us'>('all');
  const [selectedPartyId, setSelectedPartyId] = useState<number | null>(null);

  const parties = useMemo(
    () => getPartyBalances(db, { search, filter }),
    [db, search, filter],
  );

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <input
          type="search"
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchPartiesPlaceholder}
        />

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

        <div className="text-muted">
          {t.resultsCount}: <Ltr>{parties.length}</Ltr>
        </div>
      </div>

      {parties.length === 0 ? (
        <div className="card text-muted">{t.noResults}</div>
      ) : (
        <div className="grid-2">
          {parties.map((party) => {
            const isForUs = party.totalEstimatedUsd > 0.0001;
            const isAgainstUs = party.totalEstimatedUsd < -0.0001;

            return (
              <div
                key={party.partyId}
                className="card card-interactive stack-sm"
                onClick={() => setSelectedPartyId(party.partyId)}
              >
                <div className="row-between">
                  <strong>{party.partyName}</strong>
                  <span className="badge">{party.partyRole}</span>
                </div>

                {party.balances.length === 0 ? (
                  <span className="badge">{t.settledLabel}</span>
                ) : (
                  <div className="stack-sm">
                    {party.balances.map((b) => (
                      <div key={b.currencyCode} className="row-between" style={{ fontSize: '0.88rem' }}>
                        <span className="text-muted"><Ltr>{b.currencyCode}</Ltr></span>
                        <div className="row-wrap">
                          <span className="badge badge-success">
                            {t.forUsLabel}: <Ltr>{formatMoney(b.totalForUs)}</Ltr>
                          </span>
                          <span className="badge badge-danger">
                            {t.againstUsLabel}: <Ltr>{formatMoney(b.totalAgainstUs)}</Ltr>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="row-between">
                  <span
                    className={`badge ${
                      isForUs ? 'badge-success' : isAgainstUs ? 'badge-danger' : ''
                    }`}
                  >
                    {t.netLabel}:{' '}
                    <Ltr>
                      {isForUs ? '+' : ''}${formatMoney(party.totalEstimatedUsd)}
                    </Ltr>
                  </span>
                  {party.openInvoiceCount > 0 && (
                    <span className="badge badge-warning">
                      {t.openInvoicesCount}: <Ltr>{party.openInvoiceCount}</Ltr>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PartyDetailSheet
        db={db}
        partyId={selectedPartyId}
        onClose={() => setSelectedPartyId(null)}
      />
    </div>
  );
}
