import type { Database } from 'sql.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { NavShell, type NavTab } from './components/NavShell';
import { PinModal } from './components/PinModal';
import { TopBar } from './components/TopBar';
import { WelcomeEmptyState } from './components/WelcomeEmptyState';
import { getStoreSettingsProfile } from './db/queries/settings';
import {
  extractDbCounts,
  InvalidDatabaseError,
  openDatabaseFromBytes,
} from './db/sqliteEngine';
import {
  clearDbFromIndexedDb,
  loadDbFromIndexedDb,
  saveDbToIndexedDb,
} from './db/storage';
import type { DbMetadata } from './db/types';
import { FinanceView } from './features/finance/FinanceView';
import { GuideView } from './features/guide/GuideView';
import { InventoryView } from './features/inventory/InventoryView';
import { SettingsView } from './features/settings/SettingsView';
import { TvsPanelsView } from './features/tvs/TvsPanelsView';
import { useI18n } from './i18n';
import { getAutoLockOnBackground } from './security/pinStore';

export function App() {
  const { t, lang } = useI18n();
  const [db, setDb] = useState<Database | null>(null);
  const [metadata, setMetadata] = useState<DbMetadata | null>(null);
  const [loadingDb, setLoadingDb] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingTabAfterUnlock, setPendingTabAfterUnlock] = useState<NavTab | null>(null);
  const [jumpTvId, setJumpTvId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2000);
  }, []);

  const handleCopy = useCallback(
    (text: string) => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text);
      }
      showToast(`${t.copySuccess}: ${text}`);
    },
    [showToast, t.copySuccess],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await loadDbFromIndexedDb();
        if (stored && active) {
          const opened = await openDatabaseFromBytes(stored.bytes);
          if (active) {
            setDb(opened);
            setMetadata(stored.metadata);
          } else {
            opened.close();
          }
        }
      } catch {
        // Ignore stale cached DB and fall back to import screen
      } finally {
        if (active) setLoadingDb(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'hidden' && getAutoLockOnBackground()) {
        setIsUnlocked(false);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const handleSelectDbFile = useCallback(
    async (file: File) => {
      setLoadingDb(true);
      setDbError(null);
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const opened = await openDatabaseFromBytes(bytes);
        const counts = extractDbCounts(opened);
        const nextMeta: DbMetadata = {
          fileName: file.name,
          fileSizeBytes: bytes.byteLength,
          importedAtIso: new Date().toISOString(),
          ...counts,
        };
        await saveDbToIndexedDb({ bytes, metadata: nextMeta });
        setDb((prev) => {
          prev?.close();
          return opened;
        });
        setMetadata(nextMeta);
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        const msg =
          err instanceof InvalidDatabaseError
            ? err.message
            : `${t.invalidDbFile} (${detail})`;
        setDbError(msg);
        showToast(msg);
      } finally {
        setLoadingDb(false);
      }
    },
    [showToast, t.invalidDbFile],
  );

  const handleClearDb = useCallback(async () => {
    await clearDbFromIndexedDb();
    setDb((prev) => {
      prev?.close();
      return null;
    });
    setMetadata(null);
    setIsUnlocked(false);
    setActiveTab('inventory');
  }, []);

  const profile = useMemo(
    () => (db ? getStoreSettingsProfile(db) : null),
    [db],
  );

  function handleChangeTab(next: NavTab) {
    if (next === 'finance' && !isUnlocked) {
      setActiveTab('finance');
      setPendingTabAfterUnlock('finance');
      setPinModalOpen(true);
      return;
    }
    setActiveTab(next);
  }

  if (!db || !metadata || !profile) {
    return (
      <WelcomeEmptyState
        loading={loadingDb}
        errorMessage={dbError}
        onSelectFile={(file) => void handleSelectDbFile(file)}
      />
    );
  }

  const displayStoreName =
    lang === 'ar'
      ? profile.storeNameAr || profile.storeName
      : profile.storeNameEn || profile.storeName;

  return (
    <div className="app-shell">
      <TopBar
        storeName={displayStoreName}
        metadata={metadata}
        isUnlocked={isUnlocked}
        onRequestUnlock={() => setPinModalOpen(true)}
        onLockNow={() => setIsUnlocked(false)}
        onSelectDbFile={(file) => void handleSelectDbFile(file)}
      />

      <div className="workspace-layout">
        <NavShell
          activeTab={activeTab}
          onChangeTab={handleChangeTab}
          isUnlocked={isUnlocked}
        />

        <main className="main-content">
          {activeTab === 'inventory' && (
            <InventoryView
              db={db}
              isUnlocked={isUnlocked}
              onCopy={handleCopy}
              onJumpToTv={(tvId) => {
                setJumpTvId(tvId);
                setActiveTab('tvs');
              }}
            />
          )}

          {activeTab === 'tvs' && (
            <TvsPanelsView
              db={db}
              isUnlocked={isUnlocked}
              initialTvId={jumpTvId}
              onClearInitialTv={() => setJumpTvId(null)}
              onCopy={handleCopy}
            />
          )}

          {activeTab === 'finance' && (
            <FinanceView
              db={db}
              isUnlocked={isUnlocked}
              ordersExpiryDays={profile.ordersExpiryDays}
              onRequestUnlock={() => setPinModalOpen(true)}
            />
          )}

          {activeTab === 'guide' && <GuideView db={db} />}

          {activeTab === 'settings' && (
            <SettingsView
              metadata={metadata}
              profile={profile}
              isUnlocked={isUnlocked}
              onRequestUnlock={() => setPinModalOpen(true)}
              onLockNow={() => setIsUnlocked(false)}
              onSelectDbFile={(file) => void handleSelectDbFile(file)}
              onClearDb={() => void handleClearDb()}
            />
          )}
        </main>
      </div>

      <PinModal
        open={pinModalOpen}
        onClose={() => {
          setPinModalOpen(false);
          setPendingTabAfterUnlock(null);
        }}
        onUnlocked={() => {
          setIsUnlocked(true);
          setPinModalOpen(false);
          if (pendingTabAfterUnlock) {
            setActiveTab(pendingTabAfterUnlock);
            setPendingTabAfterUnlock(null);
          }
        }}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
