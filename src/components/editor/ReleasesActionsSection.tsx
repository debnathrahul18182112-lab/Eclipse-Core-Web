import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  GitBranch,
  Play,
  RefreshCw,
  Tag,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {HIKARI_DECK_LIVE_URL} from '../../data/defaultApps';
import {
  buildRepoUrl,
  fetchLatestReleaseWithFallback,
  fetchRepoWorkflowsAndRuns,
  triggerWorkflowDispatch,
} from '../../services/github';
import type {
  AppControlProfile,
  ReleaseInfo,
  WorkflowItem,
  WorkflowRunItem,
} from '../../types/control';

interface ReleasesActionsSectionProps {
  app: AppControlProfile;
  owner: string;
  token: string;
  onOpenSettings: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ReleasesActionsSection({
  app,
  owner,
  token,
  onOpenSettings,
}: ReleasesActionsSectionProps) {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [releaseError, setReleaseError] = useState('');

  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [recentRuns, setRecentRuns] = useState<WorkflowRunItem[]>([]);
  const [dispatchRef, setDispatchRef] = useState('main');
  const [actionsLoading, setActionsLoading] = useState(false);
  const [actionsError, setActionsError] = useState('');

  const [triggeringId, setTriggeringId] = useState<number | null>(null);
  const [triggerBanner, setTriggerBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadGitHubData = useCallback(async () => {
    setReleaseLoading(true);
    setActionsLoading(true);
    setReleaseError('');
    setActionsError('');

    const releasePromise = fetchLatestReleaseWithFallback(
      owner,
      app.releaseRepo,
      app.sourceRepo,
      token,
    )
      .then((info) => setRelease(info))
      .catch((err) => {
        setRelease(null);
        setReleaseError(err instanceof Error ? err.message : 'Failed to fetch release info.');
      })
      .finally(() => setReleaseLoading(false));

    const actionsPromise = fetchRepoWorkflowsAndRuns(owner, app.sourceRepo, token)
      .then((data) => {
        setWorkflows(data.workflows);
        setRecentRuns(data.recentRuns);
        setDispatchRef(data.defaultBranch || 'main');
      })
      .catch((err) => {
        setWorkflows([]);
        setRecentRuns([]);
        setActionsError(
          err instanceof Error ? err.message : 'Failed to load GitHub Actions workflows.',
        );
      })
      .finally(() => setActionsLoading(false));

    await Promise.all([releasePromise, actionsPromise]);
  }, [owner, app.releaseRepo, app.sourceRepo, token]);

  useEffect(() => {
    setTriggerBanner(null);
    void loadGitHubData();
  }, [loadGitHubData]);

  const handleTriggerWorkflow = async (wf: WorkflowItem) => {
    if (!token.trim()) {
      setTriggerBanner({
        type: 'error',
        text: 'Add a GitHub PAT with workflow scope in Settings to trigger builds.',
      });
      return;
    }

    setTriggeringId(wf.id);
    setTriggerBanner(null);
    try {
      await triggerWorkflowDispatch(owner, app.sourceRepo, wf.id, dispatchRef.trim() || 'main', token);
      setTriggerBanner({
        type: 'success',
        text: `Build dispatched for "${wf.name}" on branch ${dispatchRef.trim() || 'main'}.`,
      });
      setTimeout(() => {
        void loadGitHubData();
      }, 2500);
    } catch (err) {
      setTriggerBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Workflow dispatch failed. Ensure the workflow includes workflow_dispatch trigger and your PAT has workflow scope.',
      });
    } finally {
      setTriggeringId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Links Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-zinc-400">Repository Targets</p>
          <p className="mt-0.5 font-mono text-xs sm:text-sm text-zinc-200 truncate">
            Source: {owner}/{app.sourceRepo} · Release: {owner}/{app.releaseRepo}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={HIKARI_DECK_LIVE_URL}
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <span>Open Hikari-Deck Live</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={buildRepoUrl(owner, app.sourceRepo)}
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] whitespace-nowrap"
          >
            <span>Source Repo</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => void loadGitHubData()}
            disabled={releaseLoading || actionsLoading}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${releaseLoading || actionsLoading ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Latest Release & APK Panel */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">Latest Release & APK</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Checks <span className="font-mono text-zinc-300">{app.releaseRepo}</span> with
                automatic fallback to{' '}
                <span className="font-mono text-zinc-300">{app.sourceRepo}</span>.
              </p>
            </div>
          </div>

          {releaseLoading ? (
            <div className="space-y-3 py-2">
              <div className="h-6 w-36 rounded-lg bg-white/[0.06] animate-pulse" />
              <div className="h-4 w-56 rounded-lg bg-white/[0.05] animate-pulse" />
              <div className="h-11 w-full rounded-xl bg-white/[0.05] animate-pulse" />
            </div>
          ) : releaseError ? (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3.5 text-xs text-rose-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{releaseError}</span>
              </div>
              {!token.trim() && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer"
                >
                  Configure GitHub PAT in Settings →
                </button>
              )}
            </div>
          ) : !release ? (
            <div className="py-6 text-center border-t border-white/[0.06]">
              <p className="text-sm text-zinc-300">No published releases found yet.</p>
              <p className="mt-1 text-xs text-zinc-500">
                Checked {owner}/{app.releaseRepo}
                {app.releaseRepo !== app.sourceRepo ? ` and ${owner}/${app.sourceRepo}` : ''}.
              </p>
            </div>
          ) : (
            <div className="pt-3 border-t border-white/[0.06] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-violet-300 shrink-0" />
                    <span className="font-mono-tabular text-base font-semibold text-zinc-100">
                      {release.tagName}
                    </span>
                    {release.prerelease && (
                      <span className="text-xs text-amber-300 font-medium">· Pre-release</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {release.name !== release.tagName ? `${release.name} · ` : ''}
                    Published {formatDateShort(release.publishedAt)} · via{' '}
                    <span className="font-mono text-zinc-300">{release.repoUsed}</span>
                    {release.usedFallback ? ' (fallback)' : ''}
                  </p>
                </div>
                <a
                  href={release.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg text-xs text-zinc-300 hover:text-zinc-100 hover:bg-white/5 whitespace-nowrap shrink-0"
                >
                  <span>Notes</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {release.apkAsset ? (
                <div className="pt-3 border-t border-white/[0.06] space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-zinc-200 truncate">{release.apkAsset.name}</span>
                    <span className="font-mono-tabular text-zinc-400 whitespace-nowrap shrink-0">
                      {formatBytes(release.apkAsset.size)} · {release.apkAsset.downloadCount}{' '}
                      downloads
                    </span>
                  </div>
                  <a
                    href={release.apkAsset.downloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download APK</span>
                  </a>
                </div>
              ) : (
                <p className="text-xs text-zinc-500">
                  Release tag found, but no APK binary asset is attached.
                </p>
              )}
            </div>
          )}
        </section>

        {/* GitHub Actions Workflows Panel */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">GitHub Actions Workflows</h2>
              <p className="mt-1 text-xs text-zinc-400">
                1-tap <span className="font-mono text-zinc-300">workflow_dispatch</span> trigger on{' '}
                <span className="font-mono text-zinc-300">{app.sourceRepo}</span>.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <GitBranch className="w-3.5 h-3.5 text-zinc-500" />
              <input
                type="text"
                value={dispatchRef}
                onChange={(e) => setDispatchRef(e.target.value)}
                aria-label="Target branch for workflow dispatch"
                placeholder="main"
                className="w-24 min-h-[36px] rounded-lg bg-zinc-950/90 border border-white/10 px-2.5 font-mono text-xs text-zinc-200 focus:border-violet-400 focus:outline-none"
              />
            </div>
          </div>

          {triggerBanner && (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                triggerBanner.type === 'success'
                  ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
              }`}
            >
              {triggerBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              )}
              <span>{triggerBanner.text}</span>
            </div>
          )}

          {actionsLoading ? (
            <div className="space-y-3 py-2">
              <div className="h-12 w-full rounded-xl bg-white/[0.05] animate-pulse" />
              <div className="h-12 w-full rounded-xl bg-white/[0.05] animate-pulse" />
            </div>
          ) : actionsError ? (
            <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3.5 text-xs text-rose-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{actionsError}</span>
              </div>
              {!token.trim() && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer"
                >
                  Add GitHub PAT in Settings →
                </button>
              )}
            </div>
          ) : workflows.length === 0 ? (
            <div className="py-6 text-center border-t border-white/[0.06]">
              <p className="text-sm text-zinc-300">No GitHub Actions workflows found.</p>
              <p className="mt-1 text-xs text-zinc-500">
                Add a <span className="font-mono">.github/workflows/*.yml</span> file with{' '}
                <span className="font-mono">workflow_dispatch</span> in {app.sourceRepo}.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {workflows.map((wf) => (
                <div
                  key={wf.id}
                  className="py-3.5 flex items-center justify-between gap-3 first:pt-3 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">{wf.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-zinc-500 truncate">{wf.path}</p>
                  </div>
                  <button
                    type="button"
                    disabled={triggeringId === wf.id}
                    onClick={() => void handleTriggerWorkflow(wf)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-xl bg-cyan-500/15 border border-cyan-400/30 hover:bg-cyan-500/25 text-xs font-semibold text-cyan-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{triggeringId === wf.id ? 'Dispatching...' : 'Trigger Build'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Recent Runs */}
          {recentRuns.length > 0 && (
            <div className="pt-4 border-t border-white/[0.06] space-y-2">
              <p className="text-xs font-medium text-zinc-400">Recent Runs</p>
              <div className="divide-y divide-white/[0.05]">
                {recentRuns.slice(0, 4).map((run) => {
                  const outcome = run.conclusion || run.status;
                  const outcomeColor =
                    outcome === 'success'
                      ? 'text-emerald-400'
                      : outcome === 'failure' || outcome === 'cancelled'
                        ? 'text-rose-400'
                        : 'text-amber-300';
                  return (
                    <a
                      key={run.id}
                      href={run.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2 flex items-center justify-between gap-3 text-xs hover:text-zinc-100 transition-colors"
                    >
                      <span className="text-zinc-300 truncate">{run.name}</span>
                      <span className="flex items-center gap-2 font-mono-tabular shrink-0">
                        <span className={outcomeColor}>{outcome}</span>
                        <span className="text-zinc-600">·</span>
                        <span className="text-zinc-500">{formatDateShort(run.createdAt)}</span>
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
