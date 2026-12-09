import { useEffect, useRef } from 'react';
import type { AuthSession } from '../db/types';
import { createAutoSyncScheduler, type AutoSyncScheduler } from './autoSyncScheduler';
import { useHasActiveSyncBlockers } from './syncBlockers';
import type { AutoSyncIntervalSec } from './syncConfig';
import type { SyncRunOutcome } from './useServerSync';

interface UseAutoSyncParams {
  enabled: boolean;
  intervalSec: AutoSyncIntervalSec;
  hasLocalDb: boolean;
  canServerSync: boolean;
  session: AuthSession | null;
  modalBlocked: boolean;
  syncWithSession: (
    targetSession: AuthSession,
    adminPassword?: string,
    options?: { silent?: boolean },
  ) => Promise<SyncRunOutcome>;
}

export function useAutoSync({
  enabled,
  intervalSec,
  hasLocalDb,
  canServerSync,
  session,
  modalBlocked,
  syncWithSession,
}: UseAutoSyncParams) {
  const activeUiBlocker = useHasActiveSyncBlockers();
  const isBlocked = modalBlocked || activeUiBlocker;
  const hasCredentials = Boolean(
    hasLocalDb &&
      canServerSync &&
      session?.token &&
      session.role !== 'RepairTechnician',
  );

  const latestRef = useRef({
    enabled,
    intervalSec,
    hasCredentials,
    isBlocked,
    session,
    syncWithSession,
  });
  latestRef.current = {
    enabled,
    intervalSec,
    hasCredentials,
    isBlocked,
    session,
    syncWithSession,
  };

  const schedulerRef = useRef<AutoSyncScheduler | null>(null);
  if (!schedulerRef.current) {
    schedulerRef.current = createAutoSyncScheduler({
      getIntervalMs: () => latestRef.current.intervalSec * 1000,
      isEnabled: () => latestRef.current.enabled,
      hasCredentials: () => latestRef.current.hasCredentials,
      isOnline: () =>
        typeof navigator === 'undefined' ? true : navigator.onLine !== false,
      isVisible: () =>
        typeof document === 'undefined'
          ? true
          : document.visibilityState === 'visible',
      isBlocked: () => latestRef.current.isBlocked,
      runSilentSync: async () => {
        const s = latestRef.current.session;
        if (!s) return 'skipped';
        return latestRef.current.syncWithSession(s, undefined, { silent: true });
      },
    });
  }

  useEffect(() => {
    const scheduler = schedulerRef.current!;
    scheduler.start();

    const onVisibility = () => scheduler.handleVisibilityChange();
    const onFocus = () => scheduler.handleWindowFocus();
    const onOnline = () => scheduler.handleOnline();
    const onOffline = () => scheduler.handleOffline();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      scheduler.stop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    schedulerRef.current?.refreshState();
  }, [enabled, intervalSec, hasCredentials, isBlocked]);

  return {
    notifyManualSyncSuccess: () => schedulerRef.current?.notifyManualSyncSuccess(),
  };
}
