import {DEFAULT_GITHUB_SETTINGS, normalizeAppsConfig} from '../data/defaultApps';
import type {AppsConfigSchema, GitHubSettings, VaultState} from '../types/control';

const KEY_VAULT = 'eclipse_core_vault_v1';
const KEY_SETTINGS = 'eclipse_core_github_settings_v1';
const KEY_CACHE_CONFIG = 'eclipse_core_cached_config_v1';
const KEY_CACHE_SHA = 'eclipse_core_cached_sha_v1';

export function loadVault(): VaultState | null {
  try {
    const raw = localStorage.getItem(KEY_VAULT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VaultState>;
    if (typeof parsed.pin !== 'string' || !/^\d{4}$/.test(parsed.pin)) {
      return null;
    }
    return {
      pin: parsed.pin,
      token: typeof parsed.token === 'string' ? parsed.token : '',
      sandboxMode: Boolean(parsed.sandboxMode),
    };
  } catch {
    return null;
  }
}

export function saveVault(vault: VaultState): void {
  localStorage.setItem(KEY_VAULT, JSON.stringify(vault));
}

export function clearVault(): void {
  localStorage.removeItem(KEY_VAULT);
  localStorage.removeItem(KEY_CACHE_SHA);
}

const LEGACY_GITHUB_OWNER = 'debnathrahul18182112-lab';

export function loadGitHubSettings(): GitHubSettings {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return {...DEFAULT_GITHUB_SETTINGS};
    const parsed = JSON.parse(raw) as Partial<GitHubSettings>;
    const rawOwner = typeof parsed.owner === 'string' ? parsed.owner.trim() : '';
    const migratedOwner =
      !rawOwner || rawOwner === LEGACY_GITHUB_OWNER ? DEFAULT_GITHUB_SETTINGS.owner : rawOwner;
    const next: GitHubSettings = {
      owner: migratedOwner,
      controlRepo:
        typeof parsed.controlRepo === 'string' && parsed.controlRepo.trim()
          ? parsed.controlRepo.trim()
          : DEFAULT_GITHUB_SETTINGS.controlRepo,
      configPath:
        typeof parsed.configPath === 'string' && parsed.configPath.trim()
          ? parsed.configPath.trim()
          : DEFAULT_GITHUB_SETTINGS.configPath,
      branch:
        typeof parsed.branch === 'string' && parsed.branch.trim()
          ? parsed.branch.trim()
          : DEFAULT_GITHUB_SETTINGS.branch,
    };
    if (rawOwner === LEGACY_GITHUB_OWNER) {
      localStorage.setItem(KEY_SETTINGS, JSON.stringify(next));
    }
    return next;
  } catch {
    return {...DEFAULT_GITHUB_SETTINGS};
  }
}

export function saveGitHubSettings(settings: GitHubSettings): void {
  localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
}

export function loadCachedConfig(): {config: AppsConfigSchema | null; sha: string | null} {
  try {
    const raw = localStorage.getItem(KEY_CACHE_CONFIG);
    const sha = localStorage.getItem(KEY_CACHE_SHA);
    if (!raw) return {config: null, sha};
    const migratedRaw = raw.includes(LEGACY_GITHUB_OWNER)
      ? raw.split(LEGACY_GITHUB_OWNER).join(DEFAULT_GITHUB_SETTINGS.owner)
      : raw;
    if (migratedRaw !== raw) {
      localStorage.setItem(KEY_CACHE_CONFIG, migratedRaw);
    }
    return {config: normalizeAppsConfig(JSON.parse(migratedRaw)), sha};
  } catch {
    return {config: null, sha: null};
  }
}

export function saveCachedConfig(config: AppsConfigSchema, sha: string | null): void {
  try {
    localStorage.setItem(KEY_CACHE_CONFIG, JSON.stringify(config));
    if (sha) {
      localStorage.setItem(KEY_CACHE_SHA, sha);
    }
  } catch {
    // Ignore storage quota errors
  }
}
