import { Ltr } from '../../components/Ltr';
import { SearchBarInput } from '../../components/SearchBarInput';
import { useI18n } from '../../i18n';

export type TvSubTab = 'models' | 'panels';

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
    subTab === 'models' ? t.searchTvPlaceholder : t.searchPanelPlaceholder;

  return (
    <div className="sticky-search-card stack-sm">
      <div className="segmented">
        {(['models', 'panels'] as const).map((tabId) => (
          <button
            key={tabId}
            type="button"
            className={`segmented-btn ${subTab === tabId ? 'active' : ''}`}
            onClick={() => onSelectTab(tabId)}
          >
            {tabId === 'models' ? t.tabTvModels : t.tabPanelInfo}
          </button>
        ))}
      </div>

      <SearchBarInput
        value={searchInput}
        onChange={onSearchChange}
        placeholder={placeholderText}
      />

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
