import type { Database } from 'sql.js';
import { GuideView } from '../features/guide/GuideView';
import { FinanceView } from '../features/finance/FinanceView';
import { InventoryView } from '../features/inventory/InventoryView';
import { SettingsView } from '../features/settings/SettingsView';
import { TvsPanelsView } from '../features/tvs/TvsPanelsView';
import type { AuthSession, DbMetadata, StoreSettingsProfile } from '../db/types';
import type { AutoSyncIntervalSec } from '../sync/syncConfig';
import type { CompanionFinancePayload } from '../sync/types';
import type { NavTab } from './NavShell';

interface AppWorkspaceProps {
  activeTab: NavTab;
  db: Database;
  dbRevision: number;
  metadata: DbMetadata;
  profile: StoreSettingsProfile;
  session: AuthSession;
  serverUrl: string;
  canServerSync: boolean;
  syncing: boolean;
  lastSyncIso: string;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: AutoSyncIntervalSec;
  decryptedFinance: CompanionFinancePayload | null;
  decryptedCostsOnly: Record<string, number> | null;
  hasCachedEncryptedFinance: boolean;
  hasCachedEncryptedCosts: boolean;
  jumpTvId: string | null;
  jumpPartId: string | null;
  onClearJumpTv: () => void;
  onClearJumpPart: () => void;
  onJumpToTv: (tvId: string) => void;
  onJumpToPart: (productId1: string) => void;
  onCopy: (text: string) => void;
  onChangeAutoSync: (enabled: boolean, intervalSec: AutoSyncIntervalSec) => void;
  onTriggerSync: () => void;
  onSelectDbFile: (file: File) => void;
  onStockAdjusted: (partId: string, newQty: number) => Promise<void>;
  onRequestUnlock: () => void;
  onRequestDecryptFinance: () => void;
  onRequestUnlockCosts: () => void;
  onLockNow: () => void;
  onSignOut: () => void;
  onClearDb: () => void;
}

export function AppWorkspace({
  activeTab,
  db,
  dbRevision,
  metadata,
  profile,
  session,
  serverUrl,
  canServerSync,
  syncing,
  lastSyncIso,
  autoSyncEnabled,
  autoSyncIntervalSec,
  decryptedFinance,
  decryptedCostsOnly,
  hasCachedEncryptedFinance,
  hasCachedEncryptedCosts,
  jumpTvId,
  jumpPartId,
  onClearJumpTv,
  onClearJumpPart,
  onJumpToTv,
  onJumpToPart,
  onCopy,
  onChangeAutoSync,
  onTriggerSync,
  onSelectDbFile,
  onStockAdjusted,
  onRequestUnlock,
  onRequestDecryptFinance,
  onRequestUnlockCosts,
  onLockNow,
  onSignOut,
  onClearDb,
}: AppWorkspaceProps) {
  const isAdmin = session.role === 'Admin';
  const canViewCost = isAdmin && !session.isPrivacyLocked;
  const decryptedPartCosts = decryptedFinance?.partCosts ?? decryptedCostsOnly;
  const canUnlockCosts =
    canViewCost &&
    !decryptedPartCosts &&
    (canServerSync || hasCachedEncryptedCosts || hasCachedEncryptedFinance);

  if (activeTab === 'inventory') {
    return (
      <InventoryView
        db={db}
        dbRevision={dbRevision}
        canViewCost={canViewCost}
        userRole={session.role}
        serverUrl={serverUrl}
        authToken={session.token}
        decryptedPartCosts={decryptedPartCosts}
        canServerSync={canServerSync}
        syncing={syncing}
        lastSyncIso={lastSyncIso}
        initialPartId={jumpPartId}
        onClearInitialPart={onClearJumpPart}
        onTriggerSync={onTriggerSync}
        onCopy={onCopy}
        onJumpToTv={onJumpToTv}
        onSelectDbFile={onSelectDbFile}
        onStockAdjusted={onStockAdjusted}
        onRequestUnlockCosts={canUnlockCosts ? onRequestUnlockCosts : undefined}
      />
    );
  }

  if (activeTab === 'tvs') {
    return (
      <TvsPanelsView
        db={db}
        dbRevision={dbRevision}
        canServerSync={canServerSync}
        syncing={syncing}
        onTriggerSync={onTriggerSync}
        initialTvId={jumpTvId}
        onClearInitialTv={onClearJumpTv}
        onCopy={onCopy}
        onJumpToPart={onJumpToPart}
        onSelectDbFile={onSelectDbFile}
      />
    );
  }

  if (activeTab === 'finance') {
    return (
      <FinanceView
        db={db}
        isAdmin={isAdmin}
        isPrivacyLocked={session.isPrivacyLocked}
        ordersExpiryDays={profile.ordersExpiryDays}
        decryptedFinance={decryptedFinance}
        hasCachedEncryptedFinance={hasCachedEncryptedFinance}
        canServerSync={canServerSync}
        syncing={syncing}
        onTriggerSync={onTriggerSync}
        onRequestUnlock={onRequestUnlock}
        onRequestDecryptFinance={onRequestDecryptFinance}
        onSelectDbFile={onSelectDbFile}
      />
    );
  }

  if (activeTab === 'guide') {
    return (
      <GuideView
        db={db}
        canServerSync={canServerSync}
        syncing={syncing}
        onTriggerSync={onTriggerSync}
        onSelectDbFile={onSelectDbFile}
      />
    );
  }

  return (
    <SettingsView
      db={db}
      metadata={metadata}
      profile={profile}
      session={session}
      syncing={syncing}
      lastSyncIso={lastSyncIso}
      autoSyncEnabled={autoSyncEnabled}
      autoSyncIntervalSec={autoSyncIntervalSec}
      onChangeAutoSync={onChangeAutoSync}
      onSyncNow={onTriggerSync}
      onRequestUnlock={onRequestUnlock}
      onLockNow={onLockNow}
      onSignOut={onSignOut}
      onSelectDbFile={onSelectDbFile}
      onClearDb={onClearDb}
    />
  );
}
