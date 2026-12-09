import { Database as DbIcon, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n';
import type { SessionRevokedNotice } from '../security/sessionStore';

interface LoginStatusBannersProps {
  revokedNotice: SessionRevokedNotice | null;
  errorMsg: string | null;
  canFallbackOffline: boolean;
  submitting: boolean;
  onContinueOffline: () => void;
}

export function LoginStatusBanners({
  revokedNotice,
  errorMsg,
  canFallbackOffline,
  submitting,
  onContinueOffline,
}: LoginStatusBannersProps) {
  const { t, lang } = useI18n();
  const revokedText = revokedNotice
    ? lang === 'ar'
      ? revokedNotice.messageAr
      : revokedNotice.messageEn
    : null;

  return (
    <>
      {revokedText && !errorMsg && (
        <div
          className="badge badge-warning"
          role="status"
          style={{ padding: '0.75rem', whiteSpace: 'normal', lineHeight: 1.5 }}
        >
          <ShieldAlert size={16} style={{ flexShrink: 0 }} />
          <span>{revokedText}</span>
        </div>
      )}

      {errorMsg && (
        <div className="stack-sm">
          <div
            className="badge badge-danger"
            role="alert"
            style={{ padding: '0.75rem', whiteSpace: 'normal', lineHeight: 1.5 }}
          >
            <ShieldAlert size={16} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>

          {canFallbackOffline && (
            <button
              type="button"
              className="btn btn-sm"
              disabled={submitting}
              onClick={onContinueOffline}
            >
              <DbIcon size={15} />
              <span>{t.continueOfflineCachedBtn}</span>
            </button>
          )}
        </div>
      )}
    </>
  );
}
