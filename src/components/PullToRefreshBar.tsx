import { RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { getDbFileInputAccept } from '../utils/filePicker';

interface PullToRefreshBarProps {
  onSelectDbFile: (file: File) => void;
  canServerSync?: boolean;
  syncing?: boolean;
  onTriggerSync?: () => void;
  children: ReactNode;
}

export function PullToRefreshBar({
  onSelectDbFile,
  canServerSync = false,
  syncing = false,
  onTriggerSync,
  children,
}: PullToRefreshBarProps) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (syncing) setRevealed(false);
  }, [syncing]);

  useEffect(() => {
    if (!revealed) return;
    function handleScrollReset() {
      if (window.scrollY > 12) {
        setRevealed(false);
      }
    }
    window.addEventListener('scroll', handleScrollReset, { passive: true });
    const timer = window.setTimeout(() => setRevealed(false), 5000);
    return () => {
      window.removeEventListener('scroll', handleScrollReset);
      window.clearTimeout(timer);
    };
  }, [revealed]);

  return (
    <div
      onFocusCapture={() => {
        if (revealed) setRevealed(false);
      }}
      onInputCapture={() => {
        if (revealed) setRevealed(false);
      }}
      onTouchStart={(e) => {
        const target = e.target as HTMLElement | null;
        if (
          target?.closest('input, textarea, select, .chip-scroll, .modal-sheet') ||
          window.scrollY > 2
        ) {
          startYRef.current = null;
          return;
        }
        startYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchMove={(e) => {
        if (startYRef.current === null || window.scrollY > 2) return;
        const currY = e.touches[0]?.clientY ?? 0;
        if (currY - startYRef.current > 85) {
          setRevealed(true);
          startYRef.current = null;
        }
      }}
      onTouchEnd={() => {
        startYRef.current = null;
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept={getDbFileInputAccept()}
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          setRevealed(false);
          if (file) onSelectDbFile(file);
        }}
      />

      {revealed && (
        <div
          className="card row-between"
          style={{
            marginBottom: '0.75rem',
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <span style={{ fontWeight: 600 }}>
            {canServerSync ? t.pullToSyncHint : t.pullToRefreshHint}
          </span>
          <div className="row-wrap">
            {canServerSync && onTriggerSync ? (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={syncing}
                onClick={() => {
                  setRevealed(false);
                  onTriggerSync();
                }}
              >
                <RefreshCw size={15} />
                <span>{syncing ? t.syncingBtn : t.syncNowBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setRevealed(false);
                  fileRef.current?.click();
                }}
              >
                <RefreshCw size={15} />
                <span>{t.updateDbBtn}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setRevealed(false)}
            >
              {t.closeLabel}
            </button>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
