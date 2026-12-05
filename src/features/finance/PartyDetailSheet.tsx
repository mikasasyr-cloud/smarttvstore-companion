import type { Database } from 'sql.js';
import type { CompanionFinancePayload } from '../../sync/types';
import { PartyDetailContent } from './PartyDetailContent';

interface PartyDetailSheetProps {
  db: Database;
  partyId: number | null;
  decryptedFinance: CompanionFinancePayload | null;
  onClose: () => void;
}

export function PartyDetailSheet({
  db,
  partyId,
  decryptedFinance,
  onClose,
}: PartyDetailSheetProps) {
  if (partyId === null) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="drag-handle" aria-hidden="true" />
        <PartyDetailContent
          db={db}
          partyId={partyId}
          decryptedFinance={decryptedFinance}
          showCloseButton
          onClose={onClose}
        />
      </div>
    </div>
  );
}
