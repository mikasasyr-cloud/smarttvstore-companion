import { ArrowDownCircle, ArrowUpCircle, Minus, Plus, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { UserRoleKind } from '../../db/types';
import { useI18n } from '../../i18n';
import { useSyncBlocker } from '../../sync/syncBlockers';
import { adjustPartStockOnServer, SyncApiError } from '../../sync/syncClient';
import {
  canUserSeeStockAdjust,
  formatStockAdjustReason,
  getPresetsForMode,
  type StockAdjustMode,
} from './stockAdjustReasons';

export { canUserSeeStockAdjust };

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
  const [mode, setMode] = useState<StockAdjustMode>('deduct');
  const [amount, setAmount] = useState(1);
  const [selectedPresetId, setSelectedPresetId] = useState(getPresetsForMode('deduct')[0].id);
  const [noteInput, setNoteInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [formFocused, setFormFocused] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canSee = canUserSeeStockAdjust(userRole);
  const isConnected = Boolean(serverUrl && authToken);
  const isActivelyEditing =
    canSee && isConnected && (busy || formFocused || amount !== 1 || noteInput.trim().length > 0);
  useSyncBlocker(isActivelyEditing);

  useEffect(() => {
    setMode('deduct');
    setAmount(1);
    setSelectedPresetId(getPresetsForMode('deduct')[0].id);
    setNoteInput('');
    setFormFocused(false);
    setErrorMsg(null);
  }, [partId]);

  if (!canSee) return null;

  if (!isConnected) {
    return (
      <div
        className="card row-wrap text-muted"
        style={{ padding: '0.65rem 0.8rem', background: 'var(--bg-surface)', gap: '0.45rem' }}
      >
        <WifiOff size={15} />
        <span>{t.adjustOfflineHint}</span>
      </div>
    );
  }

  const presets = getPresetsForMode(mode);
  const activePreset = presets.find((p) => p.id === selectedPresetId) ?? presets[0];
  const validAmount = Number.isInteger(amount) && amount >= 1 ? amount : 1;
  const delta = mode === 'deduct' ? -validAmount : validAmount;
  const resultingQty = currentQty + delta;
  const isNegativeResult = resultingQty < 0;
  const isZeroWarning = mode === 'deduct' && resultingQty === 0;
  const arrow = lang === 'ar' ? '←' : '→';
  const transitionText = `${currentQty} ${arrow} ${resultingQty}`;

  function handleModeChange(nextMode: StockAdjustMode) {
    setMode(nextMode);
    setSelectedPresetId(getPresetsForMode(nextMode)[0].id);
    setErrorMsg(null);
  }

  async function handleConfirm() {
    if (busy || !authToken || isNegativeResult) {
      if (isNegativeResult) setErrorMsg(t.negativeQtyError);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const reason = formatStockAdjustReason(activePreset.canonicalAr, noteInput);
      const res = await adjustPartStockOnServer(serverUrl, authToken, {
        partId,
        delta,
        reason,
      });
      await onStockAdjusted(res.partId, res.newQuantity);
      setAmount(1);
      setNoteInput('');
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
    <div
      className="card stock-adjust-card stack-sm"
      onFocusCapture={() => setFormFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setFormFocused(false);
        }
      }}
    >
      <div className="segmented">
        <button
          type="button"
          className={`segmented-btn row-wrap ${mode === 'deduct' ? 'active' : ''}`}
          style={{ justifyContent: 'center', gap: '0.35rem' }}
          onClick={() => handleModeChange('deduct')}
        >
          <ArrowDownCircle size={15} />
          <span>{t.adjustModeDeduct}</span>
        </button>
        <button
          type="button"
          className={`segmented-btn row-wrap ${mode === 'add' ? 'active' : ''}`}
          style={{ justifyContent: 'center', gap: '0.35rem' }}
          onClick={() => handleModeChange('add')}
        >
          <ArrowUpCircle size={15} />
          <span>{t.adjustModeAdd}</span>
        </button>
      </div>

      <div className="stock-stepper-row">
        <div className="stock-stepper">
          <button
            type="button"
            className="btn btn-sm stepper-btn"
            aria-label="-"
            disabled={busy || validAmount <= 1}
            onClick={() => {
              setAmount((v) => Math.max(1, v - 1));
              setErrorMsg(null);
            }}
          >
            <Minus size={15} />
          </button>
          <input
            type="number"
            min={1}
            step={1}
            dir="ltr"
            className="stepper-input mono-code"
            value={amount}
            onChange={(e) => {
              const parsed = Number.parseInt(e.target.value, 10);
              setAmount(Number.isFinite(parsed) && parsed >= 1 ? parsed : 1);
              setErrorMsg(null);
            }}
          />
          <button
            type="button"
            className="btn btn-sm stepper-btn"
            aria-label="+"
            disabled={busy}
            onClick={() => {
              setAmount((v) => v + 1);
              setErrorMsg(null);
            }}
          >
            <Plus size={15} />
          </button>
        </div>

        <div
          className={`stock-preview-line ${
            isNegativeResult || isZeroWarning ? 'qty-out' : mode === 'add' ? 'qty-in-stock' : ''
          }`}
        >
          <span>
            {t.adjustPreviewLabel}: <bdi dir="ltr">{transitionText}</bdi>
          </span>
          {isZeroWarning && <span> · {t.adjustWillOutWarning}</span>}
          {isNegativeResult && <span> · {t.negativeQtyError}</span>}
        </div>
      </div>

      <div className="reason-pills-wrap">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`chip reason-pill ${activePreset.id === preset.id ? 'active' : ''}`}
            disabled={busy}
            onClick={() => setSelectedPresetId(preset.id)}
          >
            {lang === 'ar' ? preset.canonicalAr : preset.labelEn}
          </button>
        ))}
      </div>

      <input
        type="text"
        dir="auto"
        className="input"
        style={{ minHeight: '2.4rem', fontSize: '0.86rem' }}
        value={noteInput}
        onChange={(e) => setNoteInput(e.target.value)}
        placeholder={t.adjustNotePlaceholder}
        maxLength={120}
      />

      {errorMsg && (
        <div className="badge badge-danger" style={{ whiteSpace: 'normal', padding: '0.45rem 0.65rem' }}>
          {errorMsg}
        </div>
      )}

      <div className="stock-adjust-confirm-wrap">
        <button
          type="button"
          className={`btn stock-confirm-btn ${
            mode === 'add' ? 'stock-confirm-add' : 'stock-confirm-deduct'
          }`}
          disabled={busy || isNegativeResult}
          onClick={() => void handleConfirm()}
        >
          {busy
            ? t.syncingBtn
            : `${mode === 'add' ? t.confirmAddPrefix : t.confirmDeductPrefix} · ${transitionText}`}
        </button>
      </div>
    </div>
  );
}
