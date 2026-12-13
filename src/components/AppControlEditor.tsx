import {
  ChevronLeft,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import {useState} from 'react';
import type {AppControlProfile, EditorSection} from '../types/control';
import {FeatureFlagsSection} from './editor/FeatureFlagsSection';
import {LabsModulesSection} from './editor/LabsModulesSection';
import {ReleasesActionsSection} from './editor/ReleasesActionsSection';
import {StatusNoticeSection} from './editor/StatusNoticeSection';
import {VariablesSection} from './editor/VariablesSection';

interface AppControlEditorProps {
  app: AppControlProfile;
  allApps: AppControlProfile[];
  owner: string;
  token: string;
  isModified: boolean;
  onSelectApp: (appId: string) => void;
  onBackToApps: () => void;
  onUpdateApp: (updated: AppControlProfile) => void;
  onDeleteApp: (appId: string) => void;
  onOpenSettings: () => void;
}

const SECTIONS: Array<{id: EditorSection; label: string}> = [
  {id: 'overview', label: 'Status & Notice'},
  {id: 'flags', label: 'Feature Flags'},
  {id: 'variables', label: 'Variables'},
  {id: 'labs', label: 'Labs Modules'},
  {id: 'releases', label: 'Releases & Actions'},
];

export function AppControlEditor({
  app,
  allApps,
  owner,
  token,
  isModified,
  onSelectApp,
  onBackToApps,
  onUpdateApp,
  onDeleteApp,
  onOpenSettings,
}: AppControlEditorProps) {
  const [section, setSection] = useState<EditorSection>('overview');
  const [showEditProfile, setShowEditProfile] = useState(false);

  const [editName, setEditName] = useState(app.name);
  const [editSourceRepo, setEditSourceRepo] = useState(app.sourceRepo);
  const [editReleaseRepo, setEditReleaseRepo] = useState(app.releaseRepo);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const openEditModal = () => {
    setEditName(app.name);
    setEditSourceRepo(app.sourceRepo);
    setEditReleaseRepo(app.releaseRepo);
    setConfirmDelete(false);
    setShowEditProfile(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim() || !editSourceRepo.trim()) return;
    onUpdateApp({
      ...app,
      name: editName.trim(),
      sourceRepo: editSourceRepo.trim(),
      releaseRepo: editReleaseRepo.trim() || editSourceRepo.trim(),
    });
    setShowEditProfile(false);
  };

  const activeFlagsCount = Object.values(app.featureFlags).filter(Boolean).length;
  const totalFlagsCount = Object.keys(app.featureFlags).length;
  const varCount = Object.keys(app.variables).length;
  const labsCount = app.labsModules.length;

  return (
    <div className="space-y-5">
      {/* Top App Context Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToApps}
            aria-label="Back to all apps"
            className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-100 truncate">
                {app.name}
              </h1>
              {isModified && (
                <span className="text-xs font-medium text-violet-300">· Unsaved draft</span>
              )}
            </div>
            <p className="mt-0.5 font-mono text-xs text-zinc-500 truncate">
              id: {app.id} · source: {app.sourceRepo} · release: {app.releaseRepo}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            aria-label="Switch active application"
            value={app.id}
            onChange={(e) => onSelectApp(e.target.value)}
            className="lg:hidden min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3 text-xs font-medium text-zinc-200 focus:border-violet-400 focus:outline-none max-w-[170px]"
          >
            {allApps.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={openEditModal}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Horizontal Segmented Sub-Navigation */}
      <nav
        aria-label="App control sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
      >
        {SECTIONS.map((item) => {
          const active = section === item.id;
          let countSuffix = '';
          if (item.id === 'flags') countSuffix = ` (${activeFlagsCount}/${totalFlagsCount})`;
          if (item.id === 'variables') countSuffix = ` (${varCount})`;
          if (item.id === 'labs') countSuffix = ` (${labsCount})`;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'bg-white/[0.03] border border-white/[0.07] text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
              }`}
            >
              {item.label}
              {countSuffix && (
                <span className={`font-mono-tabular ${active ? 'text-zinc-700' : 'text-zinc-500'}`}>
                  {countSuffix}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Editor Section */}
      {section === 'overview' && <StatusNoticeSection app={app} onChange={onUpdateApp} />}
      {section === 'flags' && <FeatureFlagsSection app={app} onChange={onUpdateApp} />}
      {section === 'variables' && <VariablesSection app={app} onChange={onUpdateApp} />}
      {section === 'labs' && <LabsModulesSection app={app} onChange={onUpdateApp} />}
      {section === 'releases' && (
        <ReleasesActionsSection
          app={app}
          owner={owner}
          token={token}
          onOpenSettings={onOpenSettings}
        />
      )}

      {/* Edit App Profile Modal */}
      {showEditProfile && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-app-profile-title"
        >
          <div className="glass-panel w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 id="edit-app-profile-title" className="text-lg font-semibold text-zinc-100">
                Edit App Profile · <span className="font-mono text-zinc-400">{app.id}</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowEditProfile(false)}
                aria-label="Close modal"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300">Display Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">Source Repo</label>
                <input
                  type="text"
                  value={editSourceRepo}
                  onChange={(e) => setEditSourceRepo(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">Release Repo</label>
                <input
                  type="text"
                  value={editReleaseRepo}
                  onChange={(e) => setEditReleaseRepo(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                {allApps.length > 1 ? (
                  !confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove App</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setShowEditProfile(false);
                        onDeleteApp(app.id);
                      }}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer"
                    >
                      Confirm Remove
                    </button>
                  )
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowEditProfile(false)}
                    className="min-h-[42px] px-4 rounded-xl text-sm text-zinc-300 hover:bg-white/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
