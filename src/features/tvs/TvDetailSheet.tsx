import type { Database } from 'sql.js';
import { TvDetailContent } from './TvDetailContent';

interface TvDetailSheetProps {
  db: Database;
  tvId: string | null;
  canViewCost: boolean;
  onClose: () => void;
  onCopy: (text: string) => void;
  onSelectPart: (productId1: string) => void;
  onSelectPanel: (panelId1: string) => void;
}

export function TvDetailSheet({
  db,
  tvId,
  canViewCost,
  onClose,
  onCopy,
  onSelectPart,
  onSelectPanel,
}: TvDetailSheetProps) {
  if (!tvId) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="drag-handle" aria-hidden="true" />
        <TvDetailContent
          db={db}
          tvId={tvId}
          canViewCost={canViewCost}
          showCloseButton
          onClose={onClose}
          onCopy={onCopy}
          onSelectPart={onSelectPart}
          onSelectPanel={onSelectPanel}
        />
      </div>
    </div>
  );
}
