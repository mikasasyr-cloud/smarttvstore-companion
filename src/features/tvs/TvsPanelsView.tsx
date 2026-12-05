import type { Database } from 'sql.js';
import { useEffect, useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { searchPanelInfos, searchTvModels } from '../../db/queries/tvs';
import { useI18n } from '../../i18n';
import { PartDetailSheet } from '../inventory/PartDetailSheet';
import { PanelDetailSheet } from './PanelDetailSheet';
import { TvCompareSubView } from './TvCompareSubView';
import { TvDetailSheet } from './TvDetailSheet';

type TvSubTab = 'models' | 'compare' | 'panels';
const PAGE_SIZE = 50;

interface TvsPanelsViewProps {
  db: Database;
  isUnlocked: boolean;
  initialTvId: string | null;
  onClearInitialTv: () => void;
  onCopy: (text: string) => void;
}

export function TvsPanelsView({
  db,
  isUnlocked,
  initialTvId,
  onClearInitialTv,
  onCopy,
}: TvsPanelsViewProps) {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<TvSubTab>('models');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const [selectedTvId, setSelectedTvId] = useState<string | null>(initialTvId);
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  useEffect(() => {
    if (initialTvId) {
      setSubTab('models');
      setSelectedTvId(initialTvId);
      onClearInitialTv();
    }
  }, [initialTvId, onClearInitialTv]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setLimit(PAGE_SIZE);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const tvResults = useMemo(
    () =>
      subTab === 'models'
        ? searchTvModels(db, { search: debouncedSearch, limit, offset: 0 })
        : { items: [], totalCount: 0 },
    [db, subTab, debouncedSearch, limit],
  );

  const panelResults = useMemo(
    () =>
      subTab === 'panels'
        ? searchPanelInfos(db, { search: debouncedSearch, limit, offset: 0 })
        : { items: [], totalCount: 0 },
    [db, subTab, debouncedSearch, limit],
  );

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${subTab === 'models' ? 'active' : ''}`}
            onClick={() => {
              setSubTab('models');
              setSearchInput('');
              setLimit(PAGE_SIZE);
            }}
          >
            {t.tabTvModels}
          </button>
          <button
            type="button"
            className={`segmented-btn ${subTab === 'compare' ? 'active' : ''}`}
            onClick={() => setSubTab('compare')}
          >
            {t.tabCompareTvs}
          </button>
          <button
            type="button"
            className={`segmented-btn ${subTab === 'panels' ? 'active' : ''}`}
            onClick={() => {
              setSubTab('panels');
              setSearchInput('');
              setLimit(PAGE_SIZE);
            }}
          >
            {t.tabPanelInfo}
          </button>
        </div>

        {subTab !== 'compare' && (
          <>
            <input
              type="search"
              className="input"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={subTab === 'models' ? t.searchTvPlaceholder : t.searchPanelPlaceholder}
            />
            <div className="text-muted">
              {t.resultsCount}:{' '}
              <Ltr>{subTab === 'models' ? tvResults.totalCount : panelResults.totalCount}</Ltr>
            </div>
          </>
        )}
      </div>

      {subTab === 'compare' && <TvCompareSubView db={db} />}

      {subTab === 'models' && (
        <>
          {tvResults.items.length === 0 ? (
            <div className="card text-muted">{t.noResults}</div>
          ) : (
            <div className="grid-2">
              {tvResults.items.map((tv) => (
                <div
                  key={tv.tvId}
                  className="card card-interactive stack-sm"
                  onClick={() => setSelectedTvId(tv.tvId)}
                >
                  <div className="row-between">
                    <strong style={{ fontSize: '1rem' }}>
                      <Ltr>{[tv.tvBrand, tv.primaryModel].filter(Boolean).join(' ') || tv.tvId}</Ltr>
                    </strong>
                    <span className="badge badge-accent mono-code">
                      <Ltr>{tv.tvId}</Ltr>
                    </span>
                  </div>

                  <div className="row-wrap">
                    {tv.size && <span className="badge"><Ltr>{tv.size}</Ltr></span>}
                    {tv.displayType && <span className="badge"><Ltr>{tv.displayType}</Ltr></span>}
                    {tv.versionNo && <span className="badge">v<Ltr>{tv.versionNo}</Ltr></span>}
                  </div>

                  {tv.panel && (
                    <div className="text-muted mono-code">
                      {t.panelCodeLabel}: <Ltr>{tv.panel}</Ltr>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tvResults.items.length < tvResults.totalCount && (
            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
            >
              {t.loadMore} (<Ltr>{tvResults.items.length} / {tvResults.totalCount}</Ltr>)
            </button>
          )}
        </>
      )}

      {subTab === 'panels' && (
        <>
          {panelResults.items.length === 0 ? (
            <div className="card text-muted">{t.noResults}</div>
          ) : (
            <div className="grid-2">
              {panelResults.items.map((pan) => (
                <div
                  key={pan.panelId1}
                  className="card card-interactive stack-sm"
                  onClick={() => setSelectedPanelId(pan.panelId1)}
                >
                  <div className="row-between">
                    <strong className="mono-code">
                      <Ltr>{pan.panelId1}</Ltr>
                    </strong>
                    {pan.size && <span className="badge badge-accent"><Ltr>{pan.size}</Ltr></span>}
                  </div>

                  <div className="row-wrap">
                    {pan.brand && <span className="badge"><Ltr>{pan.brand}</Ltr></span>}
                    {pan.resolution && <span className="badge"><Ltr>{pan.resolution}</Ltr></span>}
                    {pan.numOfMc !== null && (
                      <span className="badge">MC: <Ltr>{pan.numOfMc}</Ltr></span>
                    )}
                  </div>

                  {(pan.mainCof || pan.secondCof) && (
                    <div className="text-muted mono-code">
                      {pan.mainCof ? `COF1: ${pan.mainCof}` : ''}{' '}
                      {pan.secondCof ? `· COF2: ${pan.secondCof}` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {panelResults.items.length < panelResults.totalCount && (
            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
            >
              {t.loadMore} (<Ltr>{panelResults.items.length} / {panelResults.totalCount}</Ltr>)
            </button>
          )}
        </>
      )}

      <TvDetailSheet
        db={db}
        tvId={selectedTvId}
        isUnlocked={isUnlocked}
        onClose={() => setSelectedTvId(null)}
        onCopy={onCopy}
        onSelectPart={(pid) => {
          setSelectedTvId(null);
          setSelectedPartId(pid);
        }}
        onSelectPanel={(panId) => {
          setSelectedTvId(null);
          setSelectedPanelId(panId);
        }}
      />

      <PanelDetailSheet
        db={db}
        panelId1={selectedPanelId}
        onClose={() => setSelectedPanelId(null)}
        onCopy={onCopy}
        onSelectTv={(tvId) => {
          setSelectedPanelId(null);
          setSelectedTvId(tvId);
        }}
      />

      <PartDetailSheet
        db={db}
        productId1={selectedPartId}
        isUnlocked={isUnlocked}
        onClose={() => setSelectedPartId(null)}
        onCopy={onCopy}
        onSelectTv={(tvId) => {
          setSelectedPartId(null);
          setSelectedTvId(tvId);
        }}
      />
    </div>
  );
}
