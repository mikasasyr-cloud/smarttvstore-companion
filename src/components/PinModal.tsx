import { Lock, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import {
  getPinLockoutState,
  recordFailedPinAttempt,
  resetPinLockout,
  verifyOwnerPin,
} from '../security/pinStore';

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
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [lockout, setLockout] = useState(() => getPinLockoutState());

  useEffect(() => {
    if (!open) {
      setDigits('');
      setError(false);
      setChecking(false);
      setKeyboardOffset(0);
      return;
    }

    setLockout(getPinLockoutState());
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);

    const vv = window.visualViewport;
    const updateOffset = () => {
      if (!vv) return;
      const offset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(offset);
    };
    updateOffset();
    vv?.addEventListener('resize', updateOffset);
    vv?.addEventListener('scroll', updateOffset);

    return () => {
      clearTimeout(focusTimer);
      vv?.removeEventListener('resize', updateOffset);
      vv?.removeEventListener('scroll', updateOffset);
    };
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
      style={{ paddingBottom: `${keyboardOffset}px` }}
      onClick={onClose}
    >
      <div
        className={`modal-sheet stack-md ${error ? 'shake' : ''}`}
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
