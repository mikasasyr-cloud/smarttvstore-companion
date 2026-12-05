import type { Database } from 'sql.js';
import { PartDetailContent } from './PartDetailContent';

interface PartDetailSheetProps {
  db: Database;
  productId1: string | null;
  canViewCost: boolean;
  onClose: () => void;
  onCopy: (text: string) => void;
  onSelectTv: (tvId: string) => void;
}

export function PartDetailSheet({
  db,
  productId1,
  canViewCost,
  onClose,
  onCopy,
  onSelectTv,
}: PartDetailSheetProps) {
  if (!productId1) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="drag-handle" aria-hidden="true" />
        <PartDetailContent
          db={db}
          productId1={productId1}
          canViewCost={canViewCost}
          showCloseButton
          onClose={onClose}
          onCopy={onCopy}
          onSelectTv={onSelectTv}
        />
      </div>
    </div>
  );
}
