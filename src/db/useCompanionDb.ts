import type { Database } from 'sql.js';
import { useCallback, useEffect, useState } from 'react';
import { updateLocalPartQuantity } from './queries/inventory';
import {
  extractDbCounts,
  InvalidDatabaseError,
  openDatabaseFromBytes,
} from './sqliteEngine';
import {
  clearDbFromIndexedDb,
  loadDbFromIndexedDb,
  saveDbToIndexedDb,
} from './storage';
import { clearSyncDbEtag, setLastSyncCheckedAt } from '../sync/syncConfig';
import type { DbMetadata } from './types';

export function useCompanionDb(
  invalidDbFallbackMsg: string,
  onToast: (msg: string) => void,
) {
  const [db, setDb] = useState<Database | null>(null);
  const [metadata, setMetadata] = useState<DbMetadata | null>(null);
  const [dbRevision, setDbRevision] = useState(0);
  const [loadingDb, setLoadingDb] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const stored = await loadDbFromIndexedDb();
        if (stored && active) {
          const opened = await openDatabaseFromBytes(stored.bytes);
          if (active) {
            setDb(opened);
            setMetadata(stored.metadata);
            setDbRevision((r) => r + 1);
          } else {
            opened.close();
          }
        }
      } catch {
        // Ignore stale cached DB and fall back to import screen
      } finally {
        if (active) setLoadingDb(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const importDbBytes = useCallback(
    async (bytes: Uint8Array, fileName: string, options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoadingDb(true);
        setDbError(null);
      }
      try {
        const opened = await openDatabaseFromBytes(bytes);
        const counts = extractDbCounts(opened);
        const nextMeta: DbMetadata = {
          fileName,
          fileSizeBytes: bytes.byteLength,
          importedAtIso: new Date().toISOString(),
          ...counts,
        };
        await saveDbToIndexedDb({ bytes, metadata: nextMeta });
        setDb((prev) => {
          prev?.close();
          return opened;
        });
        setMetadata(nextMeta);
        setDbRevision((r) => r + 1);
        return true;
      } catch (err) {
        if (!silent) {
          const detail = err instanceof Error ? err.message : String(err);
          const msg =
            err instanceof InvalidDatabaseError
              ? err.message
              : `${invalidDbFallbackMsg} (${detail})`;
          setDbError(msg);
          onToast(msg);
        }
        return false;
      } finally {
        if (!silent) {
          setLoadingDb(false);
        }
      }
    },
    [invalidDbFallbackMsg, onToast],
  );

  const selectDbFile = useCallback(
    async (file: File) => {
      const buffer = await file.arrayBuffer();
      await importDbBytes(new Uint8Array(buffer), file.name);
    },
    [importDbBytes],
  );

  const applyStockQuantityUpdate = useCallback(
    async (productId1: string, newQuantity: number) => {
      if (!db || !metadata) return;
      updateLocalPartQuantity(db, productId1, newQuantity);
      const updatedBytes = db.export();
      const nextMeta: DbMetadata = {
        ...metadata,
        fileSizeBytes: updatedBytes.byteLength,
      };
      await saveDbToIndexedDb({ bytes: updatedBytes, metadata: nextMeta });
      setMetadata(nextMeta);
      setDbRevision((r) => r + 1);
    },
    [db, metadata],
  );

  const clearDb = useCallback(async () => {
    await clearDbFromIndexedDb();
    clearSyncDbEtag();
    setLastSyncCheckedAt(null);
    setDb((prev) => {
      prev?.close();
      return null;
    });
    setMetadata(null);
    setDbRevision((r) => r + 1);
  }, []);

  return {
    db,
    metadata,
    dbRevision,
    loadingDb,
    dbError,
    importDbBytes,
    selectDbFile,
    applyStockQuantityUpdate,
    clearDb,
  };
}
