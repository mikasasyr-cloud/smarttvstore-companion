import type { Database } from 'sql.js';
import type { AuthSession, DbMetadata, StoreSettingsProfile, UserRoleKind } from '../db/types';
import { LoginScreen } from './LoginScreen';
import { WelcomeEmptyState } from './WelcomeEmptyState';

interface AppEntryGateProps {
  db: Database | null;
  metadata: DbMetadata | null;
  profile: StoreSettingsProfile | null;
  session: AuthSession | null;
  serverConnectFlow: boolean;
  loadingDb: boolean;
  dbError: string | null;
  storeName: string;
  onSetServerConnectFlow: (open: boolean) => void;
  onSelectFile: (file: File) => void;
  onOnlineLoginSuccess: (nextSession: AuthSession, password: string) => Promise<void>;
  onOfflineLoginSuccess: (userName: string, role: UserRoleKind, password: string) => Promise<void>;
}

export function AppEntryGate({
  db,
  metadata,
  profile,
  session,
  serverConnectFlow,
  loadingDb,
  dbError,
  storeName,
  onSetServerConnectFlow,
  onSelectFile,
  onOnlineLoginSuccess,
  onOfflineLoginSuccess,
}: AppEntryGateProps) {
  if ((!db || !metadata || !profile) && !serverConnectFlow) {
    return (
      <WelcomeEmptyState
        loading={loadingDb}
        errorMessage={dbError}
        onSelectFile={onSelectFile}
        onConnectServer={() => onSetServerConnectFlow(true)}
      />
    );
  }

  if (!session || !db || !metadata || !profile) {
    return (
      <LoginScreen
        db={db}
        storeName={storeName}
        onBackToWelcome={!db ? () => onSetServerConnectFlow(false) : undefined}
        onOnlineLoginSuccess={onOnlineLoginSuccess}
        onOfflineLoginSuccess={onOfflineLoginSuccess}
        onSelectDbFile={onSelectFile}
      />
    );
  }

  return null;
}
