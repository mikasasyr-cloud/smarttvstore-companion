import { CheckCircle2, RefreshCw, Server, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { Ltr } from '../../components/Ltr';
import { useI18n } from '../../i18n';
import { pingSyncServer, SyncApiError } from '../../sync/syncClient';
import { getSyncServerUrl, setSyncServerUrl } from '../../sync/syncConfig';

interface ServerSyncCardProps {
  hasActiveToken: boolean;
  syncing: boolean;
  onSyncNow: () => void;
  onRequireServerLogin: () => void;
}

export function ServerSyncCard({
  hasActiveToken,
  syncing,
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
          type="url"
          dir="ltr"
          className="input mono-code"
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            setSyncServerUrl(e.target.value);
          }}
          placeholder="http://192.168.1.50:5085"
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
    </div>
  );
}
