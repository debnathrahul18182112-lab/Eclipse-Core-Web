import {
  COMMIT_MESSAGE_INIT,
  COMMIT_MESSAGE_UPDATE,
  createDefaultAppsConfig,
  normalizeAppsConfig,
} from '../data/defaultApps';
import type {
  AppsConfigSchema,
  GitHubSettings,
  GradleVersionInfo,
  ReleaseAsset,
  ReleaseInfo,
  RepoTextFile,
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

export function buildRawFileUrl(owner: string, repo: string, branch: string, filePath: string): string {
  const cleanPath = filePath.replace(/^\/+/, '');
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${cleanPath}`;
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

export async function fetchRepoTextFile(
  owner: string,
  repo: string,
  filePath: string,
  branch: string,
  token: string,
): Promise<RepoTextFile | null> {
  const encodedPath = encodePathSegments(filePath);
  const endpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo,
  )}/contents/${encodedPath}?ref=${encodeURIComponent(branch || 'main')}`;

  try {
    const file = await githubFetch<{
      path: string;
      content: string;
      sha: string;
      html_url?: string;
    }>(endpoint, token);

    return {
      path: file.path || filePath,
      content: decodeBase64Utf8(file.content || ''),
      sha: file.sha,
      htmlUrl: file.html_url,
    };
  } catch (error) {
    if (error instanceof GitHubApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function commitRepoTextFile(
  owner: string,
  repo: string,
  filePath: string,
  content: string,
  branch: string,
  sha: string | null,
  message: string,
  token: string,
): Promise<CommitResult> {
  const encodedPath = encodePathSegments(filePath);
  const endpoint = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
    repo,
  )}/contents/${encodedPath}`;

  const body: Record<string, string> = {
    message,
    content: encodeBase64Utf8(content),
    branch: branch || 'main',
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

/**
 * Score candidate icon paths returned by GitHub Git Trees API so highest-resolution
 * Android mipmap launcher icons (xxxhdpi -> xxhdpi -> xhdpi) or root icon/logo PNGs win.
 */
function scoreIconPath(path: string): number {
  const lower = path.toLowerCase();
  if (!/\.(png|webp)$/i.test(lower)) return -1;

  const fileName = lower.split('/').pop() || '';
  const isLauncher = fileName.startsWith('ic_launcher');
  const isForegroundOrMono =
    fileName.includes('foreground') ||
    fileName.includes('monochrome') ||
    fileName.includes('background');

  if (isLauncher) {
    let score = 500;
    if (lower.includes('mipmap-xxxhdpi')) score += 400;
    else if (lower.includes('mipmap-xxhdpi')) score += 340;
    else if (lower.includes('mipmap-xhdpi')) score += 280;
    else if (lower.includes('mipmap-hdpi')) score += 220;
    else if (lower.includes('mipmap-mdpi')) score += 160;
    else if (lower.includes('drawable')) score += 120;

    if (fileName === 'ic_launcher.png' || fileName === 'ic_launcher.webp') score += 60;
    else if (fileName === 'ic_launcher_round.png' || fileName === 'ic_launcher_round.webp')
      score += 45;
    if (isForegroundOrMono) score -= 120;
    if (lower.endsWith('.png')) score += 10;
    return score;
  }

  if (
    fileName === 'icon.png' ||
    fileName === 'logo.png' ||
    fileName === 'app_icon.png' ||
    fileName === 'ic_app_icon.png' ||
    fileName === 'pwa-512x512.png' ||
    fileName === 'icon.webp' ||
    fileName === 'logo.webp'
  ) {
    let score = 320;
    if (fileName === 'icon.png' || fileName === 'logo.png') score += 40;
    if (lower.includes('assets') || lower.includes('res/') || lower.includes('public/')) {
      score += 20;
    }
    return score;
  }

  return -1;
}

export async function detectAppIconUrl(
  owner: string,
  sourceRepo: string,
  token: string,
): Promise<string | null> {
  const repoMeta = await githubFetch<{default_branch?: string}>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(sourceRepo)}`,
    token,
  ).catch(() => ({default_branch: 'main'}));

  const branch = repoMeta.default_branch || 'main';
  const tree = await githubFetch<{
    tree?: Array<{path: string; type: string}>;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      sourceRepo,
    )}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    token,
  );

  let bestPath: string | null = null;
  let bestScore = -1;

  for (const item of tree.tree || []) {
    if (item.type !== 'blob' || !item.path) continue;
    const score = scoreIconPath(item.path);
    if (score > bestScore) {
      bestScore = score;
      bestPath = item.path;
    }
  }

  if (!bestPath) return null;
  return buildRawFileUrl(owner, sourceRepo, branch, bestPath);
}

/**
 * Fetches app/build.gradle.kts first; if 404, automatically falls back to app/build.gradle.
 */
export async function fetchAndroidGradleFile(
  owner: string,
  repo: string,
  branch: string,
  token: string,
): Promise<RepoTextFile | null> {
  const ktsFile = await fetchRepoTextFile(owner, repo, 'app/build.gradle.kts', branch, token);
  if (ktsFile) {
    return ktsFile;
  }
  return fetchRepoTextFile(owner, repo, 'app/build.gradle', branch, token);
}

interface TextSpanMatch {
  value: string;
  start: number;
  end: number;
}

/**
 * Returns the index of an inline // comment outside of single/double quotes, or line.length.
 */
function findInlineCommentIndex(line: string): number {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') {
      inSingle = !inSingle;
    } else if (ch === '"' && !inSingle && prev !== '\\') {
      inDouble = !inDouble;
    } else if (ch === '/' && !inSingle && !inDouble && line[i + 1] === '/') {
      return i;
    }
  }
  return line.length;
}

function findVersionCodeSpanInSegment(segment: string): TextSpanMatch | null {
  // 1. Direct literal: versionCode = 23 or versionCode 23 (optionally parenthesized)
  const direct = segment.match(/^(\s*versionCode(?:\s*=\s*|\s+)\(?\s*)(\d+)\b/);
  if (direct) {
    const start = direct[1].length;
    return {value: direct[2], start, end: start + direct[2].length};
  }

  // 2. Elvis (?: 23), ternary (: 23), or getOrElse(23) fallback expressions
  const fallbackPatterns = [
    /(?:\?:|(?<!\?):)\s*\(?\s*(\d+)\b/g,
    /\bgetOrElse\s*\(\s*(\d+)\s*\)/g,
    /\bdefaultValue\s*=\s*(\d+)\b/g,
  ];
  for (const re of fallbackPatterns) {
    let lastMatch: RegExpExecArray | null = null;
    let m: RegExpExecArray | null;
    while ((m = re.exec(segment)) !== null) {
      lastMatch = m;
    }
    if (lastMatch && lastMatch.index !== undefined) {
      const value = lastMatch[1];
      const offsetInMatch = lastMatch[0].lastIndexOf(value);
      const start = lastMatch.index + offsetInMatch;
      return {value, start, end: start + value.length};
    }
  }

  // 3. Property expression fallback: pick last standalone integer literal after findProperty/property/getenv
  if (/\b(?:findProperty|hasProperty|gradleProperty|property|getenv)\b/.test(segment)) {
    const numRe = /\b(\d+)\b/g;
    let lastMatch: RegExpExecArray | null = null;
    let m: RegExpExecArray | null;
    while ((m = numRe.exec(segment)) !== null) {
      lastMatch = m;
    }
    if (lastMatch && lastMatch.index !== undefined) {
      const value = lastMatch[1];
      return {value, start: lastMatch.index, end: lastMatch.index + value.length};
    }
  }

  return null;
}

function findVersionNameSpanInSegment(segment: string): TextSpanMatch | null {
  // 1. Direct literal: versionName = "1.0.0", versionName "1.0.0", versionName '1.0.0'
  const direct = segment.match(/^(\s*versionName(?:\s*=\s*|\s+)\(?\s*)(["'])([^"']+)(\2)/);
  if (direct) {
    const start = direct[1].length + direct[2].length;
    return {value: direct[3], start, end: start + direct[3].length};
  }

  // 2. Elvis (?: "1.0.0" / ?: '1.0.0'), ternary (: '1.0.0'), or getOrElse("1.0.0")
  const fallbackPatterns = [
    /(?:\?:|(?<!\?):)\s*\(?\s*(["'])([^"']+)\1/g,
    /\bgetOrElse\s*\(\s*(["'])([^"']+)\1\s*\)/g,
    /\bdefaultValue\s*=\s*(["'])([^"']+)\1/g,
  ];
  for (const re of fallbackPatterns) {
    let lastMatch: RegExpExecArray | null = null;
    let m: RegExpExecArray | null;
    while ((m = re.exec(segment)) !== null) {
      lastMatch = m;
    }
    if (lastMatch && lastMatch.index !== undefined) {
      const quote = lastMatch[1];
      const value = lastMatch[2];
      const quoted = `${quote}${value}${quote}`;
      const offsetInMatch = lastMatch[0].lastIndexOf(quoted);
      const start = lastMatch.index + offsetInMatch + 1;
      return {value, start, end: start + value.length};
    }
  }

  // 3. Property expression fallback: pick the last quoted string literal (after property key)
  if (/\b(?:findProperty|hasProperty|gradleProperty|property|getenv)\b/.test(segment)) {
    const quoteRe = /(["'])([^"']+)\1/g;
    const matches: RegExpExecArray[] = [];
    let m: RegExpExecArray | null;
    while ((m = quoteRe.exec(segment)) !== null) {
      matches.push(m);
    }
    if (matches.length >= 2) {
      const last = matches[matches.length - 1];
      const start = last.index + 1;
      return {value: last[2], start, end: start + last[2].length};
    }
  }

  return null;
}

function locateGradleFieldSpan(
  gradleText: string,
  field: 'versionCode' | 'versionName',
): TextSpanMatch | null {
  const lineStartRe =
    field === 'versionCode'
      ? /^\s*versionCode(?:\s*=|\s+)/
      : /^\s*versionName(?:\s*=|\s+)/;
  const matcher =
    field === 'versionCode' ? findVersionCodeSpanInSegment : findVersionNameSpanInSegment;

  // Walk text preserving exact CRLF/LF offsets
  let cursor = 0;
  let inBlockComment = false;
  const lines = gradleText.split(/(\r?\n)/);

  for (let i = 0; i < lines.length; i += 2) {
    const line = lines[i];
    const sep = lines[i + 1] ?? '';
    const lineOffset = cursor;
    cursor += line.length + sep.length;

    const trimmed = line.trim();
    if (inBlockComment) {
      if (trimmed.includes('*/')) {
        inBlockComment = false;
      }
      continue;
    }
    if (trimmed.startsWith('/*')) {
      if (!trimmed.includes('*/')) {
        inBlockComment = true;
      }
      continue;
    }
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) {
      continue;
    }

    if (!lineStartRe.test(line)) {
      continue;
    }

    const codeOnly = line.slice(0, findInlineCommentIndex(line));
    const singleLineMatch = matcher(codeOnly);
    if (singleLineMatch) {
      return {
        value: singleLineMatch.value,
        start: lineOffset + singleLineMatch.start,
        end: lineOffset + singleLineMatch.end,
      };
    }

    // Handle multi-line fallback expressions (up to 3 continuation lines)
    let combined = line;
    let combinedCursor = cursor;
    for (let lookahead = 1; lookahead <= 3 && i + lookahead * 2 < lines.length; lookahead++) {
      const prevSep = lines[i + (lookahead - 1) * 2 + 1] ?? '';
      const nextLine = lines[i + lookahead * 2];
      const nextCode = nextLine.slice(0, findInlineCommentIndex(nextLine));
      combined += prevSep + nextCode;
      const multiMatch = matcher(combined);
      if (multiMatch) {
        return {
          value: multiMatch.value,
          start: lineOffset + multiMatch.start,
          end: lineOffset + multiMatch.end,
        };
      }
      combinedCursor += nextLine.length + (lines[i + lookahead * 2 + 1] ?? '').length;
    }
    void combinedCursor;
  }

  return null;
}

/**
 * Safely parse versionCode and versionName from app/build.gradle.kts or app/build.gradle,
 * supporting Kotlin DSL, Groovy DSL (single/double quotes), and findProperty fallback expressions.
 */
export function parseGradleVersions(gradleText: string): GradleVersionInfo {
  const codeSpan = locateGradleFieldSpan(gradleText, 'versionCode');
  const nameSpan = locateGradleFieldSpan(gradleText, 'versionName');
  return {
    versionCode: codeSpan ? Number.parseInt(codeSpan.value, 10) : null,
    versionName: nameSpan ? nameSpan.value : '',
  };
}

/**
 * Surgically updates ONLY versionCode and versionName in app/build.gradle.kts or app/build.gradle,
 * preserving signingConfigs, namespace, applicationId, plugins, findProperty expressions, and quotes.
 */
export function patchGradleVersions(
  gradleText: string,
  nextVersionCode: number,
  nextVersionName: string,
): string {
  const codeSpan = locateGradleFieldSpan(gradleText, 'versionCode');
  const nameSpan = locateGradleFieldSpan(gradleText, 'versionName');

  if (!codeSpan) {
    throw new Error('Could not locate versionCode in Gradle build file.');
  }
  if (!nameSpan) {
    throw new Error('Could not locate versionName in Gradle build file.');
  }

  // Apply replacements from end to start so earlier character offsets remain exact
  const edits: Array<{start: number; end: number; replacement: string}> = [
    {start: codeSpan.start, end: codeSpan.end, replacement: String(Math.floor(nextVersionCode))},
    {start: nameSpan.start, end: nameSpan.end, replacement: nextVersionName.trim()},
  ].sort((a, b) => b.start - a.start);

  let result = gradleText;
  for (const edit of edits) {
    result = `${result.slice(0, edit.start)}${edit.replacement}${result.slice(edit.end)}`;
  }
  return result;
}

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Replaces versioned release tags (e.g. v1.0.0 -> v1.1.0) inside apkUrl / downloadUrl
 * so remote.json never points at a stale APK tag and causes an update loop.
 */
export function replaceVersionTagInUrl(
  url: string,
  previousVersionName: string | undefined,
  nextVersionName: string,
): string {
  const nextClean = nextVersionName.trim().replace(/^v/i, '');
  if (!url.trim() || !nextClean) return url;

  let updated = url;
  const prevClean = (previousVersionName || '').trim().replace(/^v/i, '');

  // 1. Replace explicit previous version occurrences first (with or without v prefix)
  if (prevClean && prevClean !== nextClean) {
    const escapedPrev = escapeRegExp(prevClean);
    const prevWithV = new RegExp(`([vV])${escapedPrev}(?=[/\\-_.]|$)`, 'g');
    updated = updated.replace(prevWithV, `$1${nextClean}`);

    const prevBare = new RegExp(`(?<=[/\\-_])${escapedPrev}(?=[/\\-_.]|$)`, 'g');
    updated = updated.replace(prevBare, nextClean);
  }

  // 2. Catch any remaining standard versioned tags like /v1.2.3/ or -v1.2.3.apk
  const genericTagRe =
    /(?<=[/\-_])([vV])(\d+\.\d+(?:\.\d+)*(?:[-+][0-9A-Za-z.-]+)?)(?=[/\-_]|(?:\.apk)|$)/g;
  updated = updated.replace(genericTagRe, `$1${nextClean}`);

  return updated;
}

/**
 * Updates remote.json while preserving existing keys and refreshing versioned tags
 * inside apkUrl and downloadUrl so clients never enter an update loop.
 */
export function patchRemoteJson(
  existingText: string | null,
  params: {
    versionCode: number;
    versionName: string;
    releaseNotes: string;
    previousVersionName?: string;
  },
): string {
  let base: Record<string, unknown> = {};
  if (existingText && existingText.trim()) {
    try {
      const parsed = JSON.parse(existingText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = parsed as Record<string, unknown>;
      }
    } catch {
      base = {};
    }
  }

  const prevVersion =
    params.previousVersionName?.trim() ||
    (typeof base.versionName === 'string' ? base.versionName.trim() : '');
  const trimmedNextVersion = params.versionName.trim();

  const next: Record<string, unknown> = {
    ...base,
    versionCode: Math.floor(params.versionCode),
    versionName: trimmedNextVersion,
    releaseNotes: params.releaseNotes.trim(),
    updatedAt: new Date().toISOString(),
  };

  if (typeof base.apkUrl === 'string' && base.apkUrl.trim()) {
    next.apkUrl = replaceVersionTagInUrl(base.apkUrl, prevVersion, trimmedNextVersion);
  }
  if (typeof base.downloadUrl === 'string' && base.downloadUrl.trim()) {
    next.downloadUrl = replaceVersionTagInUrl(base.downloadUrl, prevVersion, trimmedNextVersion);
  }

  return `${JSON.stringify(next, null, 2)}\n`;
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
      display_title?: string;
      status: string;
      conclusion: string | null;
      html_url: string;
      created_at: string;
      head_branch: string;
      head_commit?: {
        message?: string;
      };
    }>;
  }>(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(sourceRepo)}/actions/runs?per_page=3`,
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
    recentRuns: (runsData.workflow_runs || []).map((run) => {
      const rawMessage = run.head_commit?.message || run.display_title || run.name;
      const firstLine = rawMessage.split('\n')[0].trim();
      return {
        id: run.id,
        name: run.name,
        status: run.status,
        conclusion: run.conclusion,
        commitMessage: firstLine || run.name,
        htmlUrl: run.html_url,
        createdAt: run.created_at,
        headBranch: run.head_branch,
      };
    }),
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
