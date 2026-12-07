import { useEffect, useId, useState } from 'react';

const activeBlockers = new Set<string>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function hasActiveSyncBlockers(): boolean {
  return activeBlockers.size > 0;
}

export function setSyncBlockerActive(id: string, active: boolean): void {
  const had = activeBlockers.has(id);
  if (active && !had) {
    activeBlockers.add(id);
    notifyListeners();
  } else if (!active && had) {
    activeBlockers.delete(id);
    notifyListeners();
  }
}

export function subscribeSyncBlockers(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSyncBlocker(active: boolean): void {
  const id = useId();
  useEffect(() => {
    setSyncBlockerActive(id, active);
    return () => {
      setSyncBlockerActive(id, false);
    };
  }, [id, active]);
}

export function useHasActiveSyncBlockers(): boolean {
  const [blocked, setBlocked] = useState(hasActiveSyncBlockers);
  useEffect(() => {
    setBlocked(hasActiveSyncBlockers());
    return subscribeSyncBlockers(() => {
      setBlocked(hasActiveSyncBlockers());
    });
  }, []);
  return blocked;
}
