import { useRef } from 'react';
import { useI18n } from '../i18n';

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
        padding: '20px 16px',
        paddingTop: 'calc(20px + var(--safe-top))',
        paddingBottom: 'calc(20px + var(--safe-bottom))',
      }}
    >
      <div className="card stack-lg" style={{ maxWidth: 460, width: '100%', textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          >
            {lang === 'ar' ? 'English' : 'العربية'}
          </button>
        </div>

        <img
          src="./icons/icon-192.png"
          alt={t.appTitle}
          style={{ width: 88, height: 88, borderRadius: 20, margin: '0 auto' }}
        />

        <div className="stack-sm">
          <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>{t.appTitle}</h1>
          <p className="text-muted" style={{ margin: 0, fontSize: '0.95rem' }}>
            {t.offlineSubtitle}
          </p>
        </div>

        {errorMessage && (
          <div className="badge badge-danger" style={{ whiteSpace: 'normal', padding: '10px 12px' }}>
            {errorMessage}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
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
          style={{ width: '100%', minHeight: 50, fontSize: '1rem' }}
          onClick={() => fileInputRef.current?.click()}
        >
          {loading ? t.loadingDb : `📂 ${t.importDbBtn}`}
        </button>
      </div>
    </div>
  );
}
