import { RefreshCw } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n';
import { getDbFileInputAccept } from '../utils/filePicker';

interface PullToRefreshBarProps {
  onSelectDbFile: (file: File) => void;
  children: ReactNode;
}

export function PullToRefreshBar({ onSelectDbFile, children }: PullToRefreshBarProps) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const startYRef = useRef<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  return (
    <div
      onTouchStart={(e) => {
        if (window.scrollY <= 2) {
          startYRef.current = e.touches[0]?.clientY ?? null;
        } else {
          startYRef.current = null;
        }
      }}
      onTouchMove={(e) => {
        if (startYRef.current === null) return;
        const currY = e.touches[0]?.clientY ?? 0;
        if (currY - startYRef.current > 65) {
          setRevealed(true);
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
          <span style={{ fontWeight: 600 }}>{t.pullToRefreshHint}</span>
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => fileRef.current?.click()}
            >
              <RefreshCw size={15} />
              <span>{t.updateDbBtn}</span>
            </button>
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
