import type { Database } from 'sql.js';
import { useState } from 'react';
import { useI18n } from '../../i18n';
import { FinanceCashboxesSubView } from './FinanceCashboxesSubView';
import { FinanceOrdersSubView } from './FinanceOrdersSubView';
import { FinancePartiesSubView } from './FinancePartiesSubView';

type FinanceTab = 'cashboxes' | 'parties' | 'orders';

interface FinanceViewProps {
  db: Database;
  isUnlocked: boolean;
  ordersExpiryDays: number;
  onRequestUnlock: () => void;
}

export function FinanceView({
  db,
  isUnlocked,
  ordersExpiryDays,
  onRequestUnlock,
}: FinanceViewProps) {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState<FinanceTab>('cashboxes');

  if (!isUnlocked) {
    return (
      <div className="card stack-md" style={{ textAlign: 'center', padding: 28 }}>
        <div style={{ fontSize: '2.5rem' }}>🔒</div>
        <h2 className="text-primary-title">{t.financeLockedTitle}</h2>
        <p className="text-muted" style={{ margin: 0 }}>
          {t.financeLockedDesc}
        </p>
        <button
          type="button"
          className="btn btn-primary"
          style={{ alignSelf: 'center', minWidth: 200 }}
          onClick={onRequestUnlock}
        >
          🔓 {t.unlockOwner}
        </button>
      </div>
    );
  }

  return (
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
  );
}
