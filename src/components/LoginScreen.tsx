import type { Database } from 'sql.js';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, FileUp, Globe, LogIn, Server, User } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { listAppUsers } from '../db/queries/users';
import type { AuthSession, UserRoleKind } from '../db/types';
import { useI18n } from '../i18n';
import { formatUserRole } from '../i18n/labels';
import { authenticateAppUser } from '../security/passwordVerifier';
import { resetPinLockout } from '../security/pinStore';
import { getSessionRevokedNotice, setSessionRevokedNotice } from '../security/sessionStore';
import { loginWithSyncServer, SyncApiError } from '../sync/syncClient';
import { getSyncServerUrl, isValidServerUrl, setSyncServerUrl } from '../sync/syncConfig';
import { getDbFileInputAccept } from '../utils/filePicker';
import { LoginStatusBanners } from './LoginStatusBanners';

interface LoginScreenProps {
  db: Database | null;
  storeName: string;
  onOnlineLoginSuccess: (session: AuthSession, password: string) => Promise<void>;
  onOfflineLoginSuccess: (userName: string, role: UserRoleKind, password: string) => Promise<void>;
  onSelectDbFile: (file: File) => void;
  onBackToWelcome?: () => void;
}

export function LoginScreen({
  db,
  storeName,
  onOnlineLoginSuccess,
  onOfflineLoginSuccess,
  onSelectDbFile,
  onBackToWelcome,
}: LoginScreenProps) {
  const { t, lang, setLang } = useI18n();
  const users = useMemo(() => (db ? listAppUsers(db) : []), [db]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [serverUrl, setServerUrl] = useState(getSyncServerUrl);
  const [userName, setUserName] = useState(() => users[0]?.userName ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastErrorCode, setLastErrorCode] = useState<string | null>(null);
  const [revokedNotice, setRevokedNotice] = useState(getSessionRevokedNotice);
  const hasValidServerUrl = isValidServerUrl(serverUrl);

  async function runOfflineAuth(): Promise<void> {
    if (!db) {
      setErrorMsg(t.missingDbAndServerError);
      return;
    }
    const offlineRes = await authenticateAppUser(db, userName, password);
    if (!offlineRes.ok) {
      setErrorMsg(
        offlineRes.reason === 'ACCOUNT_DISABLED' ? t.loginDisabledError : t.loginInvalidError,
      );
      return;
    }
    setSessionRevokedNotice(null);
    setRevokedNotice(null);
    if (offlineRes.user.userRole === 'Admin') resetPinLockout();
    await onOfflineLoginSuccess(offlineRes.user.userName, offlineRes.user.userRole, password);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !userName.trim() || !password) return;
    setSubmitting(true);
    setErrorMsg(null);
    setLastErrorCode(null);
    setSessionRevokedNotice(null);
    setRevokedNotice(null);
    const cleanUrl = setSyncServerUrl(serverUrl);
    if (cleanUrl !== serverUrl) setServerUrl(cleanUrl);

    try {
      if (cleanUrl) {
        const serverAttempt = await loginWithSyncServer(cleanUrl, userName.trim(), password);
        if (serverAttempt.kind === 'OK') {
          if (serverAttempt.data.role === 'Admin') resetPinLockout();
          await onOnlineLoginSuccess(
            {
              userName: serverAttempt.data.userName,
              role: serverAttempt.data.role,
              isPrivacyLocked: serverAttempt.data.role !== 'Admin',
              token: serverAttempt.data.token,
              tokenExpiresAtUtc: serverAttempt.data.expiresAtUtc,
            },
            password,
          );
          return;
        }
        if (serverAttempt.kind === 'REJECTED') {
          setLastErrorCode(serverAttempt.error.errorCode);
          setErrorMsg(lang === 'ar' ? serverAttempt.error.messageAr : serverAttempt.error.messageEn);
          return;
        }
        if (!db) {
          setLastErrorCode(serverAttempt.error.errorCode);
          setErrorMsg(lang === 'ar' ? serverAttempt.error.messageAr : serverAttempt.error.messageEn);
          return;
        }
      }

      await runOfflineAuth();
    } catch (err) {
      if (err instanceof SyncApiError) {
        setLastErrorCode(err.errorCode);
        setErrorMsg(lang === 'ar' ? err.messageAr : err.messageEn);
      } else {
        setErrorMsg(err instanceof Error ? err.message : t.loginInvalidError);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleContinueOffline() {
    if (submitting || !db || !userName.trim() || !password) return;
    setSubmitting(true);
    setErrorMsg(null);
    setLastErrorCode(null);
    try {
      await runOfflineAuth();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100dvh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 'calc(1.25rem + var(--safe-top)) 1rem calc(1.25rem + var(--safe-bottom))',
      }}
    >
      <div className="card stack-lg" style={{ maxWidth: '27rem', width: '100%' }}>
        <div className="row-between">
          <div className="row-wrap" style={{ gap: '0.65rem' }}>
            <img
              src="./icons/icon-192.png"
              alt="SmartTVStore"
              style={{ width: '2.75rem', height: '2.75rem', borderRadius: '0.625rem' }}
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: '1rem' }}>{storeName}</div>
              <div className="text-muted">{t.loginTitle}</div>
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

        <p className="text-muted" style={{ margin: 0 }}>{t.loginSubtitle}</p>

        <LoginStatusBanners
          revokedNotice={revokedNotice}
          errorMsg={errorMsg}
          canFallbackOffline={Boolean(db && lastErrorCode === 'COMPANION_SYNC_DISABLED')}
          submitting={submitting}
          onContinueOffline={() => void handleContinueOffline()}
        />

        <form className="stack-md" onSubmit={(e) => void handleSubmit(e)}>
          <div className="stack-sm">
            <label className="text-muted" htmlFor="login-server-url">
              {t.serverUrlOptionalLabel}
            </label>
            <div className="login-icon-field" dir="ltr">
              <span className="login-field-icon" aria-hidden="true">
                <Server size={16} />
              </span>
              <input
                id="login-server-url"
                type="text"
                dir="ltr"
                className="login-field-input mono-code"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder="https://store.tailnet.ts.net"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              {hasValidServerUrl && (
                <span className="login-field-status-ok" aria-hidden="true">
                  <CheckCircle2 size={16} />
                </span>
              )}
            </div>
          </div>

          <div className="stack-sm">
            <label className="text-muted" htmlFor="login-account-select">{t.selectAccountLabel}</label>
            {users.length > 0 ? (
              <select
                id="login-account-select"
                className="select"
                value={userName}
                onChange={(e) => { setUserName(e.target.value); setErrorMsg(null); }}
              >
                {users.map((u) => (
                  <option key={u.userName} value={u.userName}>
                    {u.userName} ({formatUserRole(u.userRole, t)})
                  </option>
                ))}
              </select>
            ) : (
              <div className="login-icon-field" dir="ltr">
                <span className="login-field-icon" aria-hidden="true"><User size={16} /></span>
                <input
                  id="login-account-select"
                  type="text"
                  dir="ltr"
                  className="login-field-input"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  autoComplete="username"
                />
              </div>
            )}
          </div>

          <div className="stack-sm">
            <label className="text-muted" htmlFor="login-password-input">{t.passwordPlaceholder}</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password-input"
                type={showPassword ? 'text' : 'password'}
                className="input"
                style={{ paddingInlineEnd: '2.75rem' }}
                value={password}
                onChange={(e) => { setPassword(e.target.value); setErrorMsg(null); }}
                placeholder={t.passwordPlaceholder}
                autoComplete="current-password"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide' : 'Show'}
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute', insetInlineEnd: '0.35rem', top: '50%', transform: 'translateY(-50%)',
                  border: 'none', background: 'transparent', cursor: 'pointer', padding: '0.4rem',
                  color: 'var(--text-secondary)', display: 'inline-flex',
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting || !userName.trim() || !password}>
            <LogIn size={18} />
            <span>{submitting ? t.signingInBtn : t.signInBtn}</span>
          </button>
        </form>

        <input
          ref={fileRef}
          type="file"
          accept={getDbFileInputAccept()}
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onSelectDbFile(file);
          }}
        />
        <div className="row-between">
          {onBackToWelcome && (
            <button type="button" className="btn btn-sm" onClick={onBackToWelcome}>
              <ArrowLeft size={15} />
              <span>{t.backBtn}</span>
            </button>
          )}
          <button type="button" className="btn btn-sm" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>
            <FileUp size={16} />
            <span>{t.updateDbBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
