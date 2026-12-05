import { Download, Smartphone } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useInstallPrompt } from '../../utils/installPrompt';

export function InstallAppCard() {
  const { t } = useI18n();
  const { isStandalone, canPromptInstall, triggerInstall } = useInstallPrompt();

  if (isStandalone) return null;

  return (
    <div className="card stack-sm" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
      <strong className="row-wrap" style={{ gap: '0.45rem' }}>
        <Smartphone size={18} style={{ color: 'var(--accent)' }} />
        <span>{t.installCardTitle}</span>
      </strong>
      {canPromptInstall && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => void triggerInstall()}
        >
          <Download size={17} />
          <span>{t.installNowBtn}</span>
        </button>
      )}
      <div className="stack-sm" style={{ fontSize: '0.86rem' }}>
        <div>• {t.installGuideBrowser}</div>
        <div>• {t.installGuideSafari}</div>
      </div>
    </div>
  );
}
