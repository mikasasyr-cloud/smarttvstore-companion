import type { Database } from 'sql.js';
import { useCallback, useEffect, useState } from 'react';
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
import type { DbMetadata } from './types';

export function useCompanionDb(
  invalidDbFallbackMsg: string,
  onToast: (msg: string) => void,
) {
  const [db, setDb] = useState<Database | null>(null);
  const [metadata, setMetadata] = useState<DbMetadata | null>(null);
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

  const selectDbFile = useCallback(
    async (file: File) => {
      setLoadingDb(true);
      setDbError(null);
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const opened = await openDatabaseFromBytes(bytes);
        const counts = extractDbCounts(opened);
        const nextMeta: DbMetadata = {
          fileName: file.name,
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
      } catch (err) {
        const detail = err instanceof Error ? err.message : String(err);
        const msg =
          err instanceof InvalidDatabaseError
            ? err.message
            : `${invalidDbFallbackMsg} (${detail})`;
        setDbError(msg);
        onToast(msg);
      } finally {
        setLoadingDb(false);
      }
    },
    [invalidDbFallbackMsg, onToast],
  );

  const clearDb = useCallback(async () => {
    await clearDbFromIndexedDb();
    setDb((prev) => {
      prev?.close();
      return null;
    });
    setMetadata(null);
  }, []);

  return { db, metadata, loadingDb, dbError, selectDbFile, clearDb };
}
