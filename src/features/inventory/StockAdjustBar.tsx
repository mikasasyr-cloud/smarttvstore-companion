import { Edit3, Minus, Plus, WifiOff } from 'lucide-react';
import { useState } from 'react';
import type { UserRoleKind } from '../../db/types';
import { useI18n } from '../../i18n';
import { adjustPartStockOnServer, SyncApiError } from '../../sync/syncClient';

export function canUserSeeStockAdjust(role: UserRoleKind): boolean {
  return role === 'Admin' || role === 'Operator';
}

interface StockAdjustBarProps {
  partId: string;
  currentQty: number;
  userRole: UserRoleKind;
  serverUrl: string;
  authToken?: string;
  onStockAdjusted: (partId: string, newQuantity: number) => Promise<void>;
}

export function StockAdjustBar({
  partId,
  currentQty,
  userRole,
  serverUrl,
  authToken,
  onStockAdjusted,
}: StockAdjustBarProps) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [deltaInput, setDeltaInput] = useState('-1');
  const [reasonInput, setReasonInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!canUserSeeStockAdjust(userRole)) return null;

  const isConnected = Boolean(serverUrl && authToken);
  if (!isConnected) {
    return (
      <div
        className="card row-wrap text-muted"
        style={{ padding: '0.6rem 0.75rem', background: 'var(--bg-surface)', gap: '0.45rem' }}
      >
        <WifiOff size={15} />
        <span>{t.adjustOfflineHint}</span>
      </div>
    );
  }

  async function submitDelta(delta: number, customReason?: string) {
    if (busy || !authToken || !Number.isInteger(delta) || delta === 0) return;
    if (currentQty + delta < 0) {
      setErrorMsg(t.negativeQtyError);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const reason = (customReason ?? '').trim() || t.defaultAdjustReason;
      const res = await adjustPartStockOnServer(serverUrl, authToken, {
        partId,
        delta,
        reason,
      });
      await onStockAdjusted(res.partId, res.newQuantity);
      setShowCustom(false);
      setReasonInput('');
    } catch (err) {
      if (err instanceof SyncApiError) {
        setErrorMsg(lang === 'ar' ? err.messageAr : err.messageEn);
      } else {
        setErrorMsg(err instanceof Error ? err.message : t.serverUnreachableLabel);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card stack-sm" style={{ padding: '0.7rem 0.85rem', background: 'var(--bg-surface)' }}>
      <div className="row-between">
        <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>{t.stockAdjustTitle}</span>
        <div className="row-wrap">
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy || currentQty < 1}
            onClick={() => void submitDelta(-1)}
          >
            <Minus size={15} />
            <bdi dir="ltr">1</bdi>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={busy}
            onClick={() => void submitDelta(1)}
          >
            <Plus size={15} />
            <bdi dir="ltr">1</bdi>
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => {
              setShowCustom((v) => !v);
              setErrorMsg(null);
            }}
          >
            <Edit3 size={14} />
            <span>{t.customAdjustBtn}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="badge badge-danger" style={{ whiteSpace: 'normal', padding: '0.45rem 0.65rem' }}>
          {errorMsg}
        </div>
      )}

      {showCustom && (
        <form
          className="stack-sm"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = Number.parseInt(deltaInput, 10);
            if (!Number.isInteger(parsed) || parsed === 0) {
              setErrorMsg(t.invalidDeltaError);
              return;
            }
            void submitDelta(parsed, reasonInput);
          }}
        >
          <div className="search-row">
            <input
              type="number"
              dir="ltr"
              className="input mono-code"
              style={{ maxWidth: '7rem' }}
              value={deltaInput}
              onChange={(e) => {
                setDeltaInput(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="-1"
            />
            <input
              type="text"
              dir="auto"
              className="input"
              value={reasonInput}
              onChange={(e) => setReasonInput(e.target.value)}
              placeholder={t.adjustReasonPlaceholder}
              maxLength={120}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? t.syncingBtn : t.confirmBtn}
          </button>
        </form>
      )}
    </div>
  );
}
