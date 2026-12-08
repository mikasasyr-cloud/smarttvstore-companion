import { Lock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import {
  getPinLockoutState,
  recordFailedPinAttempt,
  resetPinLockout,
  verifyOwnerPin,
} from '../security/pinStore';
import { useVisualViewportModal } from '../utils/visualViewport';

interface PinModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  onSwitchToPasswordLogin: () => void;
}

export function PinModal({
  open,
  onClose,
  onUnlocked,
  onSwitchToPasswordLogin,
}: PinModalProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [digits, setDigits] = useState('');
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [lockout, setLockout] = useState(() => getPinLockoutState());
  const { keyboardOffset, maxSheetHeight } = useVisualViewportModal(open);

  useEffect(() => {
    if (!open) {
      setDigits('');
      setError(false);
      setChecking(false);
      return;
    }

    setLockout(getPinLockoutState());
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    return () => clearTimeout(focusTimer);
  }, [open]);

  useEffect(() => {
    if (!open || !lockout.isLockedOut) return;
    const interval = setInterval(() => {
      setLockout(getPinLockoutState());
    }, 1000);
    return () => clearInterval(interval);
  }, [open, lockout.isLockedOut]);

  if (!open) return null;

  async function handlePinChange(rawValue: string) {
    if (checking || lockout.isLockedOut) return;
    const cleaned = rawValue.replace(/\D/g, '').slice(0, 4);
    setDigits(cleaned);
    setError(false);

    if (cleaned.length === 4) {
      setChecking(true);
      const ok = await verifyOwnerPin(cleaned);
      setChecking(false);
      if (ok) {
        resetPinLockout();
        setDigits('');
        onUnlocked();
      } else {
        const nextLock = recordFailedPinAttempt();
        setLockout(nextLock);
        setError(true);
        setTimeout(() => {
          setDigits('');
          inputRef.current?.focus();
        }, 320);
      }
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : undefined}
      onClick={onClose}
    >
      <div
        className={`modal-sheet stack-md ${error ? 'shake' : ''}`}
        style={maxSheetHeight ? { maxHeight: `${maxSheetHeight}px` } : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (!lockout.isLockedOut) inputRef.current?.focus();
        }}
      >
        <div className="drag-handle" aria-hidden="true" />

        <div className="row-between">
          <h2 className="text-primary-title row-wrap" style={{ gap: '0.45rem' }}>
            <Lock size={18} />
            <span>{t.pinModalTitle}</span>
          </h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            <X size={16} />
            <span>{t.pinCancel}</span>
          </button>
        </div>

        <p className="text-muted" style={{ margin: 0 }}>
          {t.pinModalHint}
        </p>

        <div
          className="pin-dots"
          aria-label="PIN"
          onClick={() => !lockout.isLockedOut && inputRef.current?.focus()}
        >
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`pin-dot ${i < digits.length ? 'filled' : ''}`} />
          ))}
        </div>

        <input
          ref={inputRef}
          type="tel"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          maxLength={4}
          disabled={lockout.isLockedOut}
          value={digits}
          onChange={(e) => void handlePinChange(e.target.value)}
          aria-label={t.pinModalTitle}
          style={{
            position: 'absolute',
            opacity: 0,
            width: 1,
            height: 1,
            pointerEvents: 'none',
          }}
        />

        {lockout.isLockedOut ? (
          <div className="badge badge-danger" style={{ alignSelf: 'center', padding: '0.5rem 0.85rem' }}>
            {t.pinLockoutCountdown}{' '}
            <bdi dir="ltr">{lockout.remainingSeconds}s</bdi>
          </div>
        ) : (
          error && (
            <div className="badge badge-danger" style={{ alignSelf: 'center' }}>
              {t.pinWrong}
            </div>
          )
        )}

        <button
          type="button"
          className="btn btn-sm"
          style={{ alignSelf: 'center', borderStyle: 'dashed' }}
          onClick={onSwitchToPasswordLogin}
        >
          {t.pinUsePasswordLink}
        </button>
      </div>
    </div>
  );
}
