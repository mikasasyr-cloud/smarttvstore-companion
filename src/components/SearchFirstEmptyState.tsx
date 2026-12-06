import { Search } from 'lucide-react';
import { useI18n } from '../i18n';
import { Ltr } from './Ltr';

interface SearchFirstEmptyStateProps {
  prompt: string;
  availableCount: number;
  unitLabel: string;
  onShowAll?: () => void;
}

export function SearchFirstEmptyState({
  prompt,
  availableCount,
  unitLabel,
  onShowAll,
}: SearchFirstEmptyStateProps) {
  const { t } = useI18n();

  return (
    <div
      className="card stack-md"
      style={{
        alignItems: 'center',
        textAlign: 'center',
        padding: '2.25rem 1.25rem',
      }}
    >
      <div
        style={{
          width: '3.25rem',
          height: '3.25rem',
          borderRadius: '999px',
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Search size={24} />
      </div>

      <p style={{ margin: 0, fontWeight: 600, maxWidth: '22rem' }}>{prompt}</p>

      <div className="text-muted">
        {t.availableToSearchPrefix}: <Ltr>{availableCount.toLocaleString()}</Ltr> {unitLabel}
      </div>

      {onShowAll && (
        <button
          type="button"
          className="btn btn-sm"
          style={{ borderStyle: 'dashed', color: 'var(--accent)' }}
          onClick={onShowAll}
        >
          {t.showAllBtn}
        </button>
      )}
    </div>
  );
}
