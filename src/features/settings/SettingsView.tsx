import { useRef, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import type { DbMetadata, StoreSettingsProfile } from '../../db/types';
import { useI18n } from '../../i18n';
import {
  getAutoLockOnBackground,
  hasCustomPin,
  isValidPinFormat,
  resetCustomOwnerPin,
  setAutoLockOnBackground,
  setCustomOwnerPin,
} from '../../security/pinStore';

import { InstallAppCard } from './InstallAppCard';

interface SettingsViewProps {
  metadata: DbMetadata;
  profile: StoreSettingsProfile;
  isUnlocked: boolean;
  onRequestUnlock: () => void;
  onLockNow: () => void;
  onSelectDbFile: (file: File) => void;
  onClearDb: () => void;
}

export function SettingsView({
  metadata,
  profile,
  isUnlocked,
  onRequestUnlock,
  onLockNow,
  onSelectDbFile,
  onClearDb,
}: SettingsViewProps) {
  const { t, lang, setLang } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [autoLock, setAutoLock] = useState(getAutoLockOnBackground);
  const [customPinActive, setCustomPinActive] = useState(hasCustomPin);
  const [showPinForm, setShowPinForm] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMsg, setPinMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const sizeMb = (metadata.fileSizeBytes / (1024 * 1024)).toFixed(2);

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
    <div className="stack-md">
      <div className="card stack-sm">
        <h2 className="text-primary-title">{t.dbSummaryTitle}</h2>
        <div className="row-between">
          <span className="text-muted">{t.fileNameLabel}</span>
          <strong className="mono-code"><Ltr>{metadata.fileName}</Ltr></strong>
        </div>
        <div className="row-between">
          <span className="text-muted">{t.fileSizeLabel}</span>
          <strong><Ltr>{sizeMb} MB</Ltr></strong>
        </div>
        <div className="row-between">
          <span className="text-muted">{t.importedAtLabel}</span>
          <strong><Ltr>{metadata.importedAtIso.replace('T', ' ').slice(0, 19)}</Ltr></strong>
        </div>
        <div className="row-wrap">
          <span className="badge badge-accent">
            {t.partsCountLabel}: <Ltr>{metadata.partsCount}</Ltr>
          </span>
          <span className="badge badge-accent">
            {t.tvsCountLabel}: <Ltr>{metadata.tvsCount}</Ltr>
          </span>
          <span className="badge badge-accent">
            {t.panelsCountLabel}: <Ltr>{metadata.panelsCount}</Ltr>
          </span>
        </div>

        <input
          ref={fileRef}
          type="file"
          style={{ display: 'none' }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) onSelectDbFile(file);
          }}
        />

        <div className="row-wrap" style={{ marginTop: 6 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileRef.current?.click()}
          >
            ↻ {t.updateDbBtn}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              if (window.confirm(t.removeDbConfirm)) {
                onClearDb();
              }
            }}
          >
            🗑️ {t.removeDbBtn}
          </button>
        </div>
      </div>

      <div className="card stack-sm">
        <h2 className="text-primary-title">{t.storeProfileTitle}</h2>
        <div>
          <strong>{lang === 'ar' ? profile.storeNameAr : profile.storeNameEn}</strong>
          {profile.storeTagline && <div className="text-muted">{profile.storeTagline}</div>}
        </div>
        {profile.phones.map((p, i) => (
          <div key={i} className="text-muted">
            📞 <Ltr>{p.value}</Ltr> {p.label ? `(${p.label})` : ''}
          </div>
        ))}
        {profile.addresses.map((a, i) => (
          <div key={i} className="text-muted">
            📍 {a.value} {a.label ? `(${a.label})` : ''}
          </div>
        ))}
        {profile.warrantyNote && <div className="text-muted">{profile.warrantyNote}</div>}
      </div>

      <div className="card stack-sm">
        <h2 className="text-primary-title">{t.languageTitle}</h2>
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${lang === 'ar' ? 'active' : ''}`}
            onClick={() => setLang('ar')}
          >
            العربية (RTL)
          </button>
          <button
            type="button"
            className={`segmented-btn ${lang === 'en' ? 'active' : ''}`}
            onClick={() => setLang('en')}
          >
            English (LTR)
          </button>
        </div>
      </div>

      <div className="card stack-sm">
        <h2 className="text-primary-title">{t.securitySettingsTitle}</h2>
        <div className="row-between">
          <span>{isUnlocked ? `🔓 ${t.ownerView}` : `🔒 ${t.customerView}`}</span>
          {isUnlocked ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={onLockNow}>
              🔒 {t.lockNow}
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onRequestUnlock}>
              🔓 {t.unlockOwner}
            </button>
          )}
        </div>

        <label className="row-between" style={{ cursor: 'pointer', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 600 }}>{t.autoLockLabel}</div>
            <div className="text-muted">{t.autoLockDesc}</div>
          </div>
          <input
            type="checkbox"
            checked={autoLock}
            style={{ width: 22, height: 22 }}
            onChange={(e) => {
              setAutoLock(e.target.checked);
              setAutoLockOnBackground(e.target.checked);
            }}
          />
        </label>

        {isUnlocked && (
          <div className="stack-sm" style={{ marginTop: 6 }}>
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setShowPinForm((v) => !v);
                  setPinMsg(null);
                }}
              >
                🔑 {t.changePinBtn}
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
      </div>

      <InstallAppCard />
    </div>
  );
}
