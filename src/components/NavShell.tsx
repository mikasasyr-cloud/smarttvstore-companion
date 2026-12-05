import { BookOpen, Lock, Package, Settings, Tv, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AuthSession } from '../db/types';
import { useI18n } from '../i18n';
import { formatUserRole } from '../i18n/labels';

export type NavTab = 'inventory' | 'tvs' | 'finance' | 'guide' | 'settings';

interface NavShellProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  session: AuthSession;
  storeName: string;
}

export function NavShell({ activeTab, onChangeTab, session, storeName }: NavShellProps) {
  const { t } = useI18n();
  const isAdmin = session.role === 'Admin';
  const showFinanceLock = isAdmin && session.isPrivacyLocked;

  const items: { id: NavTab; icon: ReactNode; label: string; badgeLock?: boolean }[] = [
    { id: 'inventory', icon: <Package size={20} />, label: t.navInventory },
    { id: 'tvs', icon: <Tv size={20} />, label: t.navTvsPanels },
    ...(isAdmin
      ? [
          {
            id: 'finance' as const,
            icon: <Wallet size={20} />,
            label: t.navFinance,
            badgeLock: showFinanceLock,
          },
        ]
      : []),
    { id: 'guide', icon: <BookOpen size={20} />, label: t.navGuide },
    { id: 'settings', icon: <Settings size={20} />, label: t.navSettings },
  ];

  const renderButtons = (list: typeof items) =>
    list.map((item) => (
      <button
        key={item.id}
        type="button"
        className={`nav-item-btn ${activeTab === item.id ? 'active' : ''}`}
        onClick={() => onChangeTab(item.id)}
      >
        <span className="nav-icon-wrap" aria-hidden="true">
          {item.icon}
          {item.badgeLock && (
            <span className="nav-lock-dot">
              <Lock size={10} />
            </span>
          )}
        </span>
        <span className="nav-label">{item.label}</span>
      </button>
    ));

  const mainItems = items.filter((i) => i.id !== 'settings');
  const settingsItem = items.filter((i) => i.id === 'settings');

  return (
    <>
      <aside className="side-rail" aria-label="Main navigation">
        <div className="stack-md">
          <div className="rail-brand">
            <img
              src="./icons/icon-192.png"
              alt="SmartTVStore"
              style={{ width: '2.25rem', height: '2.25rem', borderRadius: '0.5rem' }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', overflowWrap: 'anywhere' }}>
                {storeName}
              </div>
              <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                {session.userName} · {formatUserRole(session.role, t)}
              </div>
            </div>
          </div>

          <div className="rail-nav-group">{renderButtons(mainItems)}</div>
        </div>

        <div className="rail-nav-group">{renderButtons(settingsItem)}</div>
      </aside>

      <nav className="bottom-nav" aria-label="Bottom navigation">
        {renderButtons(items)}
      </nav>
    </>
  );
}
