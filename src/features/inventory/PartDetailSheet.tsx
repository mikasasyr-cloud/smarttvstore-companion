import type { Database } from 'sql.js';
import type { UserRoleKind } from '../../db/types';
import { useSyncBlocker } from '../../sync/syncBlockers';
import { PartDetailContent } from './PartDetailContent';
import { canUserSeeStockAdjust } from './stockAdjustReasons';

interface PartDetailSheetProps {
  db: Database;
  dbRevision: number;
  productId1: string | null;
  searchQuery?: string;
  canViewCost: boolean;
  userRole: UserRoleKind;
  serverUrl: string;
  authToken?: string;
  decryptedPartCosts: Record<string, number> | null;
  onRequestUnlockCosts?: () => void;
  onClose: () => void;
  onCopy: (text: string) => void;
  onSelectTv: (tvId: string) => void;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
}

export function PartDetailSheet({
  db,
  dbRevision,
  productId1,
  searchQuery,
  canViewCost,
  userRole,
  serverUrl,
  authToken,
  decryptedPartCosts,
  onRequestUnlockCosts,
  onClose,
  onCopy,
  onSelectTv,
  onStockAdjusted,
}: PartDetailSheetProps) {
  useSyncBlocker(Boolean(productId1 && canUserSeeStockAdjust(userRole)));
  if (!productId1) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="drag-handle" aria-hidden="true" />
        <PartDetailContent
          db={db}
          dbRevision={dbRevision}
          productId1={productId1}
          searchQuery={searchQuery}
          canViewCost={canViewCost}
          userRole={userRole}
          serverUrl={serverUrl}
          authToken={authToken}
          decryptedPartCosts={decryptedPartCosts}
          onRequestUnlockCosts={onRequestUnlockCosts}
          showCloseButton
          onClose={onClose}
          onCopy={onCopy}
          onSelectTv={onSelectTv}
          onStockAdjusted={onStockAdjusted}
        />
      </div>
    </div>
  );
}
