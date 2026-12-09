import { CheckCircle2, RefreshCw, Server, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { useI18n } from '../../i18n';
import { formatRelativeTime } from '../../i18n/labels';
import { pingSyncServer, SyncApiError } from '../../sync/syncClient';
import {
  AUTO_SYNC_INTERVAL_OPTIONS,
  getSyncServerUrl,
  setAutoSyncEnabled,
  setAutoSyncIntervalSec,
  setSyncServerUrl,
  type AutoSyncIntervalSec,
} from '../../sync/syncConfig';

interface ServerSyncCardProps {
  hasActiveToken: boolean;
  syncing: boolean;
  lastSyncIso: string;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: AutoSyncIntervalSec;
  onChangeAutoSync: (enabled: boolean, intervalSec: AutoSyncIntervalSec) => void;
  onSyncNow: () => void;
  onRequireServerLogin: () => void;
}

export function ServerSyncCard({
  hasActiveToken,
  syncing,
  lastSyncIso,
  autoSyncEnabled,
  autoSyncIntervalSec,
  onChangeAutoSync,
  onSyncNow,
  onRequireServerLogin,
}: ServerSyncCardProps) {
  const { t, lang } = useI18n();
  const [urlInput, setUrlInput] = useState(getSyncServerUrl);
  const [testing, setTesting] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const lastCheckLabel = lastSyncIso
    ? formatRelativeTime(lastSyncIso, t)
    : t.autoSyncNeverChecked;

  async function handleTestConnection() {
    const saved = setSyncServerUrl(urlInput);
    setUrlInput(saved);
    setTesting(true);
    setPingResult(null);
    try {
      const res = await pingSyncServer(saved);
      const dbTime = res.dbLastModifiedUtc ? res.dbLastModifiedUtc.replace('T', ' ').slice(0, 19) : '—';
      setPingResult({
        ok: true,
        message: `${t.serverConnectedLabel} (v${res.version} · ${dbTime})`,
      });
    } catch (err) {
      const msg =
        err instanceof SyncApiError
          ? lang === 'ar'
            ? err.messageAr
            : err.messageEn
          : t.serverUnreachableLabel;
      setPingResult({ ok: false, message: msg });
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="card stack-sm" style={{ borderColor: 'var(--accent-border)' }}>
      <h2 className="text-primary-title row-wrap" style={{ gap: '0.45rem' }}>
        <Server size={18} style={{ color: 'var(--accent)' }} />
        <span>{t.serverSyncTitle}</span>
      </h2>

      <div className="stack-sm">
        <label className="text-muted" htmlFor="sync-server-url-input">
          {t.serverUrlLabel}
        </label>
        <input
          id="sync-server-url-input"
          type="text"
          inputMode="url"
          dir="ltr"
          className="input mono-code"
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            setSyncServerUrl(e.target.value);
          }}
          placeholder="https://store.tailnet.ts.net"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>

      {pingResult && (
        <div
          className={`badge ${pingResult.ok ? 'badge-success' : 'badge-danger'}`}
          style={{ whiteSpace: 'normal', padding: '0.5rem 0.75rem' }}
        >
          {pingResult.ok ? <CheckCircle2 size={15} /> : <WifiOff size={15} />}
          <span>
            <Ltr>{pingResult.message}</Ltr>
          </span>
        </div>
      )}

      <div className="row-wrap">
        <button
          type="button"
          className="btn btn-sm"
          disabled={testing || !urlInput.trim()}
          onClick={() => void handleTestConnection()}
        >
          <Wifi size={15} />
          <span>{testing ? t.testingConnectionBtn : t.testConnectionBtn}</span>
        </button>

        {hasActiveToken ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={syncing || !urlInput.trim()}
            onClick={() => {
              setSyncServerUrl(urlInput);
              onSyncNow();
            }}
          >
            <RefreshCw size={15} />
            <span>{syncing ? t.syncingBtn : t.syncNowBtn}</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!urlInput.trim()}
            onClick={() => {
              setSyncServerUrl(urlInput);
              onRequireServerLogin();
            }}
          >
            <RefreshCw size={15} />
            <span>{t.serverSignInToSyncBtn}</span>
          </button>
        )}
      </div>

      <div
        className="stack-sm"
        style={{
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.65rem',
          marginTop: '0.2rem',
        }}
      >
        <label className="row-between" style={{ cursor: 'pointer', gap: '0.75rem' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>{t.autoSyncLabel}</div>
            <div className="text-muted">{t.autoSyncDesc}</div>
          </div>
          <input
            type="checkbox"
            checked={autoSyncEnabled}
            style={{ width: '1.35rem', height: '1.35rem', flexShrink: 0 }}
            onChange={(e) => {
              const next = e.target.checked;
              setAutoSyncEnabled(next);
              onChangeAutoSync(next, autoSyncIntervalSec);
            }}
          />
        </label>

        <div className="row-between" style={{ gap: '0.5rem' }}>
          <span className="text-muted">{t.autoSyncIntervalLabel}</span>
          <div className="row-wrap" style={{ gap: '0.35rem' }}>
            {AUTO_SYNC_INTERVAL_OPTIONS.map((sec) => (
              <button
                key={sec}
                type="button"
                className={`chip reason-pill ${
                  autoSyncEnabled && autoSyncIntervalSec === sec ? 'active' : ''
                }`}
                onClick={() => {
                  setAutoSyncEnabled(true);
                  setAutoSyncIntervalSec(sec);
                  onChangeAutoSync(true, sec);
                }}
              >
                <Ltr>{sec}s</Ltr>
              </button>
            ))}
            <button
              type="button"
              className={`chip reason-pill ${!autoSyncEnabled ? 'active' : ''}`}
              onClick={() => {
                setAutoSyncEnabled(false);
                onChangeAutoSync(false, autoSyncIntervalSec);
              }}
            >
              {t.autoSyncOffOption}
            </button>
          </div>
        </div>

        <div className="text-muted" style={{ fontSize: '0.78rem' }}>
          {t.autoSyncLastCheckLabel}: {lastCheckLabel}
        </div>
      </div>
    </div>
  );
}
