import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppModals } from './components/AppModals';
import { AppWorkspace } from './components/AppWorkspace';
import { LoginScreen } from './components/LoginScreen';
import { NavShell, type NavTab } from './components/NavShell';
import { TopBar } from './components/TopBar';
import { WelcomeEmptyState } from './components/WelcomeEmptyState';
import { getStoreSettingsProfile } from './db/queries/settings';
import type { AuthSession } from './db/types';
import { useCompanionDb } from './db/useCompanionDb';
import { useI18n } from './i18n';
import { getAutoLockOnBackground } from './security/pinStore';
import {
  hasActiveServerToken,
  loadAuthSession,
  saveAuthSession,
} from './security/sessionStore';
import { getSyncServerUrl } from './sync/syncConfig';
import { useServerSync } from './sync/useServerSync';

export function App() {
  const { t, lang } = useI18n();
  const [session, setSession] = useState<AuthSession | null>(() => loadAuthSession());
  const [serverConnectFlow, setServerConnectFlow] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingTabAfterUnlock, setPendingTabAfterUnlock] = useState<NavTab | null>(null);
  const [financeModalMode, setFinanceModalMode] = useState<'sync' | 'decrypt' | null>(null);
  const [financeModalErr, setFinanceModalErr] = useState<string | null>(null);
  const [jumpTvId, setJumpTvId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2200);
  }, []);

  const {
    db,
    metadata,
    dbRevision,
    loadingDb,
    dbError,
    importDbBytes,
    selectDbFile,
    applyStockQuantityUpdate,
    clearDb,
  } = useCompanionDb(t.invalidDbFile, showToast);

  const {
    syncing,
    lastSyncCheckedAt,
    decryptedFinance,
    hasCachedEncryptedFinance,
    wipeFinanceFromRam,
    resetSyncCacheState,
    decryptCachedFinance,
    syncWithSession,
  } = useServerSync({
    importDbBytes,
    hasLocalDb: Boolean(db),
    lang,
    onToast: showToast,
    syncSuccessMsg: t.syncSuccessToast,
    alreadyUpToDateMsg: t.alreadyUpToDateToast,
  });

  const handleCopy = useCallback(
    (text: string) => {
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text);
      showToast(`${t.copySuccess}: ${text}`);
    },
    [showToast, t.copySuccess],
  );

  const updateSession = useCallback(
    (next: AuthSession | null) => {
      setSession(next);
      saveAuthSession(next);
      if (!next) wipeFinanceFromRam();
    },
    [wipeFinanceFromRam],
  );

  useEffect(() => {
    function handleVisibility() {
      if (
        document.visibilityState === 'hidden' &&
        getAutoLockOnBackground() &&
        session?.role === 'Admin' &&
        !session.isPrivacyLocked
      ) {
        updateSession({ ...session, isPrivacyLocked: true });
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [session, updateSession]);

  useEffect(() => {
    function handleUnauthorized() {
      updateSession(null);
    }
    window.addEventListener('stvs:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('stvs:unauthorized', handleUnauthorized);
  }, [updateSession]);

  const profile = useMemo(() => (db ? getStoreSettingsProfile(db) : null), [db, dbRevision]);
  const serverUrl = getSyncServerUrl();
  const canServerSync = Boolean(serverUrl && hasActiveServerToken(session));

  const handleTriggerSync = useCallback(() => {
    if (!session || !canServerSync) return;
    if (session.role === 'Admin') {
      setFinanceModalErr(null);
      setFinanceModalMode('sync');
      return;
    }
    void syncWithSession(session);
  }, [session, canServerSync, syncWithSession]);

  if ((!db || !metadata || !profile) && !serverConnectFlow) {
    return (
      <WelcomeEmptyState
        loading={loadingDb}
        errorMessage={dbError}
        onSelectFile={(file) => void selectDbFile(file)}
        onConnectServer={() => setServerConnectFlow(true)}
      />
    );
  }

  const displayStoreName = profile
    ? lang === 'ar'
      ? profile.storeNameAr || profile.storeName
      : profile.storeNameEn || profile.storeName
    : t.appTitle;

  if (!session || !db || !metadata || !profile) {
    return (
      <LoginScreen
        db={db}
        storeName={displayStoreName}
        onBackToWelcome={!db ? () => setServerConnectFlow(false) : undefined}
        onOnlineLoginSuccess={async (nextSession, password) => {
          await syncWithSession(nextSession, password);
          updateSession(nextSession);
          setServerConnectFlow(false);
          setActiveTab('inventory');
        }}
        onOfflineLoginSuccess={async (userName, role, password) => {
          if (role === 'Admin') {
            try {
              await decryptCachedFinance(password);
            } catch {
              // Ignore if no matching encrypted bundle cached
            }
          }
          updateSession({ userName, role, isPrivacyLocked: role !== 'Admin' });
          setActiveTab('inventory');
        }}
        onSelectDbFile={(file) => void selectDbFile(file)}
      />
    );
  }

  const isAdmin = session.role === 'Admin';
  const effectiveTab: NavTab = !isAdmin && activeTab === 'finance' ? 'inventory' : activeTab;

  const screenTitles: Record<NavTab, string> = {
    inventory: t.navInventory,
    tvs: t.navTvsPanels,
    finance: t.navFinance,
    guide: t.navGuide,
    settings: t.navSettings,
  };

  function handleChangeTab(next: NavTab) {
    if (next === 'finance' && !isAdmin) return;
    if (next === 'finance' && session?.isPrivacyLocked) {
      setActiveTab('finance');
      setPendingTabAfterUnlock('finance');
      setPinModalOpen(true);
      return;
    }
    setActiveTab(next);
  }

  return (
    <div className="app-shell">
      <TopBar
        screenTitle={screenTitles[effectiveTab]}
        metadata={metadata}
        session={session}
        lastSyncCheckedAt={lastSyncCheckedAt}
        hasDecryptedFinance={Boolean(decryptedFinance)}
        onRequestUnlock={() => setPinModalOpen(true)}
        onLockNow={() => updateSession({ ...session, isPrivacyLocked: true })}
        onSignOut={() => updateSession(null)}
      />

      <div className="workspace-layout">
        <NavShell
          activeTab={effectiveTab}
          onChangeTab={handleChangeTab}
          session={session}
          storeName={displayStoreName}
        />

        <main className="main-content">
          <AppWorkspace
            activeTab={effectiveTab}
            db={db}
            dbRevision={dbRevision}
            metadata={metadata}
            profile={profile}
            session={session}
            serverUrl={serverUrl}
            canServerSync={canServerSync}
            syncing={syncing}
            lastSyncIso={lastSyncCheckedAt || metadata.importedAtIso}
            decryptedFinance={decryptedFinance}
            hasCachedEncryptedFinance={hasCachedEncryptedFinance}
            jumpTvId={jumpTvId}
            onClearJumpTv={() => setJumpTvId(null)}
            onJumpToTv={(tvId) => {
              setJumpTvId(tvId);
              setActiveTab('tvs');
            }}
            onCopy={handleCopy}
            onTriggerSync={handleTriggerSync}
            onSelectDbFile={(file) => void selectDbFile(file)}
            onStockAdjusted={async (partId, newQty) => {
              await applyStockQuantityUpdate(partId, newQty);
              showToast(`${t.stockAdjustedToast}: ${newQty}`);
            }}
            onRequestUnlock={() => setPinModalOpen(true)}
            onRequestDecryptFinance={() => {
              setFinanceModalErr(null);
              setFinanceModalMode('decrypt');
            }}
            onLockNow={() => updateSession({ ...session, isPrivacyLocked: true })}
            onSignOut={() => updateSession(null)}
            onClearDb={() => {
              void clearDb().then(() => {
                resetSyncCacheState();
                updateSession(null);
                setServerConnectFlow(false);
                setActiveTab('inventory');
              });
            }}
          />
        </main>
      </div>

      <AppModals
        session={session}
        pinModalOpen={pinModalOpen}
        pendingTabAfterUnlock={pendingTabAfterUnlock}
        financeModalMode={financeModalMode}
        financeModalErr={financeModalErr}
        syncing={syncing}
        onClosePin={() => {
          setPinModalOpen(false);
          setPendingTabAfterUnlock(null);
        }}
        onUnlockedPin={(nextTab) => {
          updateSession({ ...session, isPrivacyLocked: false });
          setPinModalOpen(false);
          if (nextTab) {
            setActiveTab(nextTab);
            setPendingTabAfterUnlock(null);
          }
        }}
        onSwitchToPasswordLogin={() => {
          setPinModalOpen(false);
          setPendingTabAfterUnlock(null);
          updateSession(null);
        }}
        onCloseFinanceModal={() => {
          setFinanceModalMode(null);
          setFinanceModalErr(null);
        }}
        onSubmitFinancePassword={async (password) => {
          setFinanceModalErr(null);
          try {
            if (financeModalMode === 'sync') {
              await syncWithSession(session, password);
            } else {
              await decryptCachedFinance(password);
            }
            setFinanceModalMode(null);
          } catch (err) {
            setFinanceModalErr(err instanceof Error ? err.message : t.loginInvalidError);
          }
        }}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
