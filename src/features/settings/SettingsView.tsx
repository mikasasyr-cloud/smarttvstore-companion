import type { Database } from 'sql.js';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  MapPin,
  Phone,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Ltr } from '../../components/Ltr';
import type { AuthSession, DbMetadata, StoreSettingsProfile } from '../../db/types';
import { useI18n } from '../../i18n';
import { hasActiveServerToken } from '../../security/sessionStore';
import type { AutoSyncIntervalSec } from '../../sync/syncConfig';
import { getDbFileInputAccept } from '../../utils/filePicker';
import { ConfirmDeleteDbModal } from './ConfirmDeleteDbModal';
import { InstallAppCard } from './InstallAppCard';
import { SecuritySettingsCard } from './SecuritySettingsCard';
import { ServerSyncCard } from './ServerSyncCard';

interface SettingsViewProps {
  db: Database;
  metadata: DbMetadata;
  profile: StoreSettingsProfile;
  session: AuthSession;
  syncing: boolean;
  lastSyncIso: string;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: AutoSyncIntervalSec;
  onChangeAutoSync: (enabled: boolean, intervalSec: AutoSyncIntervalSec) => void;
  onSyncNow: () => void;
  onRequestUnlock: () => void;
  onLockNow: () => void;
  onSignOut: () => void;
  onSelectDbFile: (file: File) => void;
  onClearDb: () => void;
}

export function SettingsView({
  db,
  metadata,
  profile,
  session,
  syncing,
  lastSyncIso,
  autoSyncEnabled,
  autoSyncIntervalSec,
  onChangeAutoSync,
  onSyncNow,
  onRequestUnlock,
  onLockNow,
  onSignOut,
  onSelectDbFile,
  onClearDb,
}: SettingsViewProps) {
  const { t, lang, setLang } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const sizeMb = (metadata.fileSizeBytes / (1024 * 1024)).toFixed(2);
  const isAdmin = session.role === 'Admin';

  return (
    <div className="stack-md">
      <ServerSyncCard
        hasActiveToken={hasActiveServerToken(session)}
        syncing={syncing}
        lastSyncIso={lastSyncIso}
        autoSyncEnabled={autoSyncEnabled}
        autoSyncIntervalSec={autoSyncIntervalSec}
        onChangeAutoSync={onChangeAutoSync}
        onSyncNow={onSyncNow}
        onRequireServerLogin={onSignOut}
      />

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
          className="btn"
          style={{ marginTop: '0.25rem' }}
          onClick={() => fileRef.current?.click()}
        >
          <RefreshCw size={16} />
          <span>{t.updateDbBtn}</span>
        </button>
      </div>

      <div className="card stack-sm">
        <h2 className="text-primary-title">{t.storeProfileTitle}</h2>
        <div>
          <strong>{lang === 'ar' ? profile.storeNameAr : profile.storeNameEn}</strong>
          {profile.storeTagline && <div className="text-muted">{profile.storeTagline}</div>}
        </div>
        {profile.phones.map((p, i) => (
          <div key={i} className="text-muted row-wrap" style={{ gap: '0.35rem' }}>
            <Phone size={14} />
            <Ltr>{p.value}</Ltr> {p.label ? `(${p.label})` : ''}
          </div>
        ))}
        {profile.addresses.map((a, i) => (
          <div key={i} className="text-muted row-wrap" style={{ gap: '0.35rem' }}>
            <MapPin size={14} />
            <span>{a.value} {a.label ? `(${a.label})` : ''}</span>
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

      <SecuritySettingsCard
        session={session}
        onRequestUnlock={onRequestUnlock}
        onLockNow={onLockNow}
        onSignOut={onSignOut}
      />

      <InstallAppCard />

      {isAdmin && (
        <div className="card stack-sm">
          <button
            type="button"
            className="btn row-between"
            style={{ width: '100%', justifyContent: 'space-between' }}
            aria-expanded={advancedOpen}
            onClick={() => setAdvancedOpen((v) => !v)}
          >
            <span style={{ fontWeight: 700 }}>{t.advancedSettingsTitle}</span>
            {advancedOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          </button>

          {advancedOpen && (
            <div className="card danger-zone stack-sm">
              <div className="row-wrap" style={{ gap: '0.45rem', color: 'var(--danger-text)' }}>
                <AlertTriangle size={18} />
                <h2 className="text-primary-title">{t.dangerZoneTitle}</h2>
              </div>
              <p className="text-muted" style={{ margin: 0, color: 'var(--danger-text)' }}>
                {t.dangerZoneDesc}
              </p>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setDeleteModalOpen(true)}
              >
                <Trash2 size={16} />
                <span>{t.removeDbBtn}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {isAdmin && (
        <ConfirmDeleteDbModal
          open={deleteModalOpen}
          db={db}
          adminUserName={session.userName}
          onClose={() => setDeleteModalOpen(false)}
          onConfirmDelete={onClearDb}
        />
      )}
    </div>
  );
}
