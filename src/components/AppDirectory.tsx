import {
  AlertTriangle,
  Bell,
  ChevronRight,
  ExternalLink,
  ImageDown,
  Plus,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {createEmptyAppProfile, HIKARI_DECK_LIVE_URL} from '../data/defaultApps';
import type {AppControlProfile} from '../types/control';
import {AppIcon} from './AppIcon';

interface AppDirectoryProps {
  apps: AppControlProfile[];
  selectedAppId: string;
  owner: string;
  modifiedAppIds: Set<string>;
  detectingIcons: boolean;
  detectProgress: string;
  onSelectApp: (appId: string) => void;
  onAddApp: (profile: AppControlProfile) => void;
  onAutoDetectIcons: () => void;
}

export function AppDirectory({
  apps,
  selectedAppId,
  owner,
  modifiedAppIds,
  detectingIcons,
  detectProgress,
  onSelectApp,
  onAddApp,
  onAutoDetectIcons,
}: AppDirectoryProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active_alerts' | 'modified'>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newSourceRepo, setNewSourceRepo] = useState('');
  const [newReleaseRepo, setNewReleaseRepo] = useState('');
  const [newIconUrl, setNewIconUrl] = useState('');
  const [formError, setFormError] = useState('');

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter((app) => {
      if (
        filter === 'active_alerts' &&
        !app.maintenanceMode &&
        !app.notice.enabled &&
        !app.minVersionCode
      ) {
        return false;
      }
      if (filter === 'modified' && !modifiedAppIds.has(app.id)) {
        return false;
      }
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q) ||
        app.sourceRepo.toLowerCase().includes(q) ||
        app.releaseRepo.toLowerCase().includes(q)
      );
    });
  }, [apps, query, filter, modifiedAppIds]);

  const maintenanceCount = apps.filter((a) => a.maintenanceMode).length;
  const noticeCount = apps.filter((a) => a.notice.enabled).length;
  const labsCount = apps.reduce(
    (sum, a) => sum + a.labsModules.filter((m) => m.enabled).length,
    0,
  );

  const handleCreateApp = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const normalizedId = newId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');

    if (!normalizedId) {
      setFormError('Enter a valid app key (letters, numbers, hyphen, or underscore).');
      return;
    }
    if (apps.some((a) => a.id === normalizedId)) {
      setFormError(`An app with key "${normalizedId}" already exists.`);
      return;
    }
    if (!newName.trim()) {
      setFormError('Enter a display name for the app.');
      return;
    }
    if (!newSourceRepo.trim()) {
      setFormError('Enter the GitHub Source Repository name.');
      return;
    }

    const profile = createEmptyAppProfile(
      normalizedId,
      newName.trim(),
      newSourceRepo.trim(),
      newReleaseRepo.trim() || newSourceRepo.trim(),
      newIconUrl.trim(),
    );
    onAddApp(profile);
    setShowAddModal(false);
    setNewId('');
    setNewName('');
    setNewSourceRepo('');
    setNewReleaseRepo('');
    setNewIconUrl('');
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100">
            Managed Applications
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            <span className="font-mono-tabular text-zinc-200">{apps.length}</span> apps configured
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-zinc-200">{maintenanceCount}</span> in maintenance
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-zinc-200">{noticeCount}</span> live notices
            <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
            <span className="font-mono-tabular text-zinc-200">{labsCount}</span> active labs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={detectingIcons}
            onClick={onAutoDetectIcons}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-cyan-400/25 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs sm:text-sm font-medium text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ImageDown className="w-4 h-4 shrink-0" />
            <span>{detectingIcons ? detectProgress || 'Detecting...' : 'Auto-Detect Icons'}</span>
          </button>
          <a
            href={HIKARI_DECK_LIVE_URL}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-xs sm:text-sm font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0"
          >
            <span>HikariDeck</span>
            <ExternalLink className="w-3.5 h-3.5 text-cyan-300" />
          </a>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add App</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by app name, ID, or repo..."
            className="w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 pl-10 pr-4 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/25"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07] self-start sm:self-auto">
          {(
            [
              {id: 'all', label: 'All'},
              {id: 'active_alerts', label: 'Active Alerts'},
              {id: 'modified', label: `Modified (${modifiedAppIds.size})`},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* App Cards Grid */}
      {filteredApps.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-zinc-200">No applications match your filter.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Clear your search query or register a new application profile.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
            className="mt-4 min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredApps.map((app) => {
            const flagEntries = Object.entries(app.featureFlags);
            const activeFlags = flagEntries.filter(([, enabled]) => enabled).length;
            const varCount = Object.keys(app.variables).length;
            const activeLabs = app.labsModules.filter((m) => m.enabled).length;
            const isModified = modifiedAppIds.has(app.id);
            const isSelected = app.id === selectedAppId;
            const accentHex = /^#[0-9a-fA-F]{6}$/.test(app.variables.primary_accent || '')
              ? app.variables.primary_accent
              : '#8B5CF6';

            return (
              <button
                key={app.id}
                type="button"
                onClick={() => onSelectApp(app.id)}
                className={`glass-panel group text-left rounded-2xl p-5 transition-all duration-150 hover:border-white/20 hover:bg-[#15151C]/90 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${
                  isSelected ? 'border-violet-400/45' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AppIcon
                      name={app.name}
                      iconUrl={app.iconUrl}
                      accentHex={accentHex}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-zinc-100 truncate">
                        {app.name}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-zinc-500 truncate">
                        {app.id} · {owner}/{app.sourceRepo}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-zinc-200 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </div>

                {/* Semantic Status Line (Unboxed text, never pills) */}
                <div className="mt-4 pt-3.5 border-t border-white/[0.06] flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                  {app.maintenanceMode ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Maintenance on
                    </span>
                  ) : (
                    <span className="font-medium text-emerald-400">Operational</span>
                  )}

                  {app.notice.enabled && (
                    <>
                      <span className="text-zinc-700" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-cyan-300 font-medium">
                        <Bell className="w-3 h-3 shrink-0" />
                        Notice active
                      </span>
                    </>
                  )}

                  {app.minVersionCode !== null && (
                    <>
                      <span className="text-zinc-700" aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-rose-300 font-mono-tabular font-medium">
                        <ShieldAlert className="w-3 h-3 shrink-0" />
                        Min v{app.minVersionCode}
                      </span>
                    </>
                  )}

                  {isModified && (
                    <>
                      <span className="text-zinc-700" aria-hidden="true">·</span>
                      <span className="text-violet-300 font-medium">Unsaved draft</span>
                    </>
                  )}
                </div>

                {/* Clean Tabular Counts */}
                <div className="mt-2.5 flex items-center gap-2 text-xs text-zinc-400 font-mono-tabular">
                  <span>
                    {activeFlags}/{flagEntries.length} flags
                  </span>
                  <span className="text-zinc-700" aria-hidden="true">/</span>
                  <span>{varCount} vars</span>
                  <span className="text-zinc-700" aria-hidden="true">/</span>
                  <span>{activeLabs} labs</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Add New App Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-app-modal-title"
        >
          <div className="glass-panel w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 id="add-app-modal-title" className="text-lg font-semibold text-zinc-100">
                Add Application Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close dialog"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateApp} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-app-id" className="block text-xs font-medium text-zinc-300">
                  Config Key (ID)
                </label>
                <input
                  id="new-app-id"
                  type="text"
                  placeholder="e.g. nova"
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-app-name" className="block text-xs font-medium text-zinc-300">
                  Display Name
                </label>
                <input
                  id="new-app-name"
                  type="text"
                  placeholder="e.g. Nova Player"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-source-repo"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Source Repo
                  </label>
                  <input
                    id="new-source-repo"
                    type="text"
                    placeholder="e.g. NovaPlayer"
                    value={newSourceRepo}
                    onChange={(e) => setNewSourceRepo(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-release-repo"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Release Repo
                  </label>
                  <input
                    id="new-release-repo"
                    type="text"
                    placeholder="Defaults to Source Repo"
                    value={newReleaseRepo}
                    onChange={(e) => setNewReleaseRepo(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-icon-url" className="block text-xs font-medium text-zinc-300">
                  Icon URL <span className="text-zinc-500 font-normal">(optional, auto-detected if blank)</span>
                </label>
                <input
                  id="new-icon-url"
                  type="url"
                  placeholder="https://raw.githubusercontent.com/..."
                  value={newIconUrl}
                  onChange={(e) => setNewIconUrl(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs text-rose-300">{formError}</p>}

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm text-zinc-300 hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-5 py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold cursor-pointer"
                >
                  Create App
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
