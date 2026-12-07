import { Search, X } from 'lucide-react';
import { useI18n } from '../i18n';

interface SearchBarInputProps {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  ariaLabel?: string;
}

export function SearchBarInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: SearchBarInputProps) {
  const { t } = useI18n();

  return (
    <div className="search-bar-box">
      <span className="search-bar-icon" aria-hidden="true">
        <Search size={17} />
      </span>
      <input
        type="text"
        dir="auto"
        className="search-bar-native-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        enterKeyHint="search"
      />
      {value.length > 0 && (
        <button
          type="button"
          className="search-bar-clear-btn"
          aria-label={t.clearSearchLabel}
          onClick={() => onChange('')}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
