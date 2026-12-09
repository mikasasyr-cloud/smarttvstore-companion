import { AdminFinanceUnlockModal } from './AdminFinanceUnlockModal';
import { PinModal } from './PinModal';
import type { NavTab } from './NavShell';
import type { AuthSession } from '../db/types';
import { useI18n } from '../i18n';

export type FinanceModalMode = 'sync' | 'decrypt' | 'unlockAndDecrypt' | 'costs' | null;

interface AppModalsProps {
  session: AuthSession;
  pinModalOpen: boolean;
  pendingTabAfterUnlock: NavTab | null;
  financeModalMode: FinanceModalMode;
  financeModalErr: string | null;
  submittingFinance: boolean;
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
  submittingFinance,
  onClosePin,
  onUnlockedPin,
  onSwitchToPasswordLogin,
  onCloseFinanceModal,
  onSubmitFinancePassword,
}: AppModalsProps) {
  const { t } = useI18n();
  const financeTitle =
    financeModalMode === 'sync'
      ? t.syncNowBtn
      : financeModalMode === 'costs'
        ? t.unlockCostsTitle
        : financeModalMode === 'unlockAndDecrypt'
          ? t.unlockAndDecryptTitle
          : t.decryptFinanceTitle;
  const financeDesc =
    financeModalMode === 'sync'
      ? t.adminSyncPasswordDesc
      : financeModalMode === 'costs'
        ? t.unlockCostsDesc
        : financeModalMode === 'unlockAndDecrypt'
          ? t.unlockAndDecryptDesc
          : t.decryptFinanceDesc;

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
        title={financeTitle}
        description={financeDesc}
        submitting={submittingFinance}
        errorMessage={financeModalErr}
        onClose={onCloseFinanceModal}
        onSubmitPassword={onSubmitFinancePassword}
      />
    </>
  );
}
