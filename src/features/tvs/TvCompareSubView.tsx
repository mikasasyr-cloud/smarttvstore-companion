import type { Database } from 'sql.js';
import { useMemo, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { getTvDetail, searchTvModels } from '../../db/queries/tvs';
import type { ProductModel } from '../../db/types';
import { useI18n } from '../../i18n';

function summarizePartsByKeyword(parts: ProductModel[], keywords: string[]): string {
  const matched = parts.filter((p) => {
    const typeLower = (p.type ?? '').toLowerCase();
    return keywords.some((kw) => typeLower.includes(kw));
  });
  if (matched.length === 0) return '—';
  return matched.map((p) => `${p.productId1} (${p.quantity})`).join(' , ');
}

export function TvCompareSubView({ db }: { db: Database }) {
  const { t } = useI18n();
  const [filterA, setFilterA] = useState('');
  const [filterB, setFilterB] = useState('');

  const optionsA = useMemo(
    () => searchTvModels(db, { search: filterA, limit: 80, offset: 0 }).items,
    [db, filterA],
  );
  const optionsB = useMemo(
    () => searchTvModels(db, { search: filterB, limit: 80, offset: 0 }).items,
    [db, filterB],
  );

  const [tvIdA, setTvIdA] = useState<string>('');
  const [tvIdB, setTvIdB] = useState<string>('');

  const detailA = useMemo(() => (tvIdA ? getTvDetail(db, tvIdA) : null), [db, tvIdA]);
  const detailB = useMemo(() => (tvIdB ? getTvDetail(db, tvIdB) : null), [db, tvIdB]);

  const rows: [string, string, string][] =
    detailA && detailB
      ? [
          [t.brandLabel, detailA.tv.tvBrand?.trim() || '—', detailB.tv.tvBrand?.trim() || '—'],
          [t.sizeLabel, detailA.tv.size?.trim() || '—', detailB.tv.size?.trim() || '—'],
          [t.displayTypeLabel, detailA.tv.displayType?.trim() || '—', detailB.tv.displayType?.trim() || '—'],
          [t.chassisLabel, detailA.tv.chassisModel?.trim() || '—', detailB.tv.chassisModel?.trim() || '—'],
          [t.versionLabel, detailA.tv.versionNo?.trim() || '—', detailB.tv.versionNo?.trim() || '—'],
          [t.panelCodeLabel, detailA.tv.panel?.trim() || '—', detailB.tv.panel?.trim() || '—'],
          [t.mainboardLabel, detailA.tv.mainboard?.trim() || '—', detailB.tv.mainboard?.trim() || '—'],
          [t.powerBoardLabel, detailA.tv.power?.trim() || '—', detailB.tv.power?.trim() || '—'],
          [t.tConLabel, detailA.tv.tCon?.trim() || '—', detailB.tv.tCon?.trim() || '—'],
          [
            t.prefixControl,
            summarizePartsByKeyword(detailA.linkedParts, ['control', 'main']),
            summarizePartsByKeyword(detailB.linkedParts, ['control', 'main']),
          ],
          [
            t.prefixPower,
            summarizePartsByKeyword(detailA.linkedParts, ['power']),
            summarizePartsByKeyword(detailB.linkedParts, ['power']),
          ],
          [
            t.prefixTcon,
            summarizePartsByKeyword(detailA.linkedParts, ['t-con', 'tcon']),
            summarizePartsByKeyword(detailB.linkedParts, ['t-con', 'tcon']),
          ],
          [
            t.prefixLed,
            summarizePartsByKeyword(detailA.linkedParts, ['led']),
            summarizePartsByKeyword(detailB.linkedParts, ['led']),
          ],
        ]
      : [];

  return (
    <div className="stack-md">
      <div className="grid-2">
        <div className="card stack-sm">
          <label className="text-muted">{t.selectTvA}</label>
          <input
            type="search"
            dir="auto"
            className="input"
            value={filterA}
            onChange={(e) => setFilterA(e.target.value)}
            placeholder={t.searchTvPlaceholder}
          />
          <select className="select" value={tvIdA} onChange={(e) => setTvIdA(e.target.value)}>
            <option value="">{t.selectTvA}</option>
            {optionsA.map((tv) => (
              <option key={tv.tvId} value={tv.tvId}>
                {[tv.tvId, tv.tvBrand, tv.primaryModel || t.unnamedTvBadge].filter(Boolean).join(' · ')}
              </option>
            ))}
          </select>
        </div>

        <div className="card stack-sm">
          <label className="text-muted">{t.selectTvB}</label>
          <input
            type="search"
            dir="auto"
            className="input"
            value={filterB}
            onChange={(e) => setFilterB(e.target.value)}
            placeholder={t.searchTvPlaceholder}
          />
          <select className="select" value={tvIdB} onChange={(e) => setTvIdB(e.target.value)}>
            <option value="">{t.selectTvB}</option>
            {optionsB.map((tv) => (
              <option key={tv.tvId} value={tv.tvId}>
                {[tv.tvId, tv.tvBrand, tv.primaryModel || t.unnamedTvBadge].filter(Boolean).join(' · ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {detailA && detailB && (
        <div className="card table-wrap">
          <table className="compare-table">
            <thead>
              <tr>
                <th>{t.compareField}</th>
                <th>
                  <Ltr>{detailA.tv.primaryModel || detailA.tv.tvId}</Ltr>
                </th>
                <th>
                  <Ltr>{detailB.tv.primaryModel || detailB.tv.tvId}</Ltr>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, a, b]) => {
                const same = a !== '—' && a.trim().toLowerCase() === b.trim().toLowerCase();
                return (
                  <tr key={label} style={same ? { background: 'var(--success-bg)' } : undefined}>
                    <th>{label}</th>
                    <td className="mono-code"><Ltr>{a}</Ltr></td>
                    <td className="mono-code"><Ltr>{b}</Ltr></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
