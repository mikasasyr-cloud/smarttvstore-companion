import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoginScreen } from './components/LoginScreen';
import { NavShell, type NavTab } from './components/NavShell';
import { PinModal } from './components/PinModal';
import { TopBar } from './components/TopBar';
import { WelcomeEmptyState } from './components/WelcomeEmptyState';
import { getStoreSettingsProfile } from './db/queries/settings';
import type { AuthSession } from './db/types';
import { useCompanionDb } from './db/useCompanionDb';
import { FinanceView } from './features/finance/FinanceView';
import { GuideView } from './features/guide/GuideView';
import { InventoryView } from './features/inventory/InventoryView';
import { SettingsView } from './features/settings/SettingsView';
import { TvsPanelsView } from './features/tvs/TvsPanelsView';
import { useI18n } from './i18n';
import { getAutoLockOnBackground } from './security/pinStore';
import { loadAuthSession, saveAuthSession } from './security/sessionStore';

export function App() {
  const { t, lang } = useI18n();
  const [session, setSession] = useState<AuthSession | null>(() => loadAuthSession());
  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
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

  const { db, metadata, loadingDb, dbError, selectDbFile, clearDb } = useCompanionDb(
    t.invalidDbFile,
    showToast,
  );

  const handleCopy = useCallback(
    (text: string) => {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text);
      }
      showToast(`${t.copySuccess}: ${text}`);
    },
    [showToast, t.copySuccess],
  );

  const updateSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    saveAuthSession(next);
  }, []);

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

  const profile = useMemo(() => (db ? getStoreSettingsProfile(db) : null), [db]);

  if (!db || !metadata || !profile) {
    return (
      <WelcomeEmptyState
        loading={loadingDb}
        errorMessage={dbError}
        onSelectFile={(file) => void selectDbFile(file)}
      />
    );
  }

  const displayStoreName =
    lang === 'ar'
      ? profile.storeNameAr || profile.storeName
      : profile.storeNameEn || profile.storeName;

  if (!session) {
    return (
      <LoginScreen
        db={db}
        storeName={displayStoreName}
        onLoginSuccess={(user) => {
          updateSession({
            userName: user.userName,
            role: user.userRole,
            isPrivacyLocked: user.userRole !== 'Admin',
          });
          setActiveTab('inventory');
        }}
        onSelectDbFile={(file) => void selectDbFile(file)}
      />
    );
  }

  const isAdmin = session.role === 'Admin';
  const canViewCost = isAdmin && !session.isPrivacyLocked;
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
          {effectiveTab === 'inventory' && (
            <InventoryView
              db={db}
              canViewCost={canViewCost}
              onCopy={handleCopy}
              onJumpToTv={(tvId) => {
                setJumpTvId(tvId);
                setActiveTab('tvs');
              }}
              onSelectDbFile={(file) => void selectDbFile(file)}
            />
          )}

          {effectiveTab === 'tvs' && (
            <TvsPanelsView
              db={db}
              canViewCost={canViewCost}
              initialTvId={jumpTvId}
              onClearInitialTv={() => setJumpTvId(null)}
              onCopy={handleCopy}
              onSelectDbFile={(file) => void selectDbFile(file)}
            />
          )}

          {effectiveTab === 'finance' && (
            <FinanceView
              db={db}
              isAdmin={isAdmin}
              isPrivacyLocked={session.isPrivacyLocked}
              ordersExpiryDays={profile.ordersExpiryDays}
              onRequestUnlock={() => setPinModalOpen(true)}
              onSelectDbFile={(file) => void selectDbFile(file)}
            />
          )}

          {effectiveTab === 'guide' && (
            <GuideView db={db} onSelectDbFile={(file) => void selectDbFile(file)} />
          )}

          {effectiveTab === 'settings' && (
            <SettingsView
              metadata={metadata}
              profile={profile}
              session={session}
              onRequestUnlock={() => setPinModalOpen(true)}
              onLockNow={() => updateSession({ ...session, isPrivacyLocked: true })}
              onSignOut={() => updateSession(null)}
              onSelectDbFile={(file) => void selectDbFile(file)}
              onClearDb={() => {
                void clearDb().then(() => {
                  updateSession(null);
                  setActiveTab('inventory');
                });
              }}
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
          updateSession({ ...session, isPrivacyLocked: false });
          setPinModalOpen(false);
          if (pendingTabAfterUnlock) {
            setActiveTab(pendingTabAfterUnlock);
            setPendingTabAfterUnlock(null);
          }
        }}
        onSwitchToPasswordLogin={() => {
          setPinModalOpen(false);
          setPendingTabAfterUnlock(null);
          updateSession(null);
        }}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
