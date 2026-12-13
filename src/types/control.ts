export type NoticeSeverity = 'info' | 'warning' | 'update';

export type LabsModuleMode = 'url' | 'inline_html';

export interface NoticeConfig {
  enabled: boolean;
  title: string;
  message: string;
  severity: NoticeSeverity;
  actionUrl: string;
}

export interface LabsModule {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  mode: LabsModuleMode;
  content: string;
}

export interface AppControlProfile {
  id: string;
  name: string;
  sourceRepo: string;
  releaseRepo: string;
  iconUrl: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  minVersionCode: number | null;
  updateUrl: string;
  notice: NoticeConfig;
  featureFlags: Record<string, boolean>;
  variables: Record<string, string>;
  labsModules: LabsModule[];
}

export interface AppsConfigSchema {
  schemaVersion: number;
  updatedAt: string;
  updatedBy: string;
  apps: Record<string, AppControlProfile>;
}

export interface GitHubSettings {
  owner: string;
  controlRepo: string;
  configPath: string;
  branch: string;
}

export interface VaultState {
  pin: string;
  token: string;
  sandboxMode: boolean;
}

export interface ReleaseAsset {
  name: string;
  downloadUrl: string;
  size: number;
  downloadCount: number;
}

export interface ReleaseInfo {
  tagName: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  prerelease: boolean;
  repoUsed: string;
  usedFallback: boolean;
  apkAsset: ReleaseAsset | null;
  assets: ReleaseAsset[];
}

export interface WorkflowItem {
  id: number;
  name: string;
  path: string;
  state: string;
  htmlUrl: string;
}

export interface WorkflowRunItem {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  commitMessage: string;
  htmlUrl: string;
  createdAt: string;
  headBranch: string;
}

export interface RepoTextFile {
  path: string;
  content: string;
  sha: string;
  htmlUrl?: string;
}

export interface GradleVersionInfo {
  versionCode: number | null;
  versionName: string;
}

export type MainTab = 'apps' | 'editor' | 'json' | 'settings';
export type EditorSection = 'overview' | 'flags' | 'variables' | 'labs' | 'releases';
