import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadEncryptedFinanceBundle,
  saveEncryptedFinanceBundle,
} from '../db/storage';
import type { AuthSession } from '../db/types';
import type { Lang } from '../i18n/types';
import { decryptFinanceEnvelope } from './financeCrypto';
import {
  downloadSanitizedDb,
  fetchEncryptedFinanceBundle,
  SyncApiError,
} from './syncClient';
import {
  clearSyncDbEtag,
  getLastSyncCheckedAt,
  getSyncDbEtag,
  getSyncServerUrl,
  setLastSyncCheckedAt,
  setSyncDbEtag,
} from './syncConfig';
import type { CompanionFinancePayload } from './types';

export type SyncRunOutcome = 'synced' | 'not_modified' | 'skipped';

interface UseServerSyncParams {
  importDbBytes: (
    bytes: Uint8Array,
    fileName: string,
    options?: { silent?: boolean },
  ) => Promise<boolean>;
  hasLocalDb: boolean;
  lang: Lang;
  onToast: (msg: string) => void;
  syncSuccessMsg: string;
  autoSyncUpdatedMsg: string;
  alreadyUpToDateMsg: string;
}

export function useServerSync({
  importDbBytes,
  hasLocalDb,
  lang,
  onToast,
  syncSuccessMsg,
  autoSyncUpdatedMsg,
  alreadyUpToDateMsg,
}: UseServerSyncParams) {
  const inFlightRef = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [decryptedFinance, setDecryptedFinance] =
    useState<CompanionFinancePayload | null>(null);
  const [hasCachedEncryptedFinance, setHasCachedEncryptedFinance] = useState(false);
  const [lastSyncCheckedAt, setLastSyncCheckedAtState] = useState(getLastSyncCheckedAt);

  useEffect(() => {
    let active = true;
    void loadEncryptedFinanceBundle().then((b) => {
      if (active) setHasCachedEncryptedFinance(Boolean(b));
    });
    return () => {
      active = false;
    };
  }, []);

  const wipeFinanceFromRam = useCallback(() => {
    setDecryptedFinance(null);
  }, []);

  const resetSyncCacheState = useCallback(() => {
    clearSyncDbEtag();
    setLastSyncCheckedAt(null);
    setLastSyncCheckedAtState('');
    setDecryptedFinance(null);
    setHasCachedEncryptedFinance(false);
  }, []);

  const decryptCachedFinance = useCallback(async (password: string) => {
    const cached = await loadEncryptedFinanceBundle();
    if (!cached) {
      setHasCachedEncryptedFinance(false);
      return false;
    }
    const payload = await decryptFinanceEnvelope(cached.financeBundle, password);
    setDecryptedFinance(payload);
    setHasCachedEncryptedFinance(true);
    return true;
  }, []);

  const syncWithSession = useCallback(
    async (
      targetSession: AuthSession,
      adminPassword?: string,
      options?: { silent?: boolean },
    ): Promise<SyncRunOutcome> => {
      const serverUrl = getSyncServerUrl();
      if (!serverUrl || !targetSession.token) return 'skipped';
      if (inFlightRef.current) return 'skipped';

      const silent = Boolean(options?.silent);
      inFlightRef.current = true;
      if (!silent) setSyncing(true);

      try {
        const cachedEtag = hasLocalDb ? getSyncDbEtag() : '';
        const dbRes = await downloadSanitizedDb(
          serverUrl,
          targetSession.token,
          cachedEtag || undefined,
        );
        const nowIso = new Date().toISOString();

        if (dbRes.status === 'not_modified') {
          if (dbRes.etag) setSyncDbEtag(dbRes.etag);
          setLastSyncCheckedAt(nowIso);
          setLastSyncCheckedAtState(nowIso);

          if (!silent) {
            if (targetSession.role !== 'Admin') {
              await saveEncryptedFinanceBundle(null);
              setDecryptedFinance(null);
              setHasCachedEncryptedFinance(false);
            } else if (adminPassword && !decryptedFinance) {
              const cachedOk = await decryptCachedFinance(adminPassword).catch(() => false);
              if (!cachedOk) {
                const bundleRecord = await fetchEncryptedFinanceBundle(
                  serverUrl,
                  targetSession.token,
                  adminPassword,
                );
                await saveEncryptedFinanceBundle(bundleRecord);
                setHasCachedEncryptedFinance(true);
                const payload = await decryptFinanceEnvelope(
                  bundleRecord.financeBundle,
                  adminPassword,
                );
                setDecryptedFinance(payload);
              }
            }
            onToast(alreadyUpToDateMsg);
          }
          return 'not_modified';
        }

        const imported = await importDbBytes(
          dbRes.bytes,
          'SmartTVStore_companion.db',
          { silent },
        );
        if (!imported) return 'skipped';

        if (dbRes.etag) {
          setSyncDbEtag(dbRes.etag);
        } else {
          clearSyncDbEtag();
        }
        setLastSyncCheckedAt(nowIso);
        setLastSyncCheckedAtState(nowIso);

        if (targetSession.role !== 'Admin') {
          await saveEncryptedFinanceBundle(null);
          setDecryptedFinance(null);
          setHasCachedEncryptedFinance(false);
        } else if (adminPassword && !silent) {
          const bundleRecord = await fetchEncryptedFinanceBundle(
            serverUrl,
            targetSession.token,
            adminPassword,
          );
          await saveEncryptedFinanceBundle(bundleRecord);
          setHasCachedEncryptedFinance(true);
          const payload = await decryptFinanceEnvelope(
            bundleRecord.financeBundle,
            adminPassword,
          );
          setDecryptedFinance(payload);
        }

        onToast(silent ? autoSyncUpdatedMsg : syncSuccessMsg);
        return 'synced';
      } catch (err) {
        if (!silent) {
          const msg =
            err instanceof SyncApiError
              ? lang === 'ar'
                ? err.messageAr
                : err.messageEn
              : err instanceof Error
                ? err.message
                : 'Sync failed';
          onToast(msg);
        }
        throw err;
      } finally {
        inFlightRef.current = false;
        if (!silent) setSyncing(false);
      }
    },
    [
      alreadyUpToDateMsg,
      autoSyncUpdatedMsg,
      decryptCachedFinance,
      decryptedFinance,
      hasLocalDb,
      importDbBytes,
      lang,
      onToast,
      syncSuccessMsg,
    ],
  );

  return {
    syncing,
    lastSyncCheckedAt,
    decryptedFinance,
    hasCachedEncryptedFinance,
    setHasCachedEncryptedFinance,
    wipeFinanceFromRam,
    resetSyncCacheState,
    decryptCachedFinance,
    syncWithSession,
  };
}
