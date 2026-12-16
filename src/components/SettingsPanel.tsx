import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {useState} from 'react';
import {APP_VERSION, DEFAULT_GITHUB_SETTINGS, HIKARI_DECK_LIVE_URL} from '../data/defaultApps';
import {buildRawConfigUrl, verifyGitHubToken} from '../services/github';
import type {GitHubSettings, VaultState} from '../types/control';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsPanelProps {
  settings: GitHubSettings;
  vault: VaultState;
  githubLogin: string | null;
  onSaveSettings: (next: GitHubSettings) => void;
  onUpdateVault: (next: VaultState) => void;
  onLockApp: () => void;
  onWipeVault: () => void;
  onSyncFromGitHub: () => void;
}

export function SettingsPanel({
  settings,
  vault,
  githubLogin,
  onSaveSettings,
  onUpdateVault,
  onLockApp,
  onWipeVault,
  onSyncFromGitHub,
}: SettingsPanelProps) {
  // Repo settings state
  const [owner, setOwner] = useState(settings.owner);
  const [controlRepo, setControlRepo] = useState(settings.controlRepo);
  const [configPath, setConfigPath] = useState(settings.configPath);
  const [branch, setBranch] = useState(settings.branch);
  const [repoMessage, setRepoMessage] = useState('');

  // PAT state
  const [tokenInput, setTokenInput] = useState(vault.token);
  const [showToken, setShowToken] = useState(false);
  const [verifyingToken, setVerifyingToken] = useState(false);
  const [tokenFeedback, setTokenFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // PIN state
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinFeedback, setPinFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [confirmWipe, setConfirmWipe] = useState(false);

  const previewRawUrl = buildRawConfigUrl({
    owner: owner.trim() || DEFAULT_GITHUB_SETTINGS.owner,
    controlRepo: controlRepo.trim() || DEFAULT_GITHUB_SETTINGS.controlRepo,
    configPath: configPath.trim() || DEFAULT_GITHUB_SETTINGS.configPath,
    branch: branch.trim() || DEFAULT_GITHUB_SETTINGS.branch,
  });

  const handleSaveRepoSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const next: GitHubSettings = {
      owner: owner.trim() || DEFAULT_GITHUB_SETTINGS.owner,
      controlRepo: controlRepo.trim() || DEFAULT_GITHUB_SETTINGS.controlRepo,
      configPath: configPath.trim().replace(/^\/+/, '') || DEFAULT_GITHUB_SETTINGS.configPath,
      branch: branch.trim() || DEFAULT_GITHUB_SETTINGS.branch,
    };
    onSaveSettings(next);
    setRepoMessage('Repository target saved. Syncing remote config...');
    setTimeout(() => {
      onSyncFromGitHub();
    }, 50);
    setTimeout(() => setRepoMessage(''), 3500);
  };

  const handleResetRepoDefaults = () => {
    setOwner(DEFAULT_GITHUB_SETTINGS.owner);
    setControlRepo(DEFAULT_GITHUB_SETTINGS.controlRepo);
    setConfigPath(DEFAULT_GITHUB_SETTINGS.configPath);
    setBranch(DEFAULT_GITHUB_SETTINGS.branch);
    onSaveSettings({...DEFAULT_GITHUB_SETTINGS});
    setRepoMessage('Restored default Hikari-Deck repository coordinates.');
    setTimeout(() => setRepoMessage(''), 3000);
  };

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenFeedback(null);
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      onUpdateVault({
        ...vault,
        token: '',
        sandboxMode: true,
      });
      setTokenFeedback({
        type: 'success',
        text: 'Token cleared. Switched to Local Sandbox mode.',
      });
      return;
    }

    setVerifyingToken(true);
    try {
      const user = await verifyGitHubToken(trimmed);
      onUpdateVault({
        ...vault,
        token: trimmed,
        sandboxMode: false,
      });
      setTokenFeedback({
        type: 'success',
        text: `Connected as @${user.login}. Token saved locally in this browser.`,
      });
      setTimeout(() => onSyncFromGitHub(), 100);
    } catch (err) {
      setTokenFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'GitHub token verification failed.',
      });
    } finally {
      setVerifyingToken(false);
    }
  };

  const handleUpdatePin = (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);
    if (!/^\d{4}$/.test(newPin)) {
      setPinFeedback({type: 'error', text: 'New PIN must be exactly 4 digits.'});
      return;
    }
    if (newPin !== confirmPin) {
      setPinFeedback({type: 'error', text: 'PIN confirmation does not match.'});
      return;
    }
    onUpdateVault({
      ...vault,
      pin: newPin,
    });
    setNewPin('');
    setConfirmPin('');
    setPinFeedback({type: 'success', text: '4-digit Developer PIN updated.'});
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100">
          Settings & Vault
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Configure GitHub target coordinates, Personal Access Token, and local device PIN.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* GitHub Repository Target */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">GitHub Control Target</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Repository and file path where Eclipse Core reads and commits remote app configs.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetRepoDefaults}
              className="min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Defaults</span>
            </button>
          </div>

          <form onSubmit={handleSaveRepoSettings} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300">GitHub Owner</label>
                <input
                  type="text"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">Control Repo</label>
                <input
                  type="text"
                  value={controlRepo}
                  onChange={(e) => setControlRepo(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1.6fr_0.8fr] gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300">Config File Path</label>
                <input
                  type="text"
                  value={configPath}
                  onChange={(e) => setConfigPath(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">Branch</label>
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.06]">
              <p className="text-xs text-zinc-500">Resolved Raw Endpoint</p>
              <p className="mt-1 font-mono text-xs text-cyan-300 break-all">{previewRawUrl}</p>
            </div>

            {repoMessage && (
              <p className="text-xs text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{repoMessage}</span>
              </p>
            )}

            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Target & Sync</span>
            </button>
          </form>
        </section>

        {/* GitHub PAT Management */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">GitHub Access Token</h2>
              <p className="mt-1 text-xs text-zinc-400">
                {githubLogin
                  ? `Authenticated as @${githubLogin} · Stored in browser localStorage only.`
                  : 'No active GitHub PAT · Running in Local Sandbox mode.'}
              </p>
            </div>
            <a
              href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=Eclipse%20Core%20Control%20Center"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0"
            >
              <span>New PAT</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <form onSubmit={handleSaveToken} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300">
                Personal Access Token (<span className="font-mono">repo</span>,{' '}
                <span className="font-mono">workflow</span>)
              </label>
              <div className="mt-1.5 relative">
                <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showToken ? 'text' : 'password'}
                  autoComplete="off"
                  spellCheck={false}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="ghp_... or github_pat_..."
                  className="w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 pl-10 pr-12 font-mono text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((prev) => !prev)}
                  aria-label={showToken ? 'Hide token' : 'Show token'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {tokenFeedback && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                  tokenFeedback.type === 'success'
                    ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
                }`}
              >
                {tokenFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                )}
                <span>{tokenFeedback.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={verifyingToken}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{verifyingToken ? 'Verifying Token...' : 'Verify & Save Token'}</span>
            </button>
          </form>
        </section>

        {/* Local 4-Digit PIN */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <h2 className="text-base font-semibold text-zinc-100">Change Developer PIN</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Update the 4-digit PIN required on the local Developer Lock Screen.
          </p>

          <form onSubmit={handleUpdatePin} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-300">New 4-Digit PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono-tabular text-base tracking-[0.4em] text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-300">Confirm PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="••••"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono-tabular text-base tracking-[0.4em] text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                />
              </div>
            </div>

            {pinFeedback && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  pinFeedback.type === 'success' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {pinFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{pinFeedback.text}</span>
              </p>
            )}

            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-sm font-medium text-zinc-100 transition-colors cursor-pointer"
            >
              Update PIN
            </button>
          </form>
        </section>

        {/* PWA & Device Security */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">About & Device Session</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Eclipse Core <span className="font-mono-tabular text-zinc-300">v{APP_VERSION}</span> · Built by{' '}
              <a
                href="https://github.com/eclipse-lab-dev"
                target="_blank"
                rel="noreferrer"
                className="font-mono text-cyan-300 hover:text-cyan-200 transition-colors"
              >
                @eclipse-lab-dev
              </a>{' '}
              · Install to your home screen, open HikariDeck, or lock this session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PWAInstallButton />
            <a
              href={HIKARI_DECK_LIVE_URL}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-sm font-medium text-zinc-200 whitespace-nowrap"
            >
              <span>Open Hikari-Deck</span>
              <ExternalLink className="w-3.5 h-3.5 text-cyan-300" />
            </a>
            <button
              type="button"
              onClick={onLockApp}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-sm font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-4 h-4" />
              <span>Lock Now</span>
            </button>
          </div>

          <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-zinc-200">Reset Local Vault</p>
              <p className="text-xs text-zinc-500">
                Erase stored PIN and GitHub PAT from this browser.
              </p>
            </div>
            {!confirmWipe ? (
              <button
                type="button"
                onClick={() => setConfirmWipe(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-500/10 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Wipe Vault</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="min-h-[36px] px-2.5 rounded-lg text-xs text-zinc-400 hover:bg-white/5 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={onWipeVault}
                  className="min-h-[36px] px-3 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer"
                >
                  Confirm Wipe
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
