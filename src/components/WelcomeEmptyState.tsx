import { FileUp, Globe } from 'lucide-react';
import { useRef } from 'react';
import { useI18n } from '../i18n';
import { getDbFileInputAccept } from '../utils/filePicker';

interface WelcomeEmptyStateProps {
  loading: boolean;
  errorMessage: string | null;
  onSelectFile: (file: File) => void;
}

export function WelcomeEmptyState({
  loading,
  errorMessage,
  onSelectFile,
}: WelcomeEmptyStateProps) {
  const { t, lang, setLang } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.25rem 1rem',
        paddingTop: 'calc(1.25rem + var(--safe-top))',
        paddingBottom: 'calc(1.25rem + var(--safe-bottom))',
      }}
    >
      <div className="card stack-lg" style={{ maxWidth: '28rem', width: '100%', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          >
            <Globe size={16} />
            <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
          </button>
        </div>

        <img
          src="./icons/icon-192.png"
          alt="SmartTVStore"
          style={{ width: '5.5rem', height: '5.5rem', borderRadius: '1.25rem', margin: '0 auto' }}
        />

        <div className="stack-sm">
          <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>{t.appTitle}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.95rem' }}>
            {t.offlineSubtitle}
          </p>
        </div>

        {errorMessage && (
          <div className="badge badge-danger" style={{ whiteSpace: 'normal', padding: '0.625rem 0.75rem' }}>
            {errorMessage}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept={getDbFileInputAccept()}
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onSelectFile(file);
          }}
        />

        <button
          type="button"
          className="btn btn-primary"
          disabled={loading}
          style={{ width: '100%', minHeight: '3.125rem', fontSize: '1rem' }}
          onClick={() => fileInputRef.current?.click()}
        >
          <FileUp size={18} />
          <span>{loading ? t.loadingDb : t.importDbBtn}</span>
        </button>
      </div>
    </div>
  );
}
