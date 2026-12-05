import { useCallback, useEffect, useState } from 'react';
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
import { getSyncServerUrl } from './syncConfig';
import type { CompanionFinancePayload } from './types';

interface UseServerSyncParams {
  importDbBytes: (bytes: Uint8Array, fileName: string) => Promise<boolean>;
  lang: Lang;
  onToast: (msg: string) => void;
  syncSuccessMsg: string;
}

export function useServerSync({
  importDbBytes,
  lang,
  onToast,
  syncSuccessMsg,
}: UseServerSyncParams) {
  const [syncing, setSyncing] = useState(false);
  const [decryptedFinance, setDecryptedFinance] =
    useState<CompanionFinancePayload | null>(null);
  const [hasCachedEncryptedFinance, setHasCachedEncryptedFinance] = useState(false);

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
    async (targetSession: AuthSession, adminPassword?: string) => {
      const serverUrl = getSyncServerUrl();
      if (!serverUrl || !targetSession.token) return false;

      setSyncing(true);
      try {
        const dbBytes = await downloadSanitizedDb(serverUrl, targetSession.token);
        const imported = await importDbBytes(dbBytes, 'SmartTVStore_companion.db');
        if (!imported) return false;

        if (targetSession.role !== 'Admin') {
          await saveEncryptedFinanceBundle(null);
          setDecryptedFinance(null);
          setHasCachedEncryptedFinance(false);
        } else if (adminPassword) {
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

        onToast(syncSuccessMsg);
        return true;
      } catch (err) {
        const msg =
          err instanceof SyncApiError
            ? lang === 'ar'
              ? err.messageAr
              : err.messageEn
            : err instanceof Error
              ? err.message
              : 'Sync failed';
        onToast(msg);
        throw err;
      } finally {
        setSyncing(false);
      }
    },
    [importDbBytes, lang, onToast, syncSuccessMsg],
  );

  return {
    syncing,
    decryptedFinance,
    hasCachedEncryptedFinance,
    setHasCachedEncryptedFinance,
    wipeFinanceFromRam,
    decryptCachedFinance,
    syncWithSession,
  };
}
