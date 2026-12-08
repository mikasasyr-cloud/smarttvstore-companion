import type { Database } from 'sql.js';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, KeyRound, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { verifyAdminPasswordForDelete } from '../../security/passwordVerifier';
import { useSyncBlocker } from '../../sync/syncBlockers';
import { useVisualViewportModal } from '../../utils/visualViewport';

interface ConfirmDeleteDbModalProps {
  open: boolean;
  db: Database;
  adminUserName: string;
  onClose: () => void;
  onConfirmDelete: () => void;
}

export function ConfirmDeleteDbModal({
  open,
  db,
  adminUserName,
  onClose,
  onConfirmDelete,
}: ConfirmDeleteDbModalProps) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { keyboardOffset, maxSheetHeight } = useVisualViewportModal(open);

  useSyncBlocker(open);

  if (!open) return null;

  function handleClose() {
    setPassword('');
    setVerified(false);
    setErrorMsg(null);
    onClose();
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (verifying) return;
    setVerifying(true);
    setErrorMsg(null);
    try {
      const ok = await verifyAdminPasswordForDelete(db, adminUserName, password);
      if (!ok) {
        setVerified(false);
        setErrorMsg(t.wrongAdminPasswordError);
        return;
      }
      setVerified(true);
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : undefined}
      onClick={handleClose}
    >
      <div
        className="modal-sheet stack-md"
        style={maxSheetHeight ? { maxHeight: `${maxSheetHeight}px` } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between">
          <div className="row-wrap" style={{ gap: '0.45rem', color: 'var(--danger-text)' }}>
            <AlertTriangle size={18} />
            <h2 className="text-primary-title">{t.removeDbBtn}</h2>
          </div>
          <button type="button" className="btn btn-sm" aria-label={t.closeLabel} onClick={handleClose}>
            <X size={16} />
          </button>
        </div>

        <p className="text-muted" style={{ margin: 0 }}>{t.removeDbConfirm}</p>

        <form className="stack-sm" onSubmit={(e) => void handleVerify(e)}>
          <label className="text-muted" htmlFor="confirm-delete-admin-pw">
            {t.deleteDbPasswordPrompt}
          </label>
          <div style={{ position: 'relative' }}>
            <input
              id="confirm-delete-admin-pw"
              type={showPass ? 'text' : 'password'}
              className="input"
              style={{ paddingInlineEnd: '2.75rem' }}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setVerified(false);
                setErrorMsg(null);
              }}
              placeholder={t.passwordPlaceholder}
              autoFocus
            />
            <button
              type="button"
              className="btn btn-sm"
              style={{
                position: 'absolute',
                insetInlineEnd: '0.35rem',
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
              }}
              onClick={() => setShowPass((v) => !v)}
            >
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <button type="submit" className="btn btn-sm" disabled={verifying || !password.trim()}>
            <KeyRound size={15} />
            <span>{verifying ? t.signingInBtn : t.verifyPasswordBtn}</span>
          </button>
        </form>

        {errorMsg && (
          <div className="badge badge-danger" style={{ whiteSpace: 'normal', padding: '0.5rem 0.7rem' }}>
            {errorMsg}
          </div>
        )}

        {verified && (
          <div className="badge badge-success" style={{ padding: '0.5rem 0.7rem' }}>
            <CheckCircle2 size={15} />
            <span>{t.passwordVerifiedLabel}</span>
          </div>
        )}

        <div className="row-between">
          <button type="button" className="btn" onClick={handleClose}>
            {t.pinCancel}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={!verified}
            onClick={() => {
              if (!verified) return;
              handleClose();
              onConfirmDelete();
            }}
          >
            <Trash2 size={16} />
            <span>{t.confirmDeleteFinalBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
