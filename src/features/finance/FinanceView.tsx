import type { Database } from 'sql.js';
import { Lock, ShieldAlert, Unlock } from 'lucide-react';
import { useState } from 'react';
import { PullToRefreshBar } from '../../components/PullToRefreshBar';
import { useI18n } from '../../i18n';
import { FinanceCashboxesSubView } from './FinanceCashboxesSubView';
import { FinanceOrdersSubView } from './FinanceOrdersSubView';
import { FinancePartiesSubView } from './FinancePartiesSubView';

type FinanceTab = 'cashboxes' | 'parties' | 'orders';

interface FinanceViewProps {
  db: Database;
  isAdmin: boolean;
  isPrivacyLocked: boolean;
  ordersExpiryDays: number;
  onRequestUnlock: () => void;
  onSelectDbFile: (file: File) => void;
}

export function FinanceView({
  db,
  isAdmin,
  isPrivacyLocked,
  ordersExpiryDays,
  onRequestUnlock,
  onSelectDbFile,
}: FinanceViewProps) {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<FinanceTab>('cashboxes');

  if (!isAdmin) {
    return (
      <div className="card stack-md" style={{ textAlign: 'center', padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--danger-text)' }}>
          <ShieldAlert size={36} />
        </div>
        <h2 className="text-primary-title">{t.financeLockedTitle}</h2>
        <p className="text-muted" style={{ margin: 0 }}>
          {t.operatorRestrictedDesc}
        </p>
      </div>
    );
  }

  if (isPrivacyLocked) {
    return (
      <div className="card stack-md" style={{ textAlign: 'center', padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--accent)' }}>
          <Lock size={36} />
        </div>
        <h2 className="text-primary-title">{t.financeLockedTitle}</h2>
        <p className="text-muted" style={{ margin: 0 }}>
          {t.financeLockedDesc}
        </p>
        <button
          type="button"
          className="btn btn-primary"
          style={{ alignSelf: 'center', minWidth: '12.5rem' }}
          onClick={onRequestUnlock}
        >
          <Unlock size={18} />
          <span>{t.unlockOwner}</span>
        </button>
      </div>
    );
  }

  return (
    <PullToRefreshBar onSelectDbFile={onSelectDbFile}>
      <div className="stack-md">
        <div className="card">
          <div className="segmented">
            <button
              type="button"
              className={`segmented-btn ${subTab === 'cashboxes' ? 'active' : ''}`}
              onClick={() => setSubTab('cashboxes')}
            >
              {t.tabCashboxes}
            </button>
            <button
              type="button"
              className={`segmented-btn ${subTab === 'parties' ? 'active' : ''}`}
              onClick={() => setSubTab('parties')}
            >
              {t.tabParties}
            </button>
            <button
              type="button"
              className={`segmented-btn ${subTab === 'orders' ? 'active' : ''}`}
              onClick={() => setSubTab('orders')}
            >
              {t.tabOrders}
            </button>
          </div>
        </div>

        {subTab === 'cashboxes' && <FinanceCashboxesSubView db={db} />}
        {subTab === 'parties' && <FinancePartiesSubView db={db} />}
        {subTab === 'orders' && <FinanceOrdersSubView db={db} expiryDays={ordersExpiryDays} />}
      </div>
    </PullToRefreshBar>
  );
}
