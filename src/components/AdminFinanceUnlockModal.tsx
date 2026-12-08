import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { useVisualViewportModal } from '../utils/visualViewport';

interface AdminFinanceUnlockModalProps {
  open: boolean;
  title: string;
  description: string;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmitPassword: (password: string) => Promise<void>;
}

export function AdminFinanceUnlockModal({
  open,
  title,
  description,
  submitting,
  errorMessage,
  onClose,
  onSubmitPassword,
}: AdminFinanceUnlockModalProps) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const { keyboardOffset, maxSheetHeight } = useVisualViewportModal(open);

  useEffect(() => {
    if (!open) {
      setPassword('');
      setShowPass(false);
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : undefined}
      onClick={onClose}
    >
      <div
        className="modal-sheet stack-md"
        style={maxSheetHeight ? { maxHeight: `${maxSheetHeight}px` } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drag-handle" aria-hidden="true" />
        <div className="row-between">
          <h2 className="text-primary-title row-wrap" style={{ gap: '0.45rem' }}>
            <Lock size={18} style={{ color: 'var(--accent)' }} />
            <span>{title}</span>
          </h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <p className="text-muted" style={{ margin: 0 }}>
          {description}
        </p>

        {errorMessage && (
          <div className="badge badge-danger" style={{ whiteSpace: 'normal', padding: '0.5rem 0.75rem' }}>
            {errorMessage}
          </div>
        )}

        <form
          className="stack-md"
          onSubmit={(e) => {
            e.preventDefault();
            if (!password || submitting) return;
            void onSubmitPassword(password);
          }}
        >
          <div style={{ position: 'relative' }}>
            <input
              type={showPass ? 'text' : 'password'}
              className="input"
              style={{ paddingInlineEnd: '2.75rem' }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.passwordPlaceholder}
              autoFocus
            />
            <button
              type="button"
              aria-label={showPass ? 'Hide' : 'Show'}
              onClick={() => setShowPass((v) => !v)}
              style={{
                position: 'absolute',
                insetInlineEnd: '0.35rem',
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                padding: '0.4rem',
                color: 'var(--text-secondary)',
                display: 'inline-flex',
              }}
            >
              {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <div className="row-between">
            <button type="button" className="btn btn-sm" onClick={onClose}>
              {t.pinCancel}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || !password}
            >
              {submitting ? t.signingInBtn : t.confirmBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
