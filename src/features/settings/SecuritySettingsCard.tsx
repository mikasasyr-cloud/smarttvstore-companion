import { KeyRound, Lock, LogOut, Unlock } from 'lucide-react';
import { useState } from 'react';
import type { AuthSession } from '../../db/types';
import { useI18n } from '../../i18n';
import { formatUserRole } from '../../i18n/labels';
import {
  getAutoLockOnBackground,
  hasCustomPin,
  isValidPinFormat,
  resetCustomOwnerPin,
  setAutoLockOnBackground,
  setCustomOwnerPin,
} from '../../security/pinStore';
import { getReauthOnReopen, setReauthOnReopen } from '../../security/sessionStore';

interface SecuritySettingsCardProps {
  session: AuthSession;
  onRequestUnlock: () => void;
  onLockNow: () => void;
  onSignOut: () => void;
}

export function SecuritySettingsCard({
  session,
  onRequestUnlock,
  onLockNow,
  onSignOut,
}: SecuritySettingsCardProps) {
  const { t } = useI18n();
  const [autoLock, setAutoLock] = useState(getAutoLockOnBackground);
  const [reauthReopen, setReauthReopen] = useState(getReauthOnReopen);
  const [customPinActive, setCustomPinActive] = useState(hasCustomPin);
  const [showPinForm, setShowPinForm] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const isAdmin = session.role === 'Admin';

  async function handleSaveCustomPin(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidPinFormat(newPin)) {
      setPinMsg({ text: t.pinFormatError, ok: false });
      return;
    }
    if (newPin !== confirmPin) {
      setPinMsg({ text: t.pinMismatchError, ok: false });
      return;
    }
    await setCustomOwnerPin(newPin);
    setCustomPinActive(true);
    setNewPin('');
    setConfirmPin('');
    setShowPinForm(false);
    setPinMsg({ text: t.pinChangedSuccess, ok: true });
  }

  return (
    <div className="card stack-sm">
      <h2 className="text-primary-title">{t.securitySettingsTitle}</h2>

      <div className="row-between">
        <div>
          <strong>{session.userName}</strong>
          <div className="text-muted">{formatUserRole(session.role, t)}</div>
        </div>
        <button type="button" className="btn btn-sm" onClick={onSignOut}>
          <LogOut size={15} />
          <span>{t.switchAccountBtn}</span>
        </button>
      </div>

      {isAdmin && (
        <div className="row-between">
          <span>{session.isPrivacyLocked ? t.customerView : t.ownerView}</span>
          {session.isPrivacyLocked ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={onRequestUnlock}>
              <Unlock size={15} />
              <span>{t.unlockOwner}</span>
            </button>
          ) : (
            <button type="button" className="btn btn-danger btn-sm" onClick={onLockNow}>
              <Lock size={15} />
              <span>{t.lockNow}</span>
            </button>
          )}
        </div>
      )}

      <label className="row-between" style={{ cursor: 'pointer', gap: '0.75rem' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600 }}>{t.reauthReopenLabel}</div>
          <div className="text-muted">{t.reauthReopenDesc}</div>
        </div>
        <input
          type="checkbox"
          checked={reauthReopen}
          style={{ width: '1.35rem', height: '1.35rem', flexShrink: 0 }}
          onChange={(e) => {
            setReauthReopen(e.target.checked);
            setReauthOnReopen(e.target.checked);
          }}
        />
      </label>

      {isAdmin && (
        <>
          <label className="row-between" style={{ cursor: 'pointer', gap: '0.75rem' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{t.autoLockLabel}</div>
              <div className="text-muted">{t.autoLockDesc}</div>
            </div>
            <input
              type="checkbox"
              checked={autoLock}
              style={{ width: '1.35rem', height: '1.35rem', flexShrink: 0 }}
              onChange={(e) => {
                setAutoLock(e.target.checked);
                setAutoLockOnBackground(e.target.checked);
              }}
            />
          </label>

          {!session.isPrivacyLocked && (
            <div className="stack-sm" style={{ marginTop: '0.25rem' }}>
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setShowPinForm((v) => !v);
                    setPinMsg(null);
                  }}
                >
                  <KeyRound size={15} />
                  <span>{t.changePinBtn}</span>
                </button>
                {customPinActive && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      resetCustomOwnerPin();
                      setCustomPinActive(false);
                      setPinMsg({ text: t.pinResetSuccess, ok: true });
                    }}
                  >
                    {t.resetPinBtn}
                  </button>
                )}
              </div>

              {showPinForm && (
                <form className="stack-sm" onSubmit={(e) => void handleSaveCustomPin(e)}>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    className="input"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.newPinPlaceholder}
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    className="input"
                    value={confirmPin}
                    onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
                    placeholder={t.confirmPinPlaceholder}
                  />
                  <button type="submit" className="btn btn-primary">
                    {t.savePinBtn}
                  </button>
                </form>
              )}

              {pinMsg && (
                <div className={`badge ${pinMsg.ok ? 'badge-success' : 'badge-danger'}`}>
                  {pinMsg.text}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
