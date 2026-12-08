import { useCallback, useMemo, useState } from 'react';
import { AppEntryGate } from './components/AppEntryGate';
import { AppModals } from './components/AppModals';
import { AppWorkspace } from './components/AppWorkspace';
import { NavShell, type NavTab } from './components/NavShell';
import { TopBar } from './components/TopBar';
import { useAppSessionState } from './components/useAppSessionEffects';
import { getStoreSettingsProfile } from './db/queries/settings';
import { useCompanionDb } from './db/useCompanionDb';
import { useI18n } from './i18n';
import { hasActiveServerToken } from './security/sessionStore';
import {
  getAutoSyncEnabled,
  getAutoSyncIntervalSec,
  getSyncServerUrl,
  type AutoSyncIntervalSec,
} from './sync/syncConfig';
import { useAutoSync } from './sync/useAutoSync';
import { useServerSync } from './sync/useServerSync';

export function App() {
  const { t, lang } = useI18n();
  const [serverConnectFlow, setServerConnectFlow] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingTabAfterUnlock, setPendingTabAfterUnlock] = useState<NavTab | null>(null);
  const [financeModalMode, setFinanceModalMode] = useState<'sync' | 'decrypt' | null>(null);
  const [financeModalErr, setFinanceModalErr] = useState<string | null>(null);
  const [jumpTvId, setJumpTvId] = useState<string | null>(null);
  const [jumpPartId, setJumpPartId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabledState] = useState(getAutoSyncEnabled);
  const [autoSyncIntervalSec, setAutoSyncIntervalSecState] = useState<AutoSyncIntervalSec>(
    getAutoSyncIntervalSec,
  );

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
    autoSyncUpdatedMsg: t.autoSyncUpdatedToast,
    alreadyUpToDateMsg: t.alreadyUpToDateToast,
  });

  const handleCopy = useCallback(
    (text: string) => {
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text);
      showToast(`${t.copySuccess}: ${text}`);
    },
    [showToast, t.copySuccess],
  );

  const { session, updateSession } = useAppSessionState(wipeFinanceFromRam);

  const profile = useMemo(() => (db ? getStoreSettingsProfile(db) : null), [db, dbRevision]);
  const serverUrl = getSyncServerUrl();
  const canServerSync = Boolean(serverUrl && hasActiveServerToken(session));

  const { notifyManualSyncSuccess } = useAutoSync({
    enabled: autoSyncEnabled,
    intervalSec: autoSyncIntervalSec,
    hasLocalDb: Boolean(db),
    canServerSync,
    session,
    modalBlocked: pinModalOpen || financeModalMode !== null,
    syncWithSession,
  });

  const handleTriggerSync = useCallback(() => {
    if (!session || !canServerSync) return;
    if (session.role === 'Admin') {
      setFinanceModalErr(null);
      setFinanceModalMode('sync');
      return;
    }
    void syncWithSession(session).then((outcome) => {
      if (outcome !== 'skipped') notifyManualSyncSuccess();
    });
  }, [session, canServerSync, syncWithSession, notifyManualSyncSuccess]);

  const displayStoreName = profile
    ? lang === 'ar'
      ? profile.storeNameAr || profile.storeName
      : profile.storeNameEn || profile.storeName
    : t.appTitle;

  const needsGate = !db || !metadata || !profile || !session;
  if (needsGate) {
    return (
      <AppEntryGate
        db={db}
        metadata={metadata}
        profile={profile}
        session={session}
        serverConnectFlow={serverConnectFlow}
        loadingDb={loadingDb}
        dbError={dbError}
        storeName={displayStoreName}
        onSetServerConnectFlow={setServerConnectFlow}
        onSelectFile={(file) => void selectDbFile(file)}
        onOnlineLoginSuccess={async (nextSession, password) => {
          await syncWithSession(nextSession, password);
          notifyManualSyncSuccess();
          updateSession(nextSession);
          setServerConnectFlow(false);
          setActiveTab('inventory');
        }}
        onOfflineLoginSuccess={async (userName, role, password) => {
          if (role === 'Admin') {
            await decryptCachedFinance(password).catch(() => false);
          }
          updateSession({ userName, role, isPrivacyLocked: role !== 'Admin' });
          setActiveTab('inventory');
        }}
      />
    );
  }

  const isAdmin = session.role === 'Admin';
  const effectiveTab: NavTab = !isAdmin && activeTab === 'finance' ? 'inventory' : activeTab;

  const screenTitles: Record<NavTab, string> = {
    inventory: t.navInventory,
    tvs: t.tabTvModels,
    finance: t.pageHeaderFinance,
    guide: t.pageHeaderGuide,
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
            autoSyncEnabled={autoSyncEnabled}
            autoSyncIntervalSec={autoSyncIntervalSec}
            decryptedFinance={decryptedFinance}
            hasCachedEncryptedFinance={hasCachedEncryptedFinance}
            jumpTvId={jumpTvId}
            jumpPartId={jumpPartId}
            onClearJumpTv={() => setJumpTvId(null)}
            onClearJumpPart={() => setJumpPartId(null)}
            onJumpToTv={(tvId) => {
              setJumpTvId(tvId);
              setActiveTab('tvs');
            }}
            onJumpToPart={(productId1) => {
              setJumpPartId(productId1);
              setActiveTab('inventory');
            }}
            onCopy={handleCopy}
            onChangeAutoSync={(enabled, sec) => {
              setAutoSyncEnabledState(enabled);
              setAutoSyncIntervalSecState(sec);
            }}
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
              const outcome = await syncWithSession(session, password);
              if (outcome !== 'skipped') notifyManualSyncSuccess();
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
