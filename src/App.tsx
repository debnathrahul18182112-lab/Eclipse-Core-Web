import {
  AlertCircle,
  Check,
  CheckCircle2,
  CloudUpload,
  Code2,
  Copy,
  ExternalLink,
  LayoutGrid,
  Lock,
  RefreshCw,
  Settings,
  Sliders,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {AppControlEditor} from './components/AppControlEditor';
import {AppDirectory} from './components/AppDirectory';
import {BrandMark} from './components/BrandMark';
import {LockScreen} from './components/LockScreen';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {RawJsonPanel} from './components/RawJsonPanel';
import {SettingsPanel} from './components/SettingsPanel';
import {
  COMMIT_MESSAGE_UPDATE,
  createDefaultAppsConfig,
  HIKARI_DECK_LIVE_URL,
} from './data/defaultApps';
import {
  buildRawConfigUrl,
  commitAppsConfig,
  fetchOrCreateAppsConfig,
  GitHubApiError,
  verifyGitHubToken,
} from './services/github';
import {
  clearVault,
  loadCachedConfig,
  loadGitHubSettings,
  loadVault,
  saveCachedConfig,
  saveGitHubSettings,
  saveVault,
} from './services/storage';
import type {
  AppControlProfile,
  AppsConfigSchema,
  GitHubSettings,
  MainTab,
  VaultState,
} from './types/control';

function serializeComparable(config: AppsConfigSchema): string {
  return JSON.stringify(config.apps);
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
  rawUrl?: string;
  commitUrl?: string;
  isConflict?: boolean;
}

export default function App() {
  const [vault, setVault] = useState<VaultState | null>(() => loadVault());
  const [unlocked, setUnlocked] = useState(false);

  const [settings, setSettings] = useState<GitHubSettings>(() => loadGitHubSettings());
  const [githubLogin, setGithubLogin] = useState<string | null>(null);

  // Remote baseline vs local editable draft
  const [remoteConfig, setRemoteConfig] = useState<AppsConfigSchema>(() => {
    const cached = loadCachedConfig();
    return cached.config || createDefaultAppsConfig();
  });
  const [draftConfig, setDraftConfig] = useState<AppsConfigSchema>(() => {
    const cached = loadCachedConfig();
    return cached.config || createDefaultAppsConfig();
  });
  const [fileSha, setFileSha] = useState<string | null>(() => loadCachedConfig().sha);

  const [activeTab, setActiveTab] = useState<MainTab>('apps');
  const [selectedAppId, setSelectedAppId] = useState<string>('akari');

  const [syncing, setSyncing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [copiedRawUrl, setCopiedRawUrl] = useState(false);

  const rawConfigUrl = useMemo(() => buildRawConfigUrl(settings), [settings]);

  const appList = useMemo(() => Object.values(draftConfig.apps), [draftConfig.apps]);

  const selectedApp = useMemo(() => {
    if (draftConfig.apps[selectedAppId]) {
      return draftConfig.apps[selectedAppId];
    }
    return appList[0] || null;
  }, [draftConfig.apps, selectedAppId, appList]);

  const modifiedAppIds = useMemo(() => {
    const set = new Set<string>();
    const allKeys = new Set([
      ...Object.keys(remoteConfig.apps),
      ...Object.keys(draftConfig.apps),
    ]);
    for (const key of allKeys) {
      if (JSON.stringify(remoteConfig.apps[key]) !== JSON.stringify(draftConfig.apps[key])) {
        set.add(key);
      }
    }
    return set;
  }, [remoteConfig.apps, draftConfig.apps]);

  const hasUnsavedChanges = useMemo(
    () => serializeComparable(remoteConfig) !== serializeComparable(draftConfig),
    [remoteConfig, draftConfig],
  );

  // Persist local draft cache for offline resilience
  useEffect(() => {
    saveCachedConfig(draftConfig, fileSha);
  }, [draftConfig, fileSha]);

  const syncFromGitHub = useCallback(
    async (overrideSettings?: GitHubSettings, overrideToken?: string) => {
      const targetSettings = overrideSettings || settings;
      const activeToken = overrideToken !== undefined ? overrideToken : vault?.token || '';

      if (!activeToken.trim()) {
        setGithubLogin(null);
        return;
      }

      setSyncing(true);
      try {
        const [user, result] = await Promise.all([
          verifyGitHubToken(activeToken).catch(() => null),
          fetchOrCreateAppsConfig(targetSettings, activeToken),
        ]);

        if (user) {
          setGithubLogin(user.login);
        }

        setRemoteConfig(result.config);
        setDraftConfig(result.config);
        setFileSha(result.sha);
        saveCachedConfig(result.config, result.sha);

        if (result.autoCreated) {
          setToast({
            type: 'success',
            title: 'Initialized remote-control/apps-config.json',
            detail: `Auto-created default schema for all 8 apps in ${targetSettings.owner}/${targetSettings.controlRepo}.`,
            rawUrl: buildRawConfigUrl(targetSettings),
          });
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to fetch remote config from GitHub.';
        setToast({
          type: 'error',
          title: 'GitHub Sync Failed',
          detail: message,
        });
      } finally {
        setSyncing(false);
      }
    },
    [settings, vault?.token],
  );

  const handleUnlock = (nextVault: VaultState) => {
    saveVault(nextVault);
    setVault(nextVault);
    setUnlocked(true);
    if (!nextVault.sandboxMode && nextVault.token.trim()) {
      void syncFromGitHub(settings, nextVault.token);
    }
  };

  const handleResetVault = () => {
    clearVault();
    setVault(null);
    setUnlocked(false);
    setGithubLogin(null);
    setFileSha(null);
  };

  const handleSaveSettings = (nextSettings: GitHubSettings) => {
    saveGitHubSettings(nextSettings);
    setSettings(nextSettings);
  };

  const handleUpdateVault = (nextVault: VaultState) => {
    saveVault(nextVault);
    setVault(nextVault);
    if (!nextVault.token.trim()) {
      setGithubLogin(null);
    }
  };

  const handleUpdateApp = (updated: AppControlProfile) => {
    setDraftConfig((prev) => ({
      ...prev,
      apps: {
        ...prev.apps,
        [updated.id]: updated,
      },
    }));
  };

  const handleAddApp = (profile: AppControlProfile) => {
    setDraftConfig((prev) => ({
      ...prev,
      apps: {
        ...prev.apps,
        [profile.id]: profile,
      },
    }));
    setSelectedAppId(profile.id);
    setActiveTab('editor');
  };

  const handleDeleteApp = (appId: string) => {
    setDraftConfig((prev) => {
      const nextApps = {...prev.apps};
      delete nextApps[appId];
      return {
        ...prev,
        apps: nextApps,
      };
    });
    const remaining = appList.filter((a) => a.id !== appId);
    if (remaining[0]) {
      setSelectedAppId(remaining[0].id);
    }
    setActiveTab('apps');
  };

  const handlePublishLive = async () => {
    const activeToken = vault?.token.trim() || '';
    if (!activeToken) {
      setToast({
        type: 'info',
        title: 'GitHub Token Required',
        detail: 'Add your GitHub Personal Access Token in Settings to commit live changes.',
      });
      setActiveTab('settings');
      return;
    }

    setPublishing(true);
    try {
      const committed = await commitAppsConfig(
        settings,
        activeToken,
        draftConfig,
        fileSha,
        COMMIT_MESSAGE_UPDATE,
      );
      const syncedConfig: AppsConfigSchema = {
        ...draftConfig,
        updatedAt: new Date().toISOString(),
        updatedBy: 'Eclipse Core',
      };
      setFileSha(committed.sha);
      setRemoteConfig(syncedConfig);
      setDraftConfig(syncedConfig);
      saveCachedConfig(syncedConfig, committed.sha);

      setToast({
        type: 'success',
        title: 'Published Live Changes',
        detail: `Committed "${COMMIT_MESSAGE_UPDATE}" (${committed.commitSha.slice(0, 7)}) to ${settings.owner}/${settings.controlRepo}.`,
        rawUrl: rawConfigUrl,
        commitUrl: committed.htmlUrl,
      });
    } catch (err) {
      const isConflict = err instanceof GitHubApiError && err.status === 409;
      setToast({
        type: 'error',
        title: isConflict ? 'Remote SHA Conflict Detected' : 'Publish Failed',
        detail: isConflict
          ? 'apps-config.json was updated elsewhere on GitHub. Reload latest SHA before publishing.'
          : err instanceof Error
            ? err.message
            : 'Could not commit updated config to GitHub.',
        isConflict,
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyRawUrl = async () => {
    try {
      await navigator.clipboard.writeText(rawConfigUrl);
      setCopiedRawUrl(true);
      setTimeout(() => setCopiedRawUrl(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  if (!unlocked || !vault) {
    return (
      <>
        <OfflineIndicator />
        <LockScreen
          existingVault={vault}
          onUnlock={handleUnlock}
          onResetVault={handleResetVault}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen obsidian-backdrop text-zinc-100 flex">
      <OfflineIndicator />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[272px] lg:fixed lg:inset-y-0 lg:left-0 z-30 glass-bar border-r border-white/[0.08]">
        {/* Brand */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => setActiveTab('apps')}
            className="flex items-center gap-3 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark className="w-7 h-7" />
            <span className="font-display text-base font-semibold tracking-tight text-zinc-100">
              Eclipse Core
            </span>
          </button>
          <button
            type="button"
            onClick={() => setUnlocked(false)}
            title="Lock Eclipse Core"
            aria-label="Lock Eclipse Core"
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Navigation */}
        <div className="p-3 space-y-1 border-b border-white/[0.06]">
          {(
            [
              {id: 'apps', label: 'All Apps', icon: LayoutGrid},
              {id: 'editor', label: 'Visual Editor', icon: Sliders},
              {id: 'json', label: 'Raw JSON', icon: Code2},
              {id: 'settings', label: 'Settings & Vault', icon: Settings},
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-violet-500/15 text-zinc-100 border border-violet-400/30'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-300' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* App Switcher List */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          <div className="px-2 pb-2 flex items-center justify-between text-xs text-zinc-500">
            <span>Apps ({appList.length})</span>
            {modifiedAppIds.size > 0 && (
              <span className="font-mono-tabular text-violet-300">
                {modifiedAppIds.size} edited
              </span>
            )}
          </div>
          <div className="space-y-0.5">
            {appList.map((app) => {
              const isCurrent = activeTab === 'editor' && selectedApp?.id === app.id;
              const isModified = modifiedAppIds.has(app.id);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    setSelectedAppId(app.id);
                    setActiveTab('editor');
                  }}
                  className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-white/[0.08] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="truncate">{app.name}</span>
                  <span className="font-mono text-[11px] shrink-0">
                    {app.maintenanceMode ? (
                      <span className="text-amber-300">Maint</span>
                    ) : isModified ? (
                      <span className="text-violet-300">Draft</span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/[0.06] space-y-2">
          <PWAInstallButton fullWidth compact />
          <a
            href={HIKARI_DECK_LIVE_URL}
            target="_blank"
            rel="noreferrer"
            className="w-full min-h-[40px] px-3 rounded-xl bg-white/[0.03] border border-white/[0.08] hover:bg-white/[0.07] flex items-center justify-between text-xs font-medium text-zinc-300 transition-colors"
          >
            <span>Hikari-Deck Live</span>
            <ExternalLink className="w-3.5 h-3.5 text-cyan-300" />
          </a>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-[272px]">
        {/* Sticky Top App Bar (Mobile <= 52px, Desktop 64px) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 glass-bar border-b border-white/[0.08] px-4 lg:px-8 flex items-center justify-between gap-3">
          {/* Left: Brand on mobile / Breadcrumb context on desktop */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('apps')}
              className="lg:hidden flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandMark className="w-6 h-6" />
              <span className="font-display text-sm font-semibold tracking-tight text-zinc-100">
                Eclipse Core
              </span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-zinc-400 min-w-0">
              <span className="font-mono text-zinc-300 truncate">
                {settings.owner}/{settings.controlRepo}
              </span>
              <span className="text-zinc-600" aria-hidden="true">/</span>
              <span className="font-mono truncate">{settings.configPath}</span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className="font-mono text-zinc-300 whitespace-nowrap">
                {vault.sandboxMode ? 'Local Sandbox' : githubLogin ? `@${githubLogin}` : settings.branch}
              </span>
            </div>
          </div>

          {/* Right: Sync + Mobile Sticky Publish CTA + Lock */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncing || !vault.token.trim()}
              onClick={() => void syncFromGitHub()}
              aria-label="Sync from GitHub"
              title={
                vault.token.trim()
                  ? 'Reload remote-control/apps-config.json from GitHub'
                  : 'Connect GitHub PAT in Settings to sync'
              }
              className="min-h-[38px] min-w-[38px] lg:px-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] text-xs font-medium text-zinc-200 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden lg:inline">{syncing ? 'Syncing...' : 'Sync GitHub'}</span>
            </button>

            {/* Mobile Sticky Publish Button (keeps mobile sticky total <= 110px) */}
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handlePublishLive()}
              className={`lg:hidden min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                hasUnsavedChanges
                  ? 'bg-violet-500 hover:bg-violet-400 text-white shadow-[0_4px_16px_rgba(139,92,246,0.35)]'
                  : 'bg-white/[0.06] border border-white/10 text-zinc-200 hover:bg-white/[0.1]'
              }`}
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>
                {publishing
                  ? 'Publishing...'
                  : hasUnsavedChanges
                    ? `Publish (${modifiedAppIds.size})`
                    : 'Publish Live'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setUnlocked(false)}
              aria-label="Lock Eclipse Core"
              className="lg:hidden min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Sandbox Notice Banner (inline inside scroll flow, never sticky) */}
        {vault.sandboxMode && (
          <div className="px-4 lg:px-8 pt-4">
            <div className="max-w-5xl mx-auto rounded-xl border border-cyan-400/20 bg-cyan-500/[0.07] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-cyan-100">
                Local Sandbox active — edits are saved locally until you add a GitHub PAT with{' '}
                <span className="font-mono">repo</span> and <span className="font-mono">workflow</span> scopes.
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
              >
                Connect GitHub →
              </button>
            </div>
          </div>
        )}

        {/* Toast Feedback (Commit Success with Copyable Raw URL / Errors) */}
        {toast && (
          <div className="px-4 lg:px-8 pt-4">
            <div
              role="status"
              className={`max-w-5xl mx-auto rounded-2xl border p-4 space-y-2.5 ${
                toast.type === 'success'
                  ? 'border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-100'
                  : toast.type === 'error'
                    ? 'border-rose-400/30 bg-rose-500/[0.08] text-rose-100'
                    : 'border-cyan-400/30 bg-cyan-500/[0.08] text-cyan-100'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  {toast.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{toast.title}</p>
                    {toast.detail && (
                      <p className="mt-0.5 text-xs opacity-85 leading-relaxed">{toast.detail}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setToast(null)}
                  aria-label="Dismiss notification"
                  className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(toast.rawUrl || toast.isConflict) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {toast.rawUrl && (
                    <button
                      type="button"
                      onClick={() => void handleCopyRawUrl()}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-black/30 border border-white/15 text-xs font-mono text-zinc-100 hover:bg-black/50 cursor-pointer"
                    >
                      {copiedRawUrl ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Copied Raw GitHub URL</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Raw GitHub URL</span>
                        </>
                      )}
                    </button>
                  )}
                  {toast.commitUrl && (
                    <a
                      href={toast.commitUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-xl bg-black/30 border border-white/15 text-xs font-medium text-zinc-100 hover:bg-black/50"
                    >
                      <span>View Commit</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {toast.isConflict && (
                    <button
                      type="button"
                      onClick={() => {
                        setToast(null);
                        void syncFromGitHub();
                      }}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-rose-500/25 border border-rose-400/40 text-xs font-semibold text-rose-100 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reload Latest SHA</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main Scrollable Viewport */}
        <main className="flex-1 px-4 lg:px-8 py-6 pb-24 lg:pb-24">
          <div className="max-w-5xl mx-auto">
            {activeTab === 'apps' && (
              <AppDirectory
                apps={appList}
                selectedAppId={selectedApp?.id || ''}
                owner={settings.owner}
                modifiedAppIds={modifiedAppIds}
                onSelectApp={(id) => {
                  setSelectedAppId(id);
                  setActiveTab('editor');
                }}
                onAddApp={handleAddApp}
              />
            )}

            {activeTab === 'editor' && selectedApp && (
              <AppControlEditor
                app={selectedApp}
                allApps={appList}
                owner={settings.owner}
                token={vault.token}
                isModified={modifiedAppIds.has(selectedApp.id)}
                onSelectApp={(id) => setSelectedAppId(id)}
                onBackToApps={() => setActiveTab('apps')}
                onUpdateApp={handleUpdateApp}
                onDeleteApp={handleDeleteApp}
                onOpenSettings={() => setActiveTab('settings')}
              />
            )}

            {activeTab === 'json' && (
              <RawJsonPanel
                config={draftConfig}
                rawUrl={rawConfigUrl}
                fileSha={fileSha}
                hasUnsavedChanges={hasUnsavedChanges}
                onApplyConfig={(next) => setDraftConfig(next)}
                onRevertToRemote={() => setDraftConfig(structuredClone(remoteConfig))}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPanel
                settings={settings}
                vault={vault}
                githubLogin={githubLogin}
                onSaveSettings={handleSaveSettings}
                onUpdateVault={handleUpdateVault}
                onLockApp={() => setUnlocked(false)}
                onWipeVault={handleResetVault}
                onSyncFromGitHub={() => void syncFromGitHub()}
              />
            )}
          </div>
        </main>

        {/* Desktop Sticky Publish Footer Bar */}
        <div className="hidden lg:flex fixed bottom-0 left-[272px] right-0 z-30 h-16 glass-bar border-t border-white/[0.08] px-8 items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs font-medium text-zinc-300 whitespace-nowrap">
              {hasUnsavedChanges
                ? `${modifiedAppIds.size} ${modifiedAppIds.size === 1 ? 'app' : 'apps'} modified locally`
                : 'Synced with draft'}
            </span>
            <span className="text-zinc-700" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => void handleCopyRawUrl()}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-cyan-300 transition-colors truncate cursor-pointer"
              title="Copy Raw GitHub URL"
            >
              {copiedRawUrl ? (
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">{rawConfigUrl}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublishLive()}
            className="min-h-[42px] inline-flex items-center gap-2 px-5 rounded-xl bg-violet-500 hover:bg-violet-400 active:scale-[0.99] disabled:opacity-50 text-white text-sm font-semibold transition cursor-pointer whitespace-nowrap shrink-0 shadow-[0_6px_20px_rgba(139,92,246,0.3)]"
          >
            <CloudUpload className="w-4 h-4" />
            <span>{publishing ? 'Publishing to GitHub...' : 'Publish Live Changes'}</span>
          </button>
        </div>

        {/* Mobile Fixed Bottom Navigation Bar (58px tall) */}
        <nav
          aria-label="Primary mobile navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 glass-bar border-t border-white/[0.08] pb-safe"
        >
          <div className="grid grid-cols-4 h-[58px]">
            {(
              [
                {id: 'apps', label: 'Apps', icon: LayoutGrid},
                {id: 'editor', label: 'Editor', icon: Sliders},
                {id: 'json', label: 'Raw JSON', icon: Code2},
                {id: 'settings', label: 'Settings', icon: Settings},
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active ? 'text-violet-300' : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium tracking-tight">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
