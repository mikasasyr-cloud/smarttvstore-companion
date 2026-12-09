import { useCallback, useEffect, useState } from 'react';
import type { Database } from 'sql.js';
import type { AuthSession } from '../db/types';
import type { Lang } from '../i18n/types';
import { verifyAdminPasswordForDelete } from '../security/passwordVerifier';
import { resetPinLockout } from '../security/pinStore';
import { SyncApiError } from '../sync/syncClient';
import { shouldUseSinglePasswordUnlock } from '../sync/unlockPolicy';
import type { SyncRunOutcome } from '../sync/useServerSync';
import type { FinanceModalMode } from './AppModals';
import type { NavTab } from './NavShell';

interface UseUnlockAndModalsParams {
  db: Database | null;
  session: AuthSession | null;
  lang: Lang;
  hasDecryptedFinance: boolean;
  hasCachedEncryptedFinance: boolean;
  invalidPasswordMsg: string;
  updateSession: (next: AuthSession | null) => void;
  setActiveTab: (tab: NavTab) => void;
  decryptCachedFinance: (password: string) => Promise<boolean>;
  unlockCostsWithPassword: (session: AuthSession, password: string) => Promise<boolean>;
  syncWithSession: (
    session: AuthSession,
    adminPassword?: string,
    options?: { silent?: boolean },
  ) => Promise<SyncRunOutcome>;
  notifyManualSyncSuccess: () => void;
}

export function useUnlockAndModals({
  db,
  session,
  lang,
  hasDecryptedFinance,
  hasCachedEncryptedFinance,
  invalidPasswordMsg,
  updateSession,
  setActiveTab,
  decryptCachedFinance,
  unlockCostsWithPassword,
  syncWithSession,
  notifyManualSyncSuccess,
}: UseUnlockAndModalsParams) {
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingTabAfterUnlock, setPendingTabAfterUnlock] = useState<NavTab | null>(null);
  const [financeModalMode, setFinanceModalMode] = useState<FinanceModalMode>(null);
  const [financeModalErr, setFinanceModalErr] = useState<string | null>(null);
  const [submittingUnlock, setSubmittingUnlock] = useState(false);

  useEffect(() => {
    if (!session) {
      setPinModalOpen(false);
      setFinanceModalMode(null);
      setFinanceModalErr(null);
      setPendingTabAfterUnlock(null);
    }
  }, [session]);

  const requestAdminUnlock = useCallback(
    (nextTab?: NavTab) => {
      if (!session) return;
      if (nextTab) setPendingTabAfterUnlock(nextTab);
      if (
        shouldUseSinglePasswordUnlock({
          role: session.role,
          hasDecryptedFinance,
          hasCachedEncryptedFinance,
        })
      ) {
        setFinanceModalErr(null);
        setFinanceModalMode('unlockAndDecrypt');
        return;
      }
      setPinModalOpen(true);
    },
    [hasCachedEncryptedFinance, hasDecryptedFinance, session],
  );

  const openFinanceModal = useCallback((mode: Exclude<FinanceModalMode, null>) => {
    setFinanceModalErr(null);
    setFinanceModalMode(mode);
  }, []);

  const closePin = useCallback(() => {
    setPinModalOpen(false);
    setPendingTabAfterUnlock(null);
  }, []);

  const unlockedPin = useCallback(
    (nextTab: NavTab | null) => {
      if (!session) return;
      updateSession({ ...session, isPrivacyLocked: false });
      setPinModalOpen(false);
      if (nextTab) {
        setActiveTab(nextTab);
        setPendingTabAfterUnlock(null);
      }
    },
    [session, setActiveTab, updateSession],
  );

  const switchToPasswordLogin = useCallback(() => {
    setPinModalOpen(false);
    setPendingTabAfterUnlock(null);
    updateSession(null);
  }, [updateSession]);

  const closeFinanceModal = useCallback(() => {
    setFinanceModalMode(null);
    setFinanceModalErr(null);
    setPendingTabAfterUnlock(null);
  }, []);

  const submitFinancePassword = useCallback(
    async (password: string) => {
      if (!session || !db) return;
      setFinanceModalErr(null);
      setSubmittingUnlock(true);
      try {
        if (financeModalMode === 'sync') {
          const outcome = await syncWithSession(session, password);
          if (outcome !== 'skipped') notifyManualSyncSuccess();
        } else if (financeModalMode === 'costs') {
          const unlockedCosts = await unlockCostsWithPassword(session, password);
          if (!unlockedCosts) {
            const unlockedFin = await decryptCachedFinance(password).catch(() => false);
            if (!unlockedFin) {
              throw new Error(invalidPasswordMsg);
            }
          }
          if (session.isPrivacyLocked && session.role === 'Admin') {
            resetPinLockout();
            updateSession({ ...session, isPrivacyLocked: false });
          }
        } else {
          const decrypted = await decryptCachedFinance(password);
          if (!decrypted && !(await verifyAdminPasswordForDelete(db, session.userName, password))) {
            throw new Error(invalidPasswordMsg);
          }
          if (financeModalMode === 'unlockAndDecrypt' || session.isPrivacyLocked) {
            resetPinLockout();
            updateSession({ ...session, isPrivacyLocked: false });
          }
          if (pendingTabAfterUnlock) {
            setActiveTab(pendingTabAfterUnlock);
            setPendingTabAfterUnlock(null);
          }
        }
        setFinanceModalMode(null);
      } catch (err) {
        if (err instanceof SyncApiError) {
          setFinanceModalErr(lang === 'ar' ? err.messageAr : err.messageEn);
        } else {
          setFinanceModalErr(err instanceof Error ? err.message : invalidPasswordMsg);
        }
      } finally {
        setSubmittingUnlock(false);
      }
    },
    [
      db,
      decryptCachedFinance,
      financeModalMode,
      invalidPasswordMsg,
      lang,
      notifyManualSyncSuccess,
      pendingTabAfterUnlock,
      session,
      setActiveTab,
      syncWithSession,
      unlockCostsWithPassword,
      updateSession,
    ],
  );

  return {
    pinModalOpen,
    pendingTabAfterUnlock,
    financeModalMode,
    financeModalErr,
    submittingUnlock,
    requestAdminUnlock,
    openFinanceModal,
    closePin,
    unlockedPin,
    switchToPasswordLogin,
    closeFinanceModal,
    submitFinancePassword,
  };
}
