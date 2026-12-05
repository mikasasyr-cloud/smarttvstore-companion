import { useI18n } from '../../i18n';
import { useInstallPrompt } from '../../utils/installPrompt';

export function InstallAppCard() {
  const { t } = useI18n();
  const { isStandalone, canPromptInstall, triggerInstall } = useInstallPrompt();

  if (isStandalone) return null;

  return (
    <div className="card stack-sm" style={{ background: 'var(--accent-soft)' }}>
      <strong>📲 {t.installCardTitle}</strong>
      {canPromptInstall && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void triggerInstall()}
        >
          ⬇️ {t.installNowBtn}
        </button>
      )}
      <div className="stack-sm" style={{ fontSize: '0.86rem' }}>
        <div>• {t.installGuideBrowser}</div>
        <div>• {t.installGuideSafari}</div>
      </div>
    </div>
  );
}
