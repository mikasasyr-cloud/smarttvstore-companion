import { useCallback, useEffect, useState } from 'react';
import type { AuthSession } from '../db/types';
import { getAutoLockOnBackground } from '../security/pinStore';
import { loadAuthSession, saveAuthSession } from '../security/sessionStore';

export function useAppSessionState(
  onSessionCleared: () => void,
  onSessionRevoked?: () => void,
) {
  const [session, setSession] = useState<AuthSession | null>(() => loadAuthSession());

  const updateSession = useCallback(
    (next: AuthSession | null) => {
      setSession(next);
      saveAuthSession(next);
      if (!next) onSessionCleared();
    },
    [onSessionCleared],
  );

  useEffect(() => {
    function handleVisibility() {
      if (
        document.visibilityState === 'hidden' &&
        getAutoLockOnBackground() &&
        session?.role === 'Admin' &&
        !session.isPrivacyLocked
      ) {
        updateSession({ ...session, isPrivacyLocked: true });
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [session, updateSession]);

  useEffect(() => {
    function handleUnauthorized() {
      setSession(null);
      saveAuthSession(null);
      onSessionCleared();
      onSessionRevoked?.();
    }
    window.addEventListener('stvs:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('stvs:unauthorized', handleUnauthorized);
  }, [onSessionCleared, onSessionRevoked]);

  return { session, updateSession };
}
