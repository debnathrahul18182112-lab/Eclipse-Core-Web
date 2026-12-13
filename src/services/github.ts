import {
  COMMIT_MESSAGE_INIT,
  COMMIT_MESSAGE_UPDATE,
  createDefaultAppsConfig,
  normalizeAppsConfig,
} from '../data/defaultApps';
import type {
  AppsConfigSchema,
  GitHubSettings,
  ReleaseAsset,
  ReleaseInfo,
  WorkflowItem,
  WorkflowRunItem,
} from '../types/control';

const GITHUB_API_BASE = 'https://api.github.com';

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function decodeBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildRawConfigUrl(settings: GitHubSettings): string {
  const cleanPath = settings.configPath.replace(/^\/+/, '');
  return `https://raw.githubusercontent.com/${settings.owner}/${settings.controlRepo}/${settings.branch}/${cleanPath}`;
}

export function buildRepoUrl(owner: string, repo: string): string {
  return `https://github.com/${owner}/${repo}`;
}

function encodePathSegments(filePath: string): string {
  return filePath
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

async function githubFetch<T>(
  endpoint: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...(init.headers as Record<string, string> | undefined),
  };

  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const response = await fetch(`${GITHUB_API_BASE}${endpoint}`, {
    ...init,
    headers,
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = {message: text};
    }
  }

  if (!response.ok) {
    const message =
      (payload as {message?: string} | null)?.message ||
      `GitHub API error (${response.status})`;
    throw new GitHubApiError(message, response.status);
  }

  return payload as T;
}

export async function verifyGitHubToken(
  token: string,
): Promise<{login: string; name: string | null; avatarUrl: string}> {
  const data = await githubFetch<{login: string; name: string | null; avatar_url: string}>(
    '/user',
    token,
  );
  return {
    login: data.login,
    name: data.name,
    avatarUrl: data.avatar_url,
  };
}

export interface ConfigFetchResult {
  config: AppsConfigSchema;
  sha: string;
  autoCreated: boolean;
  htmlUrl?: string;
}

export async function fetchOrCreateAppsConfig(
  settings: GitHubSettings,
  token: string,
): Promise<ConfigFetchResult> {
  const encodedPath = encodePathSegments(settings.configPath);
  const endpoint = `/repos/${encodeURIComponent(settings.owner)}/${encodeURIComponent(
    settings.controlRepo,
  )}/contents/${encodedPath}?ref=${encodeURIComponent(settings.branch)}`;

  try {
    const file = await githubFetch<{
      content: string;
      sha: string;
      html_url?: string;
      encoding?: string;
    }>(endpoint, token);

    const decoded = decodeBase64Utf8(file.content || '');
    const parsed = JSON.parse(decoded);
    const config = normalizeAppsConfig(parsed);
    return {
      config,
      sha: file.sha,
      autoCreated: false,
      htmlUrl: file.html_url,
    };
  } catch (error) {
    if (error instanceof GitHubApiError && error.status === 404) {
      const defaultConfig = createDefaultAppsConfig();
      const created = await commitAppsConfig(
        settings,
        token,
        defaultConfig,
        null,
        COMMIT_MESSAGE_INIT,
      );
      return {
        config: defaultConfig,
        sha: created.sha,
        autoCreated: true,
        htmlUrl: created.htmlUrl,
      };
    }
    throw error;
  }
}

export interface CommitResult {
  sha: string;
  commitSha: string;
  htmlUrl?: string;
}

export async function commitAppsConfig(
  settings: GitHubSettings,
  token: string,
  config: AppsConfigSchema,
  sha: string | null,
  message: string = COMMIT_MESSAGE_UPDATE,
): Promise<CommitResult> {
  const encodedPath = encodePathSegments(settings.configPath);
  const endpoint = `/repos/${encodeURIComponent(settings.owner)}/${encodeURIComponent(
    settings.controlRepo,
  )}/contents/${encodedPath}`;

  const payloadConfig: AppsConfigSchema = {
    ...config,
    updatedAt: new Date().toISOString(),
    updatedBy: 'Eclipse Core',
  };

  const jsonContent = `${JSON.stringify(payloadConfig, null, 2)}\n`;
  const body: Record<string, string> = {
    message,
    content: encodeBase64Utf8(jsonContent),
    branch: settings.branch,
  };
  if (sha) {
    body.sha = sha;
  }

  const response = await githubFetch<{
    content: {sha: string; html_url?: string};
    commit: {sha: string; html_url?: string};
  }>(endpoint, token, {
    method: 'PUT',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });

  return {
    sha: response.content.sha,
    commitSha: response.commit.sha,
    htmlUrl: response.commit.html_url || response.content.html_url,
  };
}

interface RawGitHubRelease {
  tag_name: string;
  name: string | null;
  published_at: string;
  html_url: string;
  prerelease: boolean;
  assets?: Array<{
    name: string;
    browser_download_url: string;
    size: number;
    download_count: number;
  }>;
}

function mapRelease(
  raw: RawGitHubRelease,
  repoUsed: string,
  usedFallback: boolean,
): ReleaseInfo {
  const assets: ReleaseAsset[] = (raw.assets || []).map((asset) => ({
    name: asset.name,
    downloadUrl: asset.browser_download_url,
    size: asset.size,
    downloadCount: asset.download_count,
  }));

  const apkAsset =
    assets.find((a) => a.name.toLowerCase().endsWith('.apk')) || assets[0] || null;

  return {
    tagName: raw.tag_name,
    name: raw.name || raw.tag_name,
    publishedAt: raw.published_at,
    htmlUrl: raw.html_url,
    prerelease: Boolean(raw.prerelease),
    repoUsed,
    usedFallback,
    apkAsset,
    assets,
  };
}

async function queryRepoLatestRelease(
  owner: string,
  repo: string,
  token: string,
): Promise<RawGitHubRelease | null> {
  try {
    return await githubFetch<RawGitHubRelease>(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases/latest`,
      token,
    );
  } catch (error) {
    if (error instanceof GitHubApiError && error.status === 404) {
      // Fallback to first release in list (handles repos that only have prereleases)
      try {
        const list = await githubFetch<RawGitHubRelease[]>(
          `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/releases?per_page=1`,
          token,
        );
        return list.length > 0 ? list[0] : null;
      } catch {
        return null;
      }
    }
    throw error;
  }
}

export async function fetchLatestReleaseWithFallback(
  owner: string,
  releaseRepo: string,
  sourceRepo: string,
  token: string,
): Promise<ReleaseInfo | null> {
  const primary = await queryRepoLatestRelease(owner, releaseRepo, token);
  if (primary) {
    return mapRelease(primary, releaseRepo, false);
  }

  if (sourceRepo && sourceRepo !== releaseRepo) {
    const fallback = await queryRepoLatestRelease(owner, sourceRepo, token);
    if (fallback) {
      return mapRelease(fallback, sourceRepo, true);
    }
  }

  return null;
}

export async function fetchRepoWorkflowsAndRuns(
  owner: string,
  sourceRepo: string,
  token: string,
): Promise<{
  defaultBranch: string;
  workflows: WorkflowItem[];
  recentRuns: WorkflowRunItem[];
}> {
  const repoMetaPromise = githubFetch<{default_branch?: string}>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(sourceRepo)}`,
    token,
  ).catch(() => ({default_branch: 'main'}));

  const workflowsPromise = githubFetch<{
    workflows?: Array<{
      id: number;
      name: string;
      path: string;
      state: string;
      html_url: string;
    }>;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(sourceRepo)}/actions/workflows`,
    token,
  );

  const runsPromise = githubFetch<{
    workflow_runs?: Array<{
      id: number;
      name: string;
      status: string;
      conclusion: string | null;
      html_url: string;
      created_at: string;
      head_branch: string;
    }>;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(sourceRepo)}/actions/runs?per_page=5`,
    token,
  ).catch(() => ({workflow_runs: []}));

  const [repoMeta, workflowsData, runsData] = await Promise.all([
    repoMetaPromise,
    workflowsPromise,
    runsPromise,
  ]);

  return {
    defaultBranch: repoMeta.default_branch || 'main',
    workflows: (workflowsData.workflows || []).map((wf) => ({
      id: wf.id,
      name: wf.name,
      path: wf.path,
      state: wf.state,
      htmlUrl: wf.html_url,
    })),
    recentRuns: (runsData.workflow_runs || []).map((run) => ({
      id: run.id,
      name: run.name,
      status: run.status,
      conclusion: run.conclusion,
      htmlUrl: run.html_url,
      createdAt: run.created_at,
      headBranch: run.head_branch,
    })),
  };
}

export async function triggerWorkflowDispatch(
  owner: string,
  sourceRepo: string,
  workflowId: number,
  ref: string,
  token: string,
): Promise<void> {
  await githubFetch<void>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      sourceRepo,
    )}/actions/workflows/${workflowId}/dispatches`,
    token,
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ref: ref || 'main'}),
    },
  );
}
