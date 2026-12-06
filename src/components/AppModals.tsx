import { AdminFinanceUnlockModal } from './AdminFinanceUnlockModal';
import { PinModal } from './PinModal';
import type { NavTab } from './NavShell';
import type { AuthSession } from '../db/types';
import { useI18n } from '../i18n';

interface AppModalsProps {
  session: AuthSession;
  pinModalOpen: boolean;
  pendingTabAfterUnlock: NavTab | null;
  financeModalMode: 'sync' | 'decrypt' | null;
  financeModalErr: string | null;
  syncing: boolean;
  onClosePin: () => void;
  onUnlockedPin: (tab: NavTab | null) => void;
  onSwitchToPasswordLogin: () => void;
  onCloseFinanceModal: () => void;
  onSubmitFinancePassword: (password: string) => Promise<void>;
}

export function AppModals({
  session,
  pinModalOpen,
  pendingTabAfterUnlock,
  financeModalMode,
  financeModalErr,
  syncing,
  onClosePin,
  onUnlockedPin,
  onSwitchToPasswordLogin,
  onCloseFinanceModal,
  onSubmitFinancePassword,
}: AppModalsProps) {
  const { t } = useI18n();

  return (
    <>
      <PinModal
        open={pinModalOpen}
        onClose={onClosePin}
        onUnlocked={() => onUnlockedPin(pendingTabAfterUnlock)}
        onSwitchToPasswordLogin={() => {
          void session;
          onSwitchToPasswordLogin();
        }}
      />

      <AdminFinanceUnlockModal
        open={financeModalMode !== null}
        title={financeModalMode === 'sync' ? t.syncNowBtn : t.decryptFinanceTitle}
        description={
          financeModalMode === 'sync' ? t.adminSyncPasswordDesc : t.decryptFinanceDesc
        }
        submitting={syncing}
        errorMessage={financeModalErr}
        onClose={onCloseFinanceModal}
        onSubmitPassword={onSubmitFinancePassword}
      />
    </>
  );
}
