import { Clock, Lock, LogOut, ShieldCheck, Unlock, UserCheck } from 'lucide-react';
import { useState } from 'react';
import type { AuthSession, DbMetadata } from '../db/types';
import { useI18n } from '../i18n';
import { formatRelativeTime, formatUserRole } from '../i18n/labels';

interface TopBarProps {
  screenTitle: string;
  metadata: DbMetadata;
  session: AuthSession;
  lastSyncCheckedAt: string;
  hasDecryptedFinance: boolean;
  onRequestUnlock: () => void;
  onLockNow: () => void;
  onSignOut: () => void;
}

export function TopBar({
  screenTitle,
  metadata,
  session,
  lastSyncCheckedAt,
  hasDecryptedFinance,
  onRequestUnlock,
  onLockNow,
  onSignOut,
}: TopBarProps) {
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  const isAdmin = session.role === 'Admin';
  const effectiveSyncIso = lastSyncCheckedAt || metadata.importedAtIso;
  const relTime = formatRelativeTime(effectiveSyncIso, t);

  return (
    <header className="top-bar">
      <div className="top-bar-title-wrap">
        <h1 className="top-bar-title">{screenTitle}</h1>
        <div className="top-bar-pills">
          <span
            className={`header-status-pill ${
              isAdmin && !session.isPrivacyLocked
                ? 'badge-success'
                : isAdmin
                  ? 'badge-warning'
                  : 'badge-accent'
            }`}
          >
            <ShieldCheck size={12} />
            <span>
              {isAdmin
                ? session.isPrivacyLocked
                  ? t.customerView
                  : t.ownerView
                : formatUserRole(session.role, t)}
            </span>
            {isAdmin && !session.isPrivacyLocked && hasDecryptedFinance && (
              <span className="hide-on-mobile"> · {t.financeVisibleShort}</span>
            )}
          </span>

          <span className="header-status-pill">
            <Clock size={12} />
            <span>
              {lastSyncCheckedAt ? t.syncedBadgePrefix : t.lastUpdatedPrefix} · {relTime}
            </span>
          </span>
        </div>
      </div>

      <div className="top-bar-actions">
        {isAdmin && (
          <button
            type="button"
            className={`btn btn-sm header-privacy-btn ${
              session.isPrivacyLocked ? 'btn-primary' : ''
            }`}
            onClick={() => {
              setMenuOpen(false);
              if (session.isPrivacyLocked) {
                onRequestUnlock();
              } else {
                onLockNow();
              }
            }}
          >
            {session.isPrivacyLocked ? <Unlock size={15} /> : <Lock size={15} />}
            <span>
              {session.isPrivacyLocked ? t.unlockOwner : t.enablePrivacyPill}
            </span>
          </button>
        )}

        <button
          type="button"
          className="btn btn-sm"
          aria-label={t.securitySettingsTitle}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <UserCheck size={16} />
        </button>

        {menuOpen && (
          <div className="header-menu" role="menu">
            <div style={{ padding: '0.35rem 0.5rem' }}>
              <div style={{ fontWeight: 700 }}>{session.userName}</div>
              <div className="text-muted">
                {formatUserRole(session.role, t)}
                {isAdmin && ` · ${session.isPrivacyLocked ? t.customerView : t.ownerView}`}
              </div>
            </div>

            {isAdmin && (
              <button
                type="button"
                className="btn btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setMenuOpen(false);
                  if (session.isPrivacyLocked) {
                    onRequestUnlock();
                  } else {
                    onLockNow();
                  }
                }}
              >
                {session.isPrivacyLocked ? <Unlock size={15} /> : <Lock size={15} />}
                <span>{session.isPrivacyLocked ? t.unlockOwner : t.enablePrivacyPill}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-sm btn-danger"
              style={{ justifyContent: 'flex-start' }}
              onClick={() => {
                setMenuOpen(false);
                onSignOut();
              }}
            >
              <LogOut size={15} />
              <span>{t.switchAccountBtn}</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
