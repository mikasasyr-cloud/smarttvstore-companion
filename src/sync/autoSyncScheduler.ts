import type { SyncRunOutcome } from './useServerSync';

export const FOREGROUND_COOLDOWN_MS = 5_000;
export const ONLINE_SETTLE_DELAY_MS = 1_500;
export const MAX_BACKOFF_MS = 5 * 60 * 1_000;

export interface AutoSyncSchedulerDeps {
  getIntervalMs: () => number;
  isEnabled: () => boolean;
  hasCredentials: () => boolean;
  isOnline: () => boolean;
  isVisible: () => boolean;
  isBlocked: () => boolean;
  runSilentSync: () => Promise<SyncRunOutcome>;
  now?: () => number;
}

export interface AutoSyncScheduler {
  start: () => void;
  stop: () => void;
  refreshState: () => void;
  handleVisibilityChange: () => void;
  handleWindowFocus: () => void;
  handleOnline: () => void;
  handleOffline: () => void;
  notifyManualSyncSuccess: () => void;
  getStateSnapshot: () => {
    consecutiveFailures: number;
    deferred: boolean;
    inFlight: boolean;
  };
}

export function createAutoSyncScheduler(
  deps: AutoSyncSchedulerDeps,
): AutoSyncScheduler {
  const now = deps.now ?? (() => Date.now());

  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let onlineTimer: ReturnType<typeof setTimeout> | null = null;
  let started = false;
  let inFlight = false;
  let deferred = false;
  let consecutiveFailures = 0;
  let lastForegroundAttemptAt = -Infinity;

  function clearPollTimer() {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  }

  function clearOnlineTimer() {
    if (onlineTimer !== null) {
      clearTimeout(onlineTimer);
      onlineTimer = null;
    }
  }

  function canConsiderSync(): boolean {
    return (
      started &&
      deps.isEnabled() &&
      deps.hasCredentials() &&
      deps.isOnline() &&
      deps.isVisible()
    );
  }

  function computeDelayMs(): number {
    const baseMs = Math.max(5_000, deps.getIntervalMs());
    if (consecutiveFailures === 0) return baseMs;
    return Math.min(
      MAX_BACKOFF_MS,
      Math.max(baseMs, 15_000) * Math.pow(2, consecutiveFailures),
    );
  }

  function scheduleNextPoll() {
    clearPollTimer();
    if (!canConsiderSync()) return;
    pollTimer = setTimeout(() => {
      pollTimer = null;
      void attemptSync('interval');
    }, computeDelayMs());
  }

  async function attemptSync(
    reason: 'startup' | 'foreground' | 'interval' | 'online' | 'deferred',
  ): Promise<void> {
    if (!canConsiderSync()) {
      clearPollTimer();
      return;
    }

    if (deps.isBlocked()) {
      deferred = true;
      scheduleNextPoll();
      return;
    }

    if (reason === 'foreground') {
      const elapsed = now() - lastForegroundAttemptAt;
      if (elapsed < FOREGROUND_COOLDOWN_MS) {
        scheduleNextPoll();
        return;
      }
      lastForegroundAttemptAt = now();
    } else if (reason === 'startup') {
      lastForegroundAttemptAt = now();
    }

    if (inFlight) return;
    inFlight = true;
    deferred = false;

    try {
      const outcome = await deps.runSilentSync();
      if (outcome === 'synced' || outcome === 'not_modified') {
        consecutiveFailures = 0;
      }
    } catch {
      consecutiveFailures += 1;
    } finally {
      inFlight = false;
      scheduleNextPoll();
    }
  }

  return {
    start() {
      started = true;
      void attemptSync('startup');
    },
    stop() {
      started = false;
      clearPollTimer();
      clearOnlineTimer();
    },
    refreshState() {
      if (!canConsiderSync()) {
        clearPollTimer();
        clearOnlineTimer();
        return;
      }
      if (deferred && !deps.isBlocked()) {
        void attemptSync('deferred');
        return;
      }
      scheduleNextPoll();
    },
    handleVisibilityChange() {
      if (!deps.isVisible()) {
        clearPollTimer();
        clearOnlineTimer();
        return;
      }
      consecutiveFailures = 0;
      void attemptSync('foreground');
    },
    handleWindowFocus() {
      if (!deps.isVisible()) return;
      consecutiveFailures = 0;
      void attemptSync('foreground');
    },
    handleOnline() {
      consecutiveFailures = 0;
      clearOnlineTimer();
      if (!canConsiderSync()) return;
      onlineTimer = setTimeout(() => {
        onlineTimer = null;
        void attemptSync('online');
      }, ONLINE_SETTLE_DELAY_MS);
    },
    handleOffline() {
      clearPollTimer();
      clearOnlineTimer();
    },
    notifyManualSyncSuccess() {
      consecutiveFailures = 0;
      deferred = false;
      lastForegroundAttemptAt = now();
      scheduleNextPoll();
    },
    getStateSnapshot() {
      return { consecutiveFailures, deferred, inFlight };
    },
  };
}
