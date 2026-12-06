import { Search } from 'lucide-react';
import { Ltr } from '../../components/Ltr';
import { useI18n } from '../../i18n';

export type TvSubTab = 'models' | 'compat' | 'panels';

interface TvsSearchHeaderProps {
  subTab: TvSubTab;
  searchInput: string;
  showResults: boolean;
  activeCount: number;
  availableCount: number;
  onSelectTab: (tabId: TvSubTab) => void;
  onSearchChange: (val: string) => void;
}

export function TvsSearchHeader({
  subTab,
  searchInput,
  showResults,
  activeCount,
  availableCount,
  onSelectTab,
  onSearchChange,
}: TvsSearchHeaderProps) {
  const { t } = useI18n();

  const placeholderText =
    subTab === 'models'
      ? t.searchTvPlaceholder
      : subTab === 'compat'
        ? t.searchCompatPlaceholder
        : t.searchPanelPlaceholder;

  return (
    <div className="sticky-search-card stack-sm">
      <div className="segmented">
        {(['models', 'compat', 'panels'] as const).map((tabId) => (
          <button
            key={tabId}
            type="button"
            className={`segmented-btn ${subTab === tabId ? 'active' : ''}`}
            onClick={() => onSelectTab(tabId)}
          >
            {tabId === 'models'
              ? t.tabTvModels
              : tabId === 'compat'
                ? t.tabCompatSearch
                : t.tabPanelInfo}
          </button>
        ))}
      </div>

      <div className="search-input-wrap">
        <span className="search-input-icon">
          <Search size={17} />
        </span>
        <input
          type="search"
          dir="auto"
          className="input search-input-padded"
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholderText}
        />
      </div>

      <div className="text-muted" style={{ fontSize: '0.8rem' }}>
        {showResults ? (
          <>
            <Ltr>{activeCount.toLocaleString()}</Ltr> {t.resultsCount}
          </>
        ) : (
          <>
            {t.availableToSearchPrefix}: <Ltr>{availableCount.toLocaleString()}</Ltr>
          </>
        )}
      </div>
    </div>
  );
}
