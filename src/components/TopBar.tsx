import { useRef } from 'react';
import type { DbMetadata } from '../db/types';
import { useI18n } from '../i18n';
import { Ltr } from './Ltr';

interface TopBarProps {
  storeName: string;
  metadata: DbMetadata;
  isUnlocked: boolean;
  onRequestUnlock: () => void;
  onLockNow: () => void;
  onSelectDbFile: (file: File) => void;
}

export function TopBar({
  storeName,
  metadata,
  isUnlocked,
  onRequestUnlock,
  onLockNow,
  onSelectDbFile,
}: TopBarProps) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const importedLabel = metadata.importedAtIso.replace('T', ' ').slice(0, 16);

  return (
    <header className="top-bar">
      <div className="top-bar-brand">
        <img src="./icons/icon-192.png" alt="Logo" className="top-bar-logo" />
        <div className="top-bar-title-wrap">
          <h1 className="top-bar-title">{storeName}</h1>
          <div className="top-bar-meta">
            <Ltr>{importedLabel}</Ltr> ·{' '}
            <span className={isUnlocked ? 'badge badge-success' : 'badge'}>
              {isUnlocked ? `🔓 ${t.ownerView}` : `🔒 ${t.customerView}`}
            </span>
          </div>
        </div>
      </div>

      <div className="top-bar-actions">
        {isUnlocked ? (
          <button type="button" className="btn btn-sm btn-danger" onClick={onLockNow}>
            🔒 {t.lockNow}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-sm"
            aria-label={t.unlockOwner}
            onClick={onRequestUnlock}
          >
            🔒
          </button>
        )}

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
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => fileRef.current?.click()}
        >
          ↻ {t.updateDbBtn}
        </button>
      </div>
    </header>
  );
}
