import type {AppControlProfile, AppsConfigSchema, GitHubSettings} from '../types/control';

export const APP_VERSION = '1.1.0';
export const HIKARI_DECK_LIVE_URL = 'https://debnathrahul18182112-lab.github.io/Hikari-Deck/';

export const COMMIT_MESSAGE_UPDATE = 'Update remote config from Eclipse Core';
export const COMMIT_MESSAGE_INIT = 'Initialize remote config from Eclipse Core';

export const DEFAULT_GITHUB_SETTINGS: GitHubSettings = {
  owner: 'debnathrahul18182112-lab',
  controlRepo: 'Hikari-Deck',
  configPath: 'remote-control/apps-config.json',
  branch: 'main',
};

export const COMMON_FLAG_PRESETS: Array<{key: string; description: string}> = [
  {key: 'show_labs_tab', description: 'Expose dynamic WebView Labs tools tab in the app'},
  {key: 'enable_ai_fallback', description: 'Allow secondary AI model fallback when primary endpoint fails'},
  {key: 'enable_beta_ui', description: 'Opt users into experimental interface components'},
  {key: 'enable_auto_update_check', description: 'Check GitHub Releases on launch for newer APK tags'},
  {key: 'enable_telemetry_lite', description: 'Allow lightweight crash diagnostics'},
];

export const DEFAULT_APP_PROFILES: AppControlProfile[] = [
  {
    id: 'akari',
    name: 'AKARI',
    sourceRepo: 'AKARI',
    releaseRepo: 'AKARI-RELEASE',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'AKARI services are undergoing scheduled maintenance. Please check back shortly.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'AKARI Update Available',
      message: 'A new build is live on HikariDeck with faster streaming and stability fixes.',
      severity: 'update',
      actionUrl: HIKARI_DECK_LIVE_URL,
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: true,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#8B5CF6',
      api_base_url: 'https://api.example.com/akari',
      ai_models: 'gemini-2.5-flash,gemini-2.5-pro',
    },
    labsModules: [],
  },
  {
    id: 'auraplay',
    name: 'AuraPlay',
    sourceRepo: 'AURA-PLAY',
    releaseRepo: 'AURA-PLAY-RELEASE',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'AuraPlay media relays are currently under maintenance.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'AuraPlay Notice',
      message: 'Audio engine optimizations are rolling out in the latest release.',
      severity: 'info',
      actionUrl: HIKARI_DECK_LIVE_URL,
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: false,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#22D3EE',
      stream_mirrors: 'mirror1.example.com,mirror2.example.com',
    },
    labsModules: [],
  },
  {
    id: 'komatrack',
    name: 'KomaTrack',
    sourceRepo: 'KomaTrack',
    releaseRepo: 'KomaTrack',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'KomaTrack sync is temporarily paused for maintenance.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'KomaTrack Sync',
      message: 'Tracker metadata sync has been updated.',
      severity: 'info',
      actionUrl: '',
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: true,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#6366F1',
      tracker_endpoints: 'https://graphql.anilist.co,https://api.jikan.moe/v4',
    },
    labsModules: [],
  },
  {
    id: 'yomi',
    name: 'Yomi (KomaVault)',
    sourceRepo: 'KomaVault',
    releaseRepo: 'KomaVault',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'Yomi catalog resolvers are temporarily offline for maintenance.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'Yomi Reader Update',
      message: 'New reader domain resolvers have been refreshed.',
      severity: 'update',
      actionUrl: HIKARI_DECK_LIVE_URL,
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: false,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#A855F7',
      reader_domains: 'reader.example.org,mirror.example.org',
    },
    labsModules: [],
  },
  {
    id: 'kana',
    name: 'Kana (KomaTL)',
    sourceRepo: 'KomaTL',
    releaseRepo: 'KomaTL',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'Kana translation endpoints are currently under maintenance.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'Translation Engine Notice',
      message: 'OCR and translation fallback models have been refreshed.',
      severity: 'info',
      actionUrl: '',
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: true,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#EC4899',
      ai_models: 'gemini-2.5-flash,gemini-2.0-flash-lite',
    },
    labsModules: [],
  },
  {
    id: 'hypershield',
    name: 'HyperShield',
    sourceRepo: 'HyperShield',
    releaseRepo: 'HyperShield',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'HyperShield protection definitions are being updated.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'Security Definitions Updated',
      message: 'Latest filter rules and telemetry protections are active.',
      severity: 'info',
      actionUrl: '',
    },
    featureFlags: {
      show_labs_tab: false,
      enable_ai_fallback: false,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#10B981',
      blocklist_sources: 'https://filters.example.net/core.txt',
    },
    labsModules: [],
  },
  {
    id: 'secretnote',
    name: 'SecretNote',
    sourceRepo: 'Secret-Note',
    releaseRepo: 'Secret-Note',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'SecretNote vault services are temporarily under maintenance.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'Vault Backup Reminder',
      message: 'Remember to export your encrypted backup before major upgrades.',
      severity: 'warning',
      actionUrl: '',
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: false,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#F59E0B',
      encryption_profile: 'AES-256-GCM',
    },
    labsModules: [],
  },
  {
    id: 'cstudio',
    name: 'C Studio',
    sourceRepo: 'C-compiler-',
    releaseRepo: 'C-compiler-',
    iconUrl: '',
    maintenanceMode: false,
    maintenanceMessage: 'C Studio remote toolchain resources are temporarily unavailable.',
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: 'Toolchain Notice',
      message: 'Updated standard headers and compiler snippets are ready.',
      severity: 'info',
      actionUrl: '',
    },
    featureFlags: {
      show_labs_tab: true,
      enable_ai_fallback: true,
      enable_beta_ui: false,
    },
    variables: {
      primary_accent: '#38BDF8',
      default_compiler_flags: '-Wall,-Wextra,-O2,-std=c17',
    },
    labsModules: [],
  },
];

export function createDefaultAppsConfig(): AppsConfigSchema {
  const apps: Record<string, AppControlProfile> = {};
  for (const profile of DEFAULT_APP_PROFILES) {
    apps[profile.id] = structuredClone(profile);
  }
  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    updatedBy: 'Eclipse Core',
    apps,
  };
}

export function createEmptyAppProfile(
  id: string,
  name: string,
  sourceRepo: string,
  releaseRepo: string,
  iconUrl: string = '',
): AppControlProfile {
  return {
    id,
    name,
    sourceRepo,
    releaseRepo: releaseRepo || sourceRepo,
    iconUrl,
    maintenanceMode: false,
    maintenanceMessage: `${name} is undergoing scheduled maintenance. Please check back shortly.`,
    minVersionCode: null,
    updateUrl: '',
    notice: {
      enabled: false,
      title: '',
      message: '',
      severity: 'info',
      actionUrl: '',
    },
    featureFlags: {
      show_labs_tab: false,
      enable_beta_ui: false,
    },
    variables: {},
    labsModules: [],
  };
}

export function normalizeAppsConfig(raw: unknown): AppsConfigSchema {
  const fallback = createDefaultAppsConfig();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const candidate = raw as Partial<AppsConfigSchema>;
  const rawApps = candidate.apps && typeof candidate.apps === 'object' ? candidate.apps : {};
  const normalizedApps: Record<string, AppControlProfile> = {};

  for (const [key, value] of Object.entries(rawApps)) {
    if (!value || typeof value !== 'object') continue;
    const item = value as Partial<AppControlProfile>;
    const defaultMatch = DEFAULT_APP_PROFILES.find((p) => p.id === key);
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : key;
    const name =
      typeof item.name === 'string' && item.name.trim()
        ? item.name.trim()
        : (defaultMatch?.name ?? id);
    const sourceRepo =
      typeof item.sourceRepo === 'string' && item.sourceRepo.trim()
        ? item.sourceRepo.trim()
        : (defaultMatch?.sourceRepo ?? name);
    const releaseRepo =
      typeof item.releaseRepo === 'string' && item.releaseRepo.trim()
        ? item.releaseRepo.trim()
        : (defaultMatch?.releaseRepo ?? sourceRepo);

    const severity =
      item.notice?.severity === 'warning' || item.notice?.severity === 'update'
        ? item.notice.severity
        : 'info';

    const parsedMinVersion =
      typeof item.minVersionCode === 'number' && Number.isFinite(item.minVersionCode) && item.minVersionCode > 0
        ? Math.floor(item.minVersionCode)
        : null;

    const featureFlags: Record<string, boolean> = {};
    if (item.featureFlags && typeof item.featureFlags === 'object') {
      for (const [fk, fv] of Object.entries(item.featureFlags)) {
        featureFlags[fk] = Boolean(fv);
      }
    }

    const variables: Record<string, string> = {};
    if (item.variables && typeof item.variables === 'object') {
      for (const [vk, vv] of Object.entries(item.variables)) {
        variables[vk] = vv == null ? '' : String(vv);
      }
    }

    const labsModules = Array.isArray(item.labsModules)
      ? item.labsModules
          .filter((m) => m && typeof m === 'object')
          .map((m, index) => ({
            id: typeof m.id === 'string' && m.id.trim() ? m.id.trim() : `module_${index + 1}`,
            title: typeof m.title === 'string' ? m.title : 'Untitled Module',
            description: typeof m.description === 'string' ? m.description : '',
            enabled: Boolean(m.enabled),
            mode: m.mode === 'inline_html' ? ('inline_html' as const) : ('url' as const),
            content: typeof m.content === 'string' ? m.content : '',
          }))
      : [];

    normalizedApps[id] = {
      id,
      name,
      sourceRepo,
      releaseRepo,
      iconUrl: typeof item.iconUrl === 'string' ? item.iconUrl.trim() : '',
      maintenanceMode: Boolean(item.maintenanceMode),
      maintenanceMessage:
        typeof item.maintenanceMessage === 'string' ? item.maintenanceMessage : '',
      minVersionCode: parsedMinVersion,
      updateUrl: typeof item.updateUrl === 'string' ? item.updateUrl.trim() : '',
      notice: {
        enabled: Boolean(item.notice?.enabled),
        title: typeof item.notice?.title === 'string' ? item.notice.title : '',
        message: typeof item.notice?.message === 'string' ? item.notice.message : '',
        severity,
        actionUrl: typeof item.notice?.actionUrl === 'string' ? item.notice.actionUrl : '',
      },
      featureFlags,
      variables,
      labsModules,
    };
  }

  if (Object.keys(normalizedApps).length === 0) {
    return fallback;
  }

  return {
    schemaVersion: typeof candidate.schemaVersion === 'number' ? candidate.schemaVersion : 1,
    updatedAt:
      typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date().toISOString(),
    updatedBy: typeof candidate.updatedBy === 'string' ? candidate.updatedBy : 'Eclipse Core',
    apps: normalizedApps,
  };
}
