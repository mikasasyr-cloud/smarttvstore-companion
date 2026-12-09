import { ExternalLink, Globe, LogOut, Wrench } from 'lucide-react';
import { Ltr } from './Ltr';
import type { AuthSession } from '../db/types';
import { useI18n } from '../i18n';
import { formatUserRole } from '../i18n/labels';
import { normalizeServerUrl } from '../sync/syncConfig';

interface RepairTechnicianNoticeScreenProps {
  session: AuthSession;
  storeName: string;
  serverUrl: string;
  onSignOut: () => void;
}

export function RepairTechnicianNoticeScreen({
  session,
  storeName,
  serverUrl,
  onSignOut,
}: RepairTechnicianNoticeScreenProps) {
  const { t, lang, setLang } = useI18n();
  const cleanServerUrl = normalizeServerUrl(serverUrl);
  const repairsPortalUrl = cleanServerUrl ? `${cleanServerUrl}/repairs` : '';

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
      <div className="card stack-lg" style={{ maxWidth: '28rem', width: '100%' }}>
        <div className="row-between">
          <div className="row-wrap" style={{ gap: '0.65rem' }}>
            <img
              src="./icons/icon-192.png"
              alt="SmartTVStore"
              style={{ width: '2.75rem', height: '2.75rem', borderRadius: '0.625rem' }}
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{storeName}</div>
              <div className="text-muted">
                <Ltr>{session.userName}</Ltr> · {formatUserRole(session.role, t)}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
          >
            <Globe size={16} />
            <span>{lang === 'ar' ? 'EN' : 'AR'}</span>
          </button>
        </div>

        <div
          className="card stack-sm"
          style={{
            background: 'var(--warning-bg)',
            borderColor: 'var(--warning-border)',
            padding: '1rem',
          }}
        >
          <div className="row-wrap" style={{ gap: '0.5rem', color: 'var(--warning-text)' }}>
            <Wrench size={20} />
            <h1 className="text-primary-title" style={{ color: 'var(--warning-text)' }}>
              {t.repairTechRestrictedTitle}
            </h1>
          </div>
          <p style={{ margin: 0, color: 'var(--text-primary)', lineHeight: 1.6 }}>
            {t.repairTechRestrictedDesc}
          </p>
        </div>

        <div className="stack-sm">
          {repairsPortalUrl && (
            <a
              href={repairsPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
            >
              <ExternalLink size={17} />
              <span>{t.openWebPortalRepairsBtn}</span>
            </a>
          )}

          <button type="button" className="btn btn-danger" onClick={onSignOut}>
            <LogOut size={17} />
            <span>{t.switchAccountBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
