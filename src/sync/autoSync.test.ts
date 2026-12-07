import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createAutoSyncScheduler,
  FOREGROUND_COOLDOWN_MS,
  MAX_BACKOFF_MS,
  ONLINE_SETTLE_DELAY_MS,
} from './autoSyncScheduler';
import {
  hasActiveSyncBlockers,
  setSyncBlockerActive,
} from './syncBlockers';
import {
  getAutoSyncEnabled,
  getAutoSyncIntervalSec,
  setAutoSyncEnabled,
  setAutoSyncIntervalSec,
} from './syncConfig';
import type { SyncRunOutcome } from './useServerSync';

function createDeferredPromise<T>() {
  let resolve!: (val: T) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Smart Silent Auto-Sync Scheduler & Safeguards', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('persists Auto-Sync enabled (default true) and interval (default 20s) in localStorage', () => {
    const map = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    });

    expect(getAutoSyncEnabled()).toBe(true);
    expect(getAutoSyncIntervalSec()).toBe(20);

    setAutoSyncEnabled(false);
    setAutoSyncIntervalSec(60);
    expect(getAutoSyncEnabled()).toBe(false);
    expect(getAutoSyncIntervalSec()).toBe(60);
  });

  it('enforces single-flight guard so overlapping sync triggers never run concurrently', async () => {
    vi.useFakeTimers();
    const pending = createDeferredPromise<SyncRunOutcome>();
    const runSilentSync = vi.fn(() => pending.promise);

    const scheduler = createAutoSyncScheduler({
      getIntervalMs: () => 20_000,
      isEnabled: () => true,
      hasCredentials: () => true,
      isOnline: () => true,
      isVisible: () => true,
      isBlocked: () => false,
      runSilentSync,
    });

    scheduler.start();
    expect(runSilentSync).toHaveBeenCalledTimes(1);
    expect(scheduler.getStateSnapshot().inFlight).toBe(true);

    // Trigger foreground/focus & online while first sync is still in-flight
    vi.advanceTimersByTime(FOREGROUND_COOLDOWN_MS + 1000);
    scheduler.handleWindowFocus();
    scheduler.handleOnline();
    vi.advanceTimersByTime(ONLINE_SETTLE_DELAY_MS + 100);
    expect(runSilentSync).toHaveBeenCalledTimes(1);

    pending.resolve('not_modified');
    await vi.waitFor(() => {
      expect(scheduler.getStateSnapshot().inFlight).toBe(false);
    });
    scheduler.stop();
  });

  it('pauses interval polling immediately when hidden and enforces visibility cooldown', async () => {
    vi.useFakeTimers();
    let visible = true;
    const runSilentSync = vi.fn(async (): Promise<SyncRunOutcome> => 'not_modified');

    const scheduler = createAutoSyncScheduler({
      getIntervalMs: () => 20_000,
      isEnabled: () => true,
      hasCredentials: () => true,
      isOnline: () => true,
      isVisible: () => visible,
      isBlocked: () => false,
      runSilentSync,
    });

    scheduler.start();
    await vi.waitFor(() => expect(runSilentSync).toHaveBeenCalledTimes(1));

    // Cooldown (< 5s): focus burst ignored
    vi.advanceTimersByTime(2_000);
    scheduler.handleWindowFocus();
    expect(runSilentSync).toHaveBeenCalledTimes(1);

    // Hide document -> timers must stop completely
    visible = false;
    scheduler.handleVisibilityChange();
    vi.advanceTimersByTime(120_000);
    expect(runSilentSync).toHaveBeenCalledTimes(1);

    // Return to foreground after cooldown -> triggers immediate resume + resumes 20s polling
    visible = true;
    scheduler.handleVisibilityChange();
    await vi.waitFor(() => expect(runSilentSync).toHaveBeenCalledTimes(2));

    vi.advanceTimersByTime(20_000);
    await vi.waitFor(() => expect(runSilentSync).toHaveBeenCalledTimes(3));
    scheduler.stop();
  });

  it('defers sync while PIN lock or edit modal blocker is active and runs once unlocked', async () => {
    vi.useFakeTimers();
    setSyncBlockerActive('test-edit-modal', true);
    expect(hasActiveSyncBlockers()).toBe(true);

    const runSilentSync = vi.fn(async (): Promise<SyncRunOutcome> => 'synced');
    const scheduler = createAutoSyncScheduler({
      getIntervalMs: () => 20_000,
      isEnabled: () => true,
      hasCredentials: () => true,
      isOnline: () => true,
      isVisible: () => true,
      isBlocked: () => hasActiveSyncBlockers(),
      runSilentSync,
    });

    scheduler.start();
    expect(runSilentSync).not.toHaveBeenCalled();
    expect(scheduler.getStateSnapshot().deferred).toBe(true);

    // Close modal -> refreshState immediately executes the deferred sync
    setSyncBlockerActive('test-edit-modal', false);
    scheduler.refreshState();
    await vi.waitFor(() => expect(runSilentSync).toHaveBeenCalledTimes(1));
    expect(scheduler.getStateSnapshot().deferred).toBe(false);
    scheduler.stop();
  });

  it('applies exponential backoff on failures (capped at 5 min) and resets immediately on online recovery', async () => {
    vi.useFakeTimers();
    let shouldFail = true;
    const runSilentSync = vi.fn(async (): Promise<SyncRunOutcome> => {
      if (shouldFail) throw new Error('Tailscale offline');
      return 'not_modified';
    });

    const scheduler = createAutoSyncScheduler({
      getIntervalMs: () => 15_000,
      isEnabled: () => true,
      hasCredentials: () => true,
      isOnline: () => true,
      isVisible: () => true,
      isBlocked: () => false,
      runSilentSync,
    });

    // Startup fails -> failure count = 1, next retry backoff = 15s * 2^1 = 30s
    scheduler.start();
    await vi.waitFor(() => expect(scheduler.getStateSnapshot().consecutiveFailures).toBe(1));

    // At 20s (< 30s backoff), no retry yet
    await vi.advanceTimersByTimeAsync(20_000);
    expect(runSilentSync).toHaveBeenCalledTimes(1);

    // At 30s total, retry #1 fires and fails -> failure count = 2, next backoff = 60s
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => expect(scheduler.getStateSnapshot().consecutiveFailures).toBe(2));

    // Trigger exponential growth until capped at MAX_BACKOFF_MS (5 min)
    for (let i = 0; i < 4; i++) {
      await vi.advanceTimersByTimeAsync(MAX_BACKOFF_MS);
    }
    const callsBeforeRecovery = runSilentSync.mock.calls.length;
    expect(scheduler.getStateSnapshot().consecutiveFailures).toBeGreaterThanOrEqual(4);

    // Online recovery resets backoff immediately and fires after ~1.5s settle delay
    shouldFail = false;
    scheduler.handleOnline();
    expect(scheduler.getStateSnapshot().consecutiveFailures).toBe(0);

    await vi.advanceTimersByTimeAsync(ONLINE_SETTLE_DELAY_MS);
    await vi.waitFor(() => expect(runSilentSync).toHaveBeenCalledTimes(callsBeforeRecovery + 1));
    expect(scheduler.getStateSnapshot().consecutiveFailures).toBe(0);
    scheduler.stop();
  });
});
