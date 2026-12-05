import { useI18n } from '../i18n';

export type NavTab = 'inventory' | 'tvs' | 'finance' | 'guide' | 'settings';

interface NavShellProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  isUnlocked: boolean;
}

export function NavShell({ activeTab, onChangeTab, isUnlocked }: NavShellProps) {
  const { t } = useI18n();

  const items: { id: NavTab; icon: string; label: string }[] = [
    { id: 'inventory', icon: '📦', label: t.navInventory },
    { id: 'tvs', icon: '📺', label: t.navTvsPanels },
    {
      id: 'finance',
      icon: isUnlocked ? '💰' : '🔒',
      label: t.navFinance,
    },
    { id: 'guide', icon: '📘', label: t.navGuide },
    { id: 'settings', icon: '⚙️', label: t.navSettings },
  ];

  const renderButtons = () =>
    items.map((item) => (
      <button
        key={item.id}
        type="button"
        className={`nav-item-btn ${activeTab === item.id ? 'active' : ''}`}
        onClick={() => onChangeTab(item.id)}
      >
        <span className="nav-icon" aria-hidden="true">
          {item.icon}
        </span>
        <span className="nav-label">{item.label}</span>
      </button>
    ));

  return (
    <>
      <aside className="side-rail" aria-label="Main navigation">
        {renderButtons()}
      </aside>
      <nav className="bottom-nav" aria-label="Bottom navigation">
        {renderButtons()}
      </nav>
    </>
  );
}
