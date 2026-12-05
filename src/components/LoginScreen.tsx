import type { Database } from 'sql.js';
import { Eye, EyeOff, FileUp, Globe, LogIn, ShieldAlert, User } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { listAppUsers } from '../db/queries/users';
import type { AppUserRecord } from '../db/types';
import { useI18n } from '../i18n';
import { formatUserRole } from '../i18n/labels';
import { authenticateAppUser } from '../security/passwordVerifier';
import { resetPinLockout } from '../security/pinStore';
import { getDbFileInputAccept } from '../utils/filePicker';

interface LoginScreenProps {
  db: Database;
  storeName: string;
  onLoginSuccess: (user: AppUserRecord) => void;
  onSelectDbFile: (file: File) => void;
}

export function LoginScreen({
  db,
  storeName,
  onLoginSuccess,
  onSelectDbFile,
}: LoginScreenProps) {
  const { t, lang, setLang } = useI18n();
  const users = useMemo(() => listAppUsers(db), [db]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [userName, setUserName] = useState(() => users[0]?.userName ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !userName.trim() || !password) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await authenticateAppUser(db, userName, password);
      if (!res.ok) {
        setErrorMsg(
          res.reason === 'ACCOUNT_DISABLED' ? t.loginDisabledError : t.loginInvalidError,
        );
        return;
      }
      if (res.user.userRole === 'Admin') {
        resetPinLockout();
      }
      onLoginSuccess(res.user);
    } finally {
      setSubmitting(false);
    }
  }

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
      <div className="card stack-lg" style={{ maxWidth: '27rem', width: '100%' }}>
        <div className="row-between">
          <div className="row-wrap" style={{ gap: '0.65rem' }}>
            <img
              src="./icons/icon-192.png"
              alt="SmartTVStore"
              style={{ width: '2.75rem', height: '2.75rem', borderRadius: '0.625rem' }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: '1rem' }}>{storeName}</div>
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

        <p className="text-muted" style={{ margin: 0 }}>
          {t.loginSubtitle}
        </p>

        {users.length === 0 && (
          <div className="badge badge-warning" style={{ padding: '0.75rem', whiteSpace: 'normal' }}>
            <ShieldAlert size={16} />
            <span>{t.noUsersWarning}</span>
          </div>
        )}

        {errorMsg && (
          <div className="badge badge-danger" style={{ padding: '0.75rem', whiteSpace: 'normal' }}>
            <ShieldAlert size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        <form className="stack-md" onSubmit={(e) => void handleSubmit(e)}>
          <div className="stack-sm">
            <label className="text-muted" htmlFor="login-account-select">
              {t.selectAccountLabel}
            </label>
            {users.length > 0 ? (
              <select
                id="login-account-select"
                className="select"
                value={userName}
                onChange={(e) => {
                  setUserName(e.target.value);
                  setErrorMsg(null);
                }}
              >
                {users.map((u) => (
                  <option key={u.userName} value={u.userName}>
                    {u.userName} ({formatUserRole(u.userRole, t)})
                  </option>
                ))}
              </select>
            ) : (
              <div className="search-input-wrap">
                <span className="search-input-icon">
                  <User size={16} />
                </span>
                <input
                  id="login-account-select"
                  type="text"
                  className="input search-input-padded"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder={t.usernamePlaceholder}
                  autoComplete="username"
                />
              </div>
            )}
          </div>

          <div className="stack-sm">
            <label className="text-muted" htmlFor="login-password-input">
              {t.passwordPlaceholder}
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password-input"
                type={showPassword ? 'text' : 'password'}
                className="input"
                style={{ paddingInlineEnd: '2.75rem' }}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder={t.passwordPlaceholder}
                autoComplete="current-password"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide' : 'Show'}
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  insetInlineEnd: '0.35rem',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  padding: '0.4rem',
                  color: 'var(--text-secondary)',
                  display: 'inline-flex',
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting || !userName.trim() || !password}
          >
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
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp size={16} />
          <span>{t.updateDbBtn}</span>
        </button>
      </div>
    </div>
  );
}
