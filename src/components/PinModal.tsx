import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { verifyOwnerPin } from '../security/pinStore';

interface PinModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

export function PinModal({ open, onClose, onUnlocked }: PinModalProps) {
  const { t } = useI18n();
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!open) {
      setDigits('');
      setError(false);
      setChecking(false);
    }
  }, [open]);

  if (!open) return null;

  async function handleDigit(d: string) {
    if (checking || digits.length >= 4) return;
    const next = digits + d;
    setDigits(next);
    setError(false);

    if (next.length === 4) {
      setChecking(true);
      const ok = await verifyOwnerPin(next);
      setChecking(false);
      if (ok) {
        setDigits('');
        onUnlocked();
      } else {
        setError(true);
        setTimeout(() => setDigits(''), 350);
      }
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div
        className={`modal-sheet stack-md ${error ? 'shake' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between">
          <h2 className="text-primary-title">🔒 {t.pinModalTitle}</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            {t.pinCancel}
          </button>
        </div>

        <p className="text-muted" style={{ margin: 0 }}>
          {t.pinModalHint}
        </p>

        <div className="pin-dots" aria-label="PIN">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`pin-dot ${i < digits.length ? 'filled' : ''}`} />
          ))}
        </div>

        {error && (
          <div className="badge badge-danger" style={{ alignSelf: 'center' }}>
            {t.pinWrong}
          </div>
        )}

        <div className="pin-pad-grid">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              className="pin-key"
              onClick={() => void handleDigit(d)}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            className="pin-key"
            style={{ fontSize: '0.9rem' }}
            onClick={() => {
              setDigits('');
              setError(false);
            }}
          >
            {t.pinClear}
          </button>
          <button
            type="button"
            className="pin-key"
            onClick={() => void handleDigit('0')}
          >
            0
          </button>
          <button
            type="button"
            className="pin-key"
            aria-label="Backspace"
            onClick={() => {
              setDigits((prev) => prev.slice(0, -1));
              setError(false);
            }}
          >
            ⌫
          </button>
        </div>
      </div>
    </div>
  );
}
