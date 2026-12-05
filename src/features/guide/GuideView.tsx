import type { Database } from 'sql.js';
import { useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import {
  getMasterPrefixes,
  getShopGuideRules,
  getTvModelPrefixes,
} from '../../db/queries/settings';
import type { ShopGuideCategoryKey } from '../../db/types';
import { useI18n } from '../../i18n';

type GuideTab = 'rules' | 'prefixes';
type PrefixFilter =
  | 'all'
  | 'tv'
  | 'control'
  | 'power'
  | 'tcon'
  | 'led'
  | 'plasma'
  | 'inverter';

const CATEGORY_ORDER: ShopGuideCategoryKey[] = [
  'TvInspection',
  'CodingAndIds',
  'EntryAndPanels',
  'LinkingAndOrders',
];

function matchesPrefixCategory(typeName: string, filter: PrefixFilter): boolean {
  const norm = typeName.toLowerCase();
  if (filter === 'control') return norm.includes('control') || norm.includes('main');
  if (filter === 'power') return norm.includes('power');
  if (filter === 'tcon') return norm.includes('t-con') || norm.includes('tcon');
  if (filter === 'led') return norm.includes('led');
  if (filter === 'plasma') return norm.includes('plasma');
  if (filter === 'inverter') return norm.includes('inverter');
  return true;
}

export function GuideView({ db }: { db: Database }) {
  const { t, lang } = useI18n();
  const [subTab, setSubTab] = useState<GuideTab>('rules');
  const [search, setSearch] = useState('');
  const [prefixFilter, setPrefixFilter] = useState<PrefixFilter>('all');

  const { rules, hasSettingKey: hasRulesKey } = useMemo(() => getShopGuideRules(db), [db]);
  const { prefixes: tvPrefixes, hasSettingKey: hasTvPrefixKey } = useMemo(
    () => getTvModelPrefixes(db),
    [db],
  );
  const partPrefixes = useMemo(() => getMasterPrefixes(db), [db]);

  const catLabels: Record<ShopGuideCategoryKey, string> = {
    TvInspection: t.catTvInspection,
    CodingAndIds: t.catCodingAndIds,
    EntryAndPanels: t.catEntryAndPanels,
    LinkingAndOrders: t.catLinkingAndOrders,
  };

  const q = search.trim().toLowerCase();

  const filteredRules = useMemo(() => {
    if (!q) return rules;
    return rules.filter((r) => {
      const text = lang === 'ar' ? r.ruleTextAr : r.ruleTextEn;
      return (
        text.toLowerCase().includes(q) ||
        r.relatedPartType.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q)
      );
    });
  }, [rules, q, lang]);

  const filteredPartPrefixes = useMemo(() => {
    if (prefixFilter === 'tv') return [];
    return partPrefixes.filter((p) => {
      if (prefixFilter !== 'all' && !matchesPrefixCategory(p.typeName, prefixFilter)) {
        return false;
      }
      if (!q) return true;
      return (
        p.prefixCode.toLowerCase().includes(q) ||
        p.typeName.toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [partPrefixes, prefixFilter, q]);

  const filteredTvPrefixes = useMemo(() => {
    if (prefixFilter !== 'all' && prefixFilter !== 'tv') return [];
    return tvPrefixes.filter((p) => {
      if (!q) return true;
      return (
        p.prefixCode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.screenType.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [tvPrefixes, prefixFilter, q]);

  const prefixChips: { id: PrefixFilter; label: string }[] = [
    { id: 'all', label: t.prefixAll },
    { id: 'tv', label: t.prefixTvCodes },
    { id: 'control', label: t.prefixControl },
    { id: 'power', label: t.prefixPower },
    { id: 'tcon', label: t.prefixTcon },
    { id: 'led', label: t.prefixLed },
    { id: 'plasma', label: t.prefixPlasma },
    { id: 'inverter', label: t.prefixInverter },
  ];

  return (
    <div className="stack-md">
      <div className="card stack-sm">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${subTab === 'rules' ? 'active' : ''}`}
            onClick={() => setSubTab('rules')}
          >
            {t.tabShopRules}
          </button>
          <button
            type="button"
            className={`segmented-btn ${subTab === 'prefixes' ? 'active' : ''}`}
            onClick={() => setSubTab('prefixes')}
          >
            {t.tabPrefixGuide}
          </button>
        </div>

        <input
          type="search"
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.searchGuidePlaceholder}
        />

        {subTab === 'prefixes' && (
          <div className="chip-scroll">
            {prefixChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className={`chip ${prefixFilter === chip.id ? 'active' : ''}`}
                onClick={() => setPrefixFilter(chip.id)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {subTab === 'rules' && (
        <>
          {!hasRulesKey || rules.length === 0 ? (
            <div className="card badge-warning" style={{ padding: 14 }}>
              {t.missingGuideNotice}
            </div>
          ) : filteredRules.length === 0 ? (
            <div className="card text-muted">{t.noResults}</div>
          ) : (
            CATEGORY_ORDER.map((cat) => {
              const items = filteredRules.filter((r) => r.categoryKey === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="card stack-sm">
                  <h3 className="text-primary-title" style={{ color: 'var(--accent)' }}>
                    {catLabels[cat]}
                  </h3>
                  {items.map((rule) => (
                    <div
                      key={rule.id}
                      style={{
                        padding: '10px 0',
                        borderTop: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div className="row-between" style={{ marginBottom: 4 }}>
                        <span className="badge badge-accent">
                          <Ltr>{rule.relatedPartType}</Ltr>
                        </span>
                        <span className="text-muted mono-code">
                          <Ltr>{rule.id}</Ltr>
                        </span>
                      </div>
                      <div style={{ whiteSpace: 'pre-wrap' }}>
                        {lang === 'ar' ? rule.ruleTextAr : rule.ruleTextEn}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </>
      )}

      {subTab === 'prefixes' && (
        <div className="stack-md">
          {(prefixFilter === 'all' || prefixFilter === 'tv') && !hasTvPrefixKey && (
            <div className="card badge-warning" style={{ padding: 14 }}>
              {t.missingTvPrefixNotice}
            </div>
          )}

          {filteredTvPrefixes.length > 0 && (
            <div className="card stack-sm">
              <h3 className="text-primary-title">{t.prefixTvCodes}</h3>
              <div className="grid-2">
                {filteredTvPrefixes.map((tp) => (
                  <div
                    key={tp.id}
                    className="card"
                    style={{ padding: 10, background: 'var(--bg-surface)' }}
                  >
                    <div className="row-between">
                      <strong className="mono-code" style={{ color: 'var(--accent)' }}>
                        <Ltr>{tp.prefixCode}</Ltr>
                      </strong>
                      <span className="badge">
                        <Ltr>{tp.brand} · {tp.screenType}</Ltr>
                      </span>
                    </div>
                    {tp.description && <div className="text-muted">{tp.description}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredPartPrefixes.length > 0 && (
            <div className="grid-2">
              {filteredPartPrefixes.map((pp) => (
                <div key={pp.prefixCode} className="card stack-sm">
                  <div className="row-between">
                    <strong className="mono-code" style={{ fontSize: '1.05rem', color: 'var(--accent)' }}>
                      <Ltr>{pp.prefixCode}</Ltr>
                    </strong>
                    <div className="row-wrap">
                      <span className="badge"><Ltr>{pp.typeName}</Ltr></span>
                      {pp.isSegmented && (
                        <span className="badge badge-warning">{t.segmentedBadge}</span>
                      )}
                    </div>
                  </div>
                  {pp.description && <div>{pp.description}</div>}
                </div>
              ))}
            </div>
          )}

          {filteredTvPrefixes.length === 0 && filteredPartPrefixes.length === 0 && (
            <div className="card text-muted">{t.noResults}</div>
          )}
        </div>
      )}
    </div>
  );
}
