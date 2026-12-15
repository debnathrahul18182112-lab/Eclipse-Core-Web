import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCode2,
  GitBranch,
  Play,
  RefreshCw,
  Rocket,
  Tag,
  XCircle,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {HIKARI_DECK_LIVE_URL} from '../../data/defaultApps';
import {
  buildRepoUrl,
  commitRepoTextFile,
  fetchAndroidGradleFile,
  fetchLatestReleaseWithFallback,
  fetchRepoTextFile,
  fetchRepoWorkflowsAndRuns,
  parseGradleVersions,
  patchGradleVersions,
  patchRemoteJson,
  triggerWorkflowDispatch,
} from '../../services/github';
import type {
  AppControlProfile,
  GradleVersionInfo,
  ReleaseInfo,
  RepoTextFile,
  WorkflowItem,
  WorkflowRunItem,
} from '../../types/control';
import {QuickRepoFileModal} from './QuickRepoFileModal';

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

function suggestNextVersionName(current: string): string {
  if (!current.trim()) return '1.0.1';
  const match = current.trim().match(/^(\d+)\.(\d+)\.(\d+)(.*)$/);
  if (!match) return current.trim();
  const patch = Number.parseInt(match[3], 10) + 1;
  return `${match[1]}.${match[2]}.${patch}${match[4]}`;
}

export function ReleasesActionsSection({
  app,
  owner,
  token,
  onOpenSettings,
}: ReleasesActionsSectionProps) {
  // Latest Release & APK
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [releaseLoading, setReleaseLoading] = useState(false);
  const [releaseError, setReleaseError] = useState('');

  // GitHub Actions & Live Build Status Monitor (latest 3 runs)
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

  // 1-Tap Version Bump & Release Publisher
  const [gradleFile, setGradleFile] = useState<RepoTextFile | null>(null);
  const [remoteJsonFile, setRemoteJsonFile] = useState<RepoTextFile | null>(null);
  const [currentGradleVersion, setCurrentGradleVersion] = useState<GradleVersionInfo | null>(null);
  const [bumpLoading, setBumpLoading] = useState(false);
  const [bumpLoadError, setBumpLoadError] = useState('');

  const [nextVersionCode, setNextVersionCode] = useState('');
  const [nextVersionName, setNextVersionName] = useState('');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [committingRelease, setCommittingRelease] = useState(false);
  const [releaseBanner, setReleaseBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Quick Repo File Editor modal path
  const [quickEditPath, setQuickEditPath] = useState<string | null>(null);

  const loadVersionFiles = useCallback(
    async (branchToUse: string) => {
      setBumpLoading(true);
      setBumpLoadError('');
      try {
        const [gradle, remoteJson] = await Promise.all([
          fetchAndroidGradleFile(owner, app.sourceRepo, branchToUse, token),
          fetchRepoTextFile(owner, app.sourceRepo, 'remote.json', branchToUse, token),
        ]);

        setGradleFile(gradle);
        setRemoteJsonFile(remoteJson);

        if (gradle) {
          const parsed = parseGradleVersions(gradle.content);
          setCurrentGradleVersion(parsed);
          setNextVersionCode(parsed.versionCode !== null ? String(parsed.versionCode + 1) : '2');
          setNextVersionName(suggestNextVersionName(parsed.versionName));
        } else {
          setCurrentGradleVersion(null);
          setNextVersionCode('');
          setNextVersionName('');
        }

        if (remoteJson) {
          try {
            const parsedRemote = JSON.parse(remoteJson.content) as {releaseNotes?: string};
            if (typeof parsedRemote.releaseNotes === 'string') {
              setReleaseNotes(parsedRemote.releaseNotes);
            }
          } catch {
            // Keep existing release notes input
          }
        }
      } catch (err) {
        setBumpLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to read app/build.gradle(.kts) or remote.json.',
        );
      } finally {
        setBumpLoading(false);
      }
    },
    [owner, app.sourceRepo, token],
  );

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
        const resolvedBranch = data.defaultBranch || 'main';
        setWorkflows(data.workflows);
        setRecentRuns(data.recentRuns);
        setDispatchRef(resolvedBranch);
        return resolvedBranch;
      })
      .catch((err) => {
        setWorkflows([]);
        setRecentRuns([]);
        setActionsError(
          err instanceof Error ? err.message : 'Failed to load GitHub Actions workflows.',
        );
        return 'main';
      })
      .finally(() => setActionsLoading(false));

    const [, resolvedBranch] = await Promise.all([releasePromise, actionsPromise]);
    await loadVersionFiles(resolvedBranch);
  }, [owner, app.releaseRepo, app.sourceRepo, token, loadVersionFiles]);

  useEffect(() => {
    setTriggerBanner(null);
    setReleaseBanner(null);
    setReleaseNotes('');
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
      await triggerWorkflowDispatch(
        owner,
        app.sourceRepo,
        wf.id,
        dispatchRef.trim() || 'main',
        token,
      );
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
            : 'Workflow dispatch failed. Ensure the workflow includes workflow_dispatch and your PAT has workflow scope.',
      });
    } finally {
      setTriggeringId(null);
    }
  };

  const handleCommitAndBuildRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    setReleaseBanner(null);

    if (!token.trim()) {
      setReleaseBanner({
        type: 'error',
        text: 'Add a GitHub PAT with repo and workflow scopes in Settings to commit releases.',
      });
      return;
    }

    if (!gradleFile) {
      setReleaseBanner({
        type: 'error',
        text: 'Neither app/build.gradle.kts nor app/build.gradle was found in this source repository.',
      });
      return;
    }

    const parsedCode = Number.parseInt(nextVersionCode, 10);
    const trimmedName = nextVersionName.trim();
    if (!Number.isFinite(parsedCode) || parsedCode <= 0) {
      setReleaseBanner({type: 'error', text: 'Enter a valid positive integer for versionCode.'});
      return;
    }
    if (!trimmedName) {
      setReleaseBanner({type: 'error', text: 'Enter a new versionName (e.g. 1.4.0).'});
      return;
    }

    const targetBranch = dispatchRef.trim() || 'main';
    const gradlePath = gradleFile.path || 'app/build.gradle.kts';
    setCommittingRelease(true);
    try {
      const updatedGradle = patchGradleVersions(gradleFile.content, parsedCode, trimmedName);
      const updatedRemote = patchRemoteJson(remoteJsonFile?.content || null, {
        versionCode: parsedCode,
        versionName: trimmedName,
        releaseNotes,
        previousVersionName: currentGradleVersion?.versionName,
      });

      const gradleCommit = await commitRepoTextFile(
        owner,
        app.sourceRepo,
        gradlePath,
        updatedGradle,
        targetBranch,
        gradleFile.sha,
        `Bump version to ${trimmedName} (${parsedCode}) from Eclipse Core`,
        token,
      );

      const remoteCommit = await commitRepoTextFile(
        owner,
        app.sourceRepo,
        'remote.json',
        updatedRemote,
        targetBranch,
        remoteJsonFile?.sha || null,
        `Update remote.json for v${trimmedName} (${parsedCode}) from Eclipse Core`,
        token,
      );

      setGradleFile({
        ...gradleFile,
        content: updatedGradle,
        sha: gradleCommit.sha,
      });
      setRemoteJsonFile({
        path: 'remote.json',
        content: updatedRemote,
        sha: remoteCommit.sha,
        htmlUrl: remoteCommit.htmlUrl,
      });
      setCurrentGradleVersion({
        versionCode: parsedCode,
        versionName: trimmedName,
      });
      setNextVersionCode(String(parsedCode + 1));
      setNextVersionName(suggestNextVersionName(trimmedName));

      setReleaseBanner({
        type: 'success',
        text: `Committed v${trimmedName} (code ${parsedCode}) to ${gradlePath} and remote.json on ${targetBranch}. Versioned APK/download URLs updated automatically.`,
      });

      setTimeout(() => {
        void loadGitHubData();
      }, 2800);
    } catch (err) {
      setReleaseBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to commit version bump.',
      });
    } finally {
      setCommittingRelease(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Quick Links & Repo File Editor Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-zinc-400">Repository Targets & Quick File Editor</p>
          <p className="mt-0.5 font-mono text-xs sm:text-sm text-zinc-200 truncate">
            Source: {owner}/{app.sourceRepo} · Release: {owner}/{app.releaseRepo}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickEditPath('remote.json')}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-violet-500/12 border border-violet-400/30 text-xs font-mono text-violet-200 hover:bg-violet-500/20 cursor-pointer whitespace-nowrap"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>remote.json</span>
          </button>
          <button
            type="button"
            onClick={() => setQuickEditPath('.github/workflows/build-apk.yml')}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-violet-500/12 border border-violet-400/30 text-xs font-mono text-violet-200 hover:bg-violet-500/20 cursor-pointer whitespace-nowrap"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>build-apk.yml</span>
          </button>
          <a
            href={HIKARI_DECK_LIVE_URL}
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-cyan-500/10 border border-cyan-400/25 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
          >
            <span>Hikari-Deck Live</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={buildRepoUrl(owner, app.sourceRepo)}
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] whitespace-nowrap"
          >
            <span>Source</span>
            <ExternalLink className="w-3 h-3" />
          </a>
          <button
            type="button"
            onClick={() => void loadGitHubData()}
            disabled={releaseLoading || actionsLoading || bumpLoading}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                releaseLoading || actionsLoading || bumpLoading ? 'animate-spin' : ''
              }`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 1-Tap Version Bump & Release Publisher */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              1-Tap Version Bump & Release Publisher
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Reads{' '}
              <span className="font-mono text-zinc-300">
                {gradleFile?.path || 'app/build.gradle.kts / app/build.gradle'}
              </span>{' '}
              and <span className="font-mono text-zinc-300">remote.json</span> from{' '}
              <span className="font-mono text-zinc-300">{app.sourceRepo}</span>. Updates only{' '}
              <span className="font-mono text-zinc-300">versionCode</span>,{' '}
              <span className="font-mono text-zinc-300">versionName</span>, and versioned APK tags.
            </p>
          </div>
          {currentGradleVersion && (
            <div className="text-xs font-mono-tabular text-zinc-300 whitespace-nowrap shrink-0">
              Current: v{currentGradleVersion.versionName || '?'} · code{' '}
              {currentGradleVersion.versionCode ?? '?'}
            </div>
          )}
        </div>

        {releaseBanner && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              releaseBanner.type === 'success'
                ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
            }`}
          >
            {releaseBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            )}
            <span>{releaseBanner.text}</span>
          </div>
        )}

        {bumpLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="h-11 rounded-xl bg-white/[0.05] animate-pulse" />
            <div className="h-11 rounded-xl bg-white/[0.05] animate-pulse" />
          </div>
        ) : bumpLoadError ? (
          <div className="rounded-xl bg-rose-500/10 border border-rose-400/25 p-3.5 text-xs text-rose-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span>{bumpLoadError}</span>
          </div>
        ) : !gradleFile ? (
          <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
            <span>
              Neither <span className="font-mono text-zinc-300">app/build.gradle.kts</span> nor{' '}
              <span className="font-mono text-zinc-300">app/build.gradle</span> was found on{' '}
              <span className="font-mono text-zinc-300">{dispatchRef}</span> in {app.sourceRepo}.
            </span>
            {!token.trim() && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-cyan-300 hover:text-cyan-200 font-medium cursor-pointer"
              >
                Connect GitHub PAT →
              </button>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleCommitAndBuildRelease}
            className="pt-4 border-t border-white/[0.06] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  New Version Name
                </label>
                <input
                  type="text"
                  value={nextVersionName}
                  onChange={(e) => setNextVersionName(e.target.value)}
                  placeholder="e.g. 2.1.0"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">
                  New Version Code <span className="text-zinc-500 font-normal">(auto +1)</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={nextVersionCode}
                  onChange={(e) => setNextVersionCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="e.g. 15"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Release Notes <span className="text-zinc-500 font-normal">(saved to remote.json)</span>
              </label>
              <textarea
                rows={3}
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="Summarize fixes, UI polish, and new features for this APK release..."
                className="mt-1.5 w-full rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-500 font-mono">
                Target branch: {dispatchRef} · {remoteJsonFile ? 'Updates remote.json' : 'Creates remote.json'}
              </span>
              <button
                type="submit"
                disabled={committingRelease}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-[0_6px_20px_rgba(139,92,246,0.28)]"
              >
                <Rocket className="w-4 h-4" />
                <span>{committingRelease ? 'Committing Release...' : 'Commit & Build Release'}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Live GitHub Actions Build Status Monitor (Latest 3 Runs) */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Live Actions Build Monitor
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Latest 3 workflow runs on{' '}
                <span className="font-mono text-zinc-300">{app.sourceRepo}</span>.
              </p>
            </div>
            <button
              type="button"
              disabled={actionsLoading}
              onClick={() => void loadGitHubData()}
              aria-label="Refresh workflow runs"
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${actionsLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {actionsLoading ? (
            <div className="space-y-3 py-2">
              <div className="h-14 w-full rounded-xl bg-white/[0.05] animate-pulse" />
              <div className="h-14 w-full rounded-xl bg-white/[0.05] animate-pulse" />
              <div className="h-14 w-full rounded-xl bg-white/[0.05] animate-pulse" />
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
          ) : recentRuns.length === 0 ? (
            <div className="py-6 text-center border-t border-white/[0.06]">
              <p className="text-sm text-zinc-300">No recent GitHub Actions runs found.</p>
              <p className="mt-1 text-xs text-zinc-500">
                Trigger a workflow or commit a release bump to start a build.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {recentRuns.slice(0, 3).map((run) => {
                const state =
                  run.status === 'in_progress' || run.status === 'queued'
                    ? 'in_progress'
                    : run.conclusion || run.status;

                const isSuccess = state === 'success';
                const isFailure = state === 'failure' || state === 'cancelled' || state === 'timed_out';

                return (
                  <a
                    key={run.id}
                    href={run.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-3.5 flex items-start justify-between gap-3 group first:pt-3 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium text-zinc-100 group-hover:text-cyan-200 transition-colors line-clamp-1">
                        {run.commitMessage}
                      </p>
                      <p className="text-xs text-zinc-500 font-mono-tabular truncate">
                        {run.name} · {run.headBranch} · {formatDateShort(run.createdAt)}
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-mono font-medium whitespace-nowrap shrink-0 mt-0.5 ${
                        isSuccess
                          ? 'text-emerald-400'
                          : isFailure
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {isSuccess ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : isFailure ? (
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{state}</span>
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </section>

        {/* Latest Release & APK Panel */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Latest Release & APK</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Checks <span className="font-mono text-zinc-300">{app.releaseRepo}</span> with
              automatic fallback to{' '}
              <span className="font-mono text-zinc-300">{app.sourceRepo}</span>.
            </p>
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
      </div>

      {/* Manual Workflow Dispatch Triggers */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Manual Workflow Dispatch</h2>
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
              className="w-28 min-h-[38px] rounded-lg bg-zinc-950/90 border border-white/10 px-2.5 font-mono text-xs text-zinc-200 focus:border-violet-400 focus:outline-none"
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
          </div>
        ) : workflows.length === 0 ? (
          <div className="py-5 text-center border-t border-white/[0.06]">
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
      </section>

      {/* Quick Repo File Editor Modal */}
      {quickEditPath && (
        <QuickRepoFileModal
          owner={owner}
          repo={app.sourceRepo}
          branch={dispatchRef.trim() || 'main'}
          filePath={quickEditPath}
          token={token}
          onClose={() => setQuickEditPath(null)}
          onCommitted={() => void loadGitHubData()}
        />
      )}
    </div>
  );
}
