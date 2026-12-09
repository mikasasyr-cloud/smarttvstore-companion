import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadEncryptedCostsBundle,
  saveEncryptedCostsBundle,
  saveEncryptedFinanceBundle,
} from '../db/storage';
import type { AuthSession } from '../db/types';
import { decryptCostsEnvelope } from './financeCrypto';
import { fetchEncryptedCostsBundle } from './syncClient';
import { getSyncServerUrl } from './syncConfig';

export function useCostBundleSync() {
  const costSecretRef = useRef<string | null>(null);
  const [decryptedCostsOnly, setDecryptedCostsOnly] = useState<Record<string, number> | null>(
    null,
  );
  const [hasCachedEncryptedCosts, setHasCachedEncryptedCosts] = useState(false);

  useEffect(() => {
    let active = true;
    void loadEncryptedCostsBundle().then((bundle) => {
      if (active) setHasCachedEncryptedCosts(Boolean(bundle));
    });
    return () => {
      active = false;
    };
  }, []);

  const wipeCostsFromRam = useCallback(() => {
    costSecretRef.current = null;
    setDecryptedCostsOnly(null);
  }, []);

  const clearCachedCostsState = useCallback(async () => {
    costSecretRef.current = null;
    setDecryptedCostsOnly(null);
    setHasCachedEncryptedCosts(false);
    await saveEncryptedCostsBundle(null);
  }, []);

  const purgeRevokedSecrets = useCallback(
    async (
      wipeFinanceFromRam: () => void,
      setHasCachedEncryptedFinance: (v: boolean) => void,
    ) => {
      wipeFinanceFromRam();
      costSecretRef.current = null;
      setDecryptedCostsOnly(null);
      setHasCachedEncryptedCosts(false);
      setHasCachedEncryptedFinance(false);
      await Promise.all([
        saveEncryptedFinanceBundle(null),
        saveEncryptedCostsBundle(null),
      ]);
    },
    [],
  );

  const decryptCachedCosts = useCallback(async (password: string): Promise<boolean> => {
    const cached = await loadEncryptedCostsBundle();
    if (!cached) {
      setHasCachedEncryptedCosts(false);
      return false;
    }
    const partCosts = await decryptCostsEnvelope(cached.costsBundle, password);
    costSecretRef.current = password;
    setDecryptedCostsOnly(partCosts);
    setHasCachedEncryptedCosts(true);
    return true;
  }, []);

  const unlockCostsWithPassword = useCallback(
    async (session: AuthSession, password: string): Promise<boolean> => {
      const serverUrl = getSyncServerUrl();
      if (serverUrl && session.token) {
        const record = await fetchEncryptedCostsBundle(serverUrl, session.token, password);
        await saveEncryptedCostsBundle(record);
        setHasCachedEncryptedCosts(true);
        const partCosts = await decryptCostsEnvelope(record.costsBundle, password);
        costSecretRef.current = password;
        setDecryptedCostsOnly(partCosts);
        return true;
      }
      return decryptCachedCosts(password);
    },
    [decryptCachedCosts],
  );

  const refreshCostsInRam = useCallback(
    async (serverUrl: string, token: string, silent: boolean): Promise<void> => {
      const savedPw = costSecretRef.current;
      if (!savedPw) return;
      try {
        const record = await fetchEncryptedCostsBundle(serverUrl, token, savedPw);
        await saveEncryptedCostsBundle(record);
        setHasCachedEncryptedCosts(true);
        const partCosts = await decryptCostsEnvelope(record.costsBundle, savedPw);
        setDecryptedCostsOnly(partCosts);
      } catch (err) {
        if (!silent) throw err;
      }
    },
    [],
  );

  return {
    decryptedCostsOnly,
    hasCachedEncryptedCosts,
    wipeCostsFromRam,
    clearCachedCostsState,
    purgeRevokedSecrets,
    decryptCachedCosts,
    unlockCostsWithPassword,
    refreshCostsInRam,
  };
}
