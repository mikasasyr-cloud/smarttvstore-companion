import { useCallback, useMemo, useRef, useState } from 'react';
import { AppEntryGate } from './components/AppEntryGate';
import { AppModals } from './components/AppModals';
import { AppWorkspace } from './components/AppWorkspace';
import { NavShell, type NavTab } from './components/NavShell';
import { RepairTechnicianNoticeScreen } from './components/RepairTechnicianNoticeScreen';
import { TopBar } from './components/TopBar';
import { useAppSessionState } from './components/useAppSessionEffects';
import { useUnlockAndModals } from './components/useUnlockAndModals';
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
import { useCostBundleSync } from './sync/useCostBundleSync';
import { useServerSync } from './sync/useServerSync';

export function App() {
  const { t, lang } = useI18n();
  const [serverConnectFlow, setServerConnectFlow] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const notifyManualSyncRef = useRef<() => void>(() => {});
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
    db, metadata, dbRevision, loadingDb, dbError,
    importDbBytes, selectDbFile, applyStockQuantityUpdate, clearDb,
  } = useCompanionDb(t.invalidDbFile, showToast);

  const {
    syncing, lastSyncCheckedAt, decryptedFinance,
    hasCachedEncryptedFinance, setHasCachedEncryptedFinance,
    wipeFinanceFromRam, resetSyncCacheState, decryptCachedFinance, syncWithSession,
  } = useServerSync({
    importDbBytes,
    hasLocalDb: Boolean(db),
    lang,
    onToast: showToast,
    syncSuccessMsg: t.syncSuccessToast,
    autoSyncUpdatedMsg: t.autoSyncUpdatedToast,
    alreadyUpToDateMsg: t.alreadyUpToDateToast,
  });

  const {
    decryptedCostsOnly, hasCachedEncryptedCosts,
    wipeCostsFromRam, clearCachedCostsState, purgeRevokedSecrets,
    decryptCachedCosts, unlockCostsWithPassword,
  } = useCostBundleSync();

  const handleCopy = useCallback(
    (text: string) => {
      if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text);
      showToast(`${t.copySuccess}: ${text}`);
    },
    [showToast, t.copySuccess],
  );

  const wipeAllRamSecrets = useCallback(() => {
    wipeFinanceFromRam();
    wipeCostsFromRam();
  }, [wipeFinanceFromRam, wipeCostsFromRam]);

  const handleSessionRevoked = useCallback(() => {
    void purgeRevokedSecrets(wipeFinanceFromRam, setHasCachedEncryptedFinance);
  }, [purgeRevokedSecrets, setHasCachedEncryptedFinance, wipeFinanceFromRam]);

  const { session, updateSession } = useAppSessionState(wipeAllRamSecrets, handleSessionRevoked);

  const profile = useMemo(() => (db ? getStoreSettingsProfile(db) : null), [db, dbRevision]);
  const serverUrl = getSyncServerUrl();
  const canServerSync = Boolean(
    serverUrl && hasActiveServerToken(session) && session?.role !== 'RepairTechnician',
  );

  const unlockModals = useUnlockAndModals({
    db,
    session,
    lang,
    hasDecryptedFinance: Boolean(decryptedFinance),
    hasCachedEncryptedFinance,
    invalidPasswordMsg: t.loginInvalidError,
    updateSession,
    setActiveTab,
    decryptCachedFinance,
    unlockCostsWithPassword,
    syncWithSession,
    notifyManualSyncSuccess: () => notifyManualSyncRef.current(),
  });

  const { notifyManualSyncSuccess } = useAutoSync({
    enabled: autoSyncEnabled,
    intervalSec: autoSyncIntervalSec,
    hasLocalDb: Boolean(db),
    canServerSync,
    session,
    modalBlocked: unlockModals.pinModalOpen || unlockModals.financeModalMode !== null,
    syncWithSession,
  });
  notifyManualSyncRef.current = notifyManualSyncSuccess;

  const handleTriggerSync = useCallback(() => {
    if (!session || !canServerSync) return;
    if (session.role === 'Admin') {
      unlockModals.openFinanceModal('sync');
      return;
    }
    void syncWithSession(session).then((outcome) => {
      if (outcome !== 'skipped') notifyManualSyncSuccess();
    });
  }, [session, canServerSync, unlockModals, syncWithSession, notifyManualSyncSuccess]);

  const displayStoreName = profile
    ? lang === 'ar'
      ? profile.storeNameAr || profile.storeName
      : profile.storeNameEn || profile.storeName
    : t.appTitle;

  if (session?.role === 'RepairTechnician') {
    return (
      <RepairTechnicianNoticeScreen
        session={session}
        storeName={displayStoreName}
        serverUrl={serverUrl}
        onSignOut={() => updateSession(null)}
      />
    );
  }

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
          if (nextSession.role === 'RepairTechnician') {
            updateSession({ ...nextSession, isPrivacyLocked: true });
            setServerConnectFlow(false);
            return;
          }
          await syncWithSession(nextSession, password);
          notifyManualSyncSuccess();
          updateSession(nextSession);
          setServerConnectFlow(false);
          setActiveTab('inventory');
        }}
        onOfflineLoginSuccess={async (userName, role, password) => {
          if (role === 'RepairTechnician') {
            updateSession({ userName, role, isPrivacyLocked: true });
            return;
          }
          if (role === 'Admin') {
            const finOk = await decryptCachedFinance(password).catch(() => false);
            if (!finOk) await decryptCachedCosts(password).catch(() => false);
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
    inventory: t.navInventory, tvs: t.tabTvModels, finance: t.pageHeaderFinance,
    guide: t.pageHeaderGuide, settings: t.navSettings,
  };

  function handleChangeTab(next: NavTab) {
    if (next === 'finance' && !isAdmin) return;
    if (next === 'finance' && session?.isPrivacyLocked) {
      setActiveTab('finance');
      unlockModals.requestAdminUnlock('finance');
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
        hasDecryptedFinance={Boolean(decryptedFinance || decryptedCostsOnly)}
        onRequestUnlock={() => unlockModals.requestAdminUnlock()}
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
            decryptedCostsOnly={decryptedCostsOnly}
            hasCachedEncryptedFinance={hasCachedEncryptedFinance}
            hasCachedEncryptedCosts={hasCachedEncryptedCosts}
            jumpTvId={jumpTvId}
            jumpPartId={jumpPartId}
            onClearJumpTv={() => setJumpTvId(null)}
            onClearJumpPart={() => setJumpPartId(null)}
            onJumpToTv={(tvId) => { setJumpTvId(tvId); setActiveTab('tvs'); }}
            onJumpToPart={(productId1) => { setJumpPartId(productId1); setActiveTab('inventory'); }}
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
            onRequestUnlock={() => unlockModals.requestAdminUnlock()}
            onRequestDecryptFinance={() => unlockModals.openFinanceModal('decrypt')}
            onRequestUnlockCosts={() => unlockModals.openFinanceModal('costs')}
            onLockNow={() => updateSession({ ...session, isPrivacyLocked: true })}
            onSignOut={() => updateSession(null)}
            onClearDb={() => {
              void clearDb().then(() => {
                resetSyncCacheState();
                void clearCachedCostsState();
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
        pinModalOpen={unlockModals.pinModalOpen}
        pendingTabAfterUnlock={unlockModals.pendingTabAfterUnlock}
        financeModalMode={unlockModals.financeModalMode}
        financeModalErr={unlockModals.financeModalErr}
        submittingFinance={syncing || unlockModals.submittingUnlock}
        onClosePin={unlockModals.closePin}
        onUnlockedPin={unlockModals.unlockedPin}
        onSwitchToPasswordLogin={unlockModals.switchToPasswordLogin}
        onCloseFinanceModal={unlockModals.closeFinanceModal}
        onSubmitFinancePassword={unlockModals.submitFinancePassword}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
