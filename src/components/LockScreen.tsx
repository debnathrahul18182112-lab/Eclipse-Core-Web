import {
  AlertCircle,
  Delete,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {verifyGitHubToken} from '../services/github';
import type {VaultState} from '../types/control';
import {BrandMark} from './BrandMark';
import {PWAInstallButton} from './PWAInstallButton';

interface LockScreenProps {
  existingVault: VaultState | null;
  onUnlock: (vault: VaultState) => void;
  onResetVault: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const;

export function LockScreen({existingVault, onUnlock, onResetVault}: LockScreenProps) {
  // Returning user unlock state
  const [enteredPin, setEnteredPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // First-time setup state
  const [setupPin, setSetupPin] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [setupError, setSetupError] = useState('');

  const handleVerifyPin = useCallback(
    (candidate: string) => {
      if (!existingVault) return;
      if (candidate === existingVault.pin) {
        setPinError('');
        onUnlock(existingVault);
      } else {
        setPinError('Incorrect 4-digit PIN. Try again.');
        setTimeout(() => {
          setEnteredPin('');
        }, 280);
      }
    },
    [existingVault, onUnlock],
  );

  const pushDigit = useCallback(
    (digit: string) => {
      setPinError('');
      setEnteredPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          setTimeout(() => handleVerifyPin(next), 90);
        }
        return next;
      });
    },
    [handleVerifyPin],
  );

  const popDigit = useCallback(() => {
    setPinError('');
    setEnteredPin((prev) => prev.slice(0, -1));
  }, []);

  useEffect(() => {
    if (!existingVault) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      } else if (e.key === 'Escape') {
        setEnteredPin('');
        setPinError('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [existingVault, pushDigit, popDigit]);

  const handleSetupConnect = async (sandbox: boolean) => {
    setSetupError('');
    if (!/^\d{4}$/.test(setupPin)) {
      setSetupError('Enter a 4-digit numeric PIN to lock this device.');
      return;
    }

    if (sandbox) {
      onUnlock({
        pin: setupPin,
        token: '',
        sandboxMode: true,
      });
      return;
    }

    const trimmedToken = setupToken.trim();
    if (!trimmedToken) {
      setSetupError('Paste a GitHub Personal Access Token with repo and workflow scopes.');
      return;
    }

    setVerifying(true);
    try {
      await verifyGitHubToken(trimmedToken);
      onUnlock({
        pin: setupPin,
        token: trimmedToken,
        sandboxMode: false,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not verify token with GitHub API. Check your token and network.';
      setSetupError(msg);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen obsidian-backdrop flex flex-col justify-between px-4 py-6 sm:px-8">
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <BrandMark className="w-8 h-8" />
          <span className="font-display text-lg font-semibold tracking-tight text-zinc-100">
            Eclipse Core
          </span>
        </div>
        <PWAInstallButton compact />
      </header>

      <main className="flex-1 flex items-center justify-center py-8">
        {existingVault ? (
          <section className="glass-panel w-full max-w-sm rounded-3xl p-6 sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-2xl bg-violet-500/12 border border-violet-400/25 flex items-center justify-center text-violet-300">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-100">
                Developer Lock
              </h1>
              <p className="mt-1.5 text-sm text-zinc-400">
                Enter your 4-digit PIN to unlock Eclipse Core.
              </p>

              {/* 4 PIN Indicators */}
              <div
                className="mt-6 flex items-center justify-center gap-4"
                aria-label={`${enteredPin.length} of 4 digits entered`}
              >
                {[0, 1, 2, 3].map((slot) => {
                  const filled = slot < enteredPin.length;
                  return (
                    <span
                      key={slot}
                      className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                        pinError
                          ? 'bg-rose-400 scale-110'
                          : filled
                            ? 'bg-cyan-300 scale-110 shadow-[0_0_12px_rgba(34,211,238,0.6)]'
                            : 'bg-zinc-800 border border-white/15'
                      }`}
                    />
                  );
                })}
              </div>

              {pinError ? (
                <p className="mt-4 text-xs font-medium text-rose-300 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{pinError}</span>
                </p>
              ) : (
                <p className="mt-4 text-xs text-zinc-500">
                  {existingVault.sandboxMode
                    ? 'Local Sandbox · Add GitHub token in Settings'
                    : 'GitHub PAT stored locally in this browser'}
                </p>
              )}
            </div>

            {/* Tactile Keypad */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              {KEYPAD_KEYS.map((key) => {
                if (key === 'clear') {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setEnteredPin('');
                        setPinError('');
                      }}
                      className="min-h-[56px] rounded-2xl text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] active:scale-[0.97] transition cursor-pointer"
                    >
                      Clear
                    </button>
                  );
                }
                if (key === 'back') {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={popDigit}
                      aria-label="Delete last digit"
                      className="min-h-[56px] rounded-2xl flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] active:scale-[0.97] transition cursor-pointer"
                    >
                      <Delete className="w-5 h-5" />
                    </button>
                  );
                }
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => pushDigit(key)}
                    className="min-h-[56px] rounded-2xl bg-white/[0.04] border border-white/[0.07] font-mono-tabular text-xl font-medium text-zinc-100 hover:bg-white/[0.09] hover:border-white/15 active:scale-[0.96] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                  >
                    {key}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-center">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer py-2 px-3"
                >
                  Forgot PIN? Reset local vault
                </button>
              ) : (
                <div className="w-full flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-400">Clear stored PIN & token?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 rounded-lg text-zinc-300 hover:bg-white/5 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        setEnteredPin('');
                        onResetVault();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200 hover:bg-rose-500/25 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="glass-panel w-full max-w-md rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-violet-500/12 border border-violet-400/25 flex items-center justify-center text-violet-300 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
                  Initialize Developer Vault
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Zero-backend GitHub remote control for Eclipse apps.
                </p>
              </div>
            </div>

            <form
              className="mt-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSetupConnect(false);
              }}
            >
              <div>
                <label
                  htmlFor="setup-pin"
                  className="block text-sm font-medium text-zinc-200"
                >
                  4-Digit Device PIN
                </label>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Stored locally in your browser to guard access on this device.
                </p>
                <input
                  id="setup-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  placeholder="0000"
                  value={setupPin}
                  onChange={(e) => setSetupPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="mt-2 w-full min-h-[48px] rounded-xl bg-zinc-950/90 border border-white/10 px-4 font-mono-tabular text-lg tracking-[0.5em] text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="setup-token"
                    className="block text-sm font-medium text-zinc-200"
                  >
                    GitHub Personal Access Token
                  </label>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=Eclipse%20Core%20Control%20Center"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 transition-colors"
                  >
                    <span>Create token</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Requires <span className="font-mono text-zinc-300">repo</span> and{' '}
                  <span className="font-mono text-zinc-300">workflow</span> scopes. Never leaves this browser.
                </p>
                <div className="mt-2 relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="setup-token"
                    type={showToken ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="ghp_... or github_pat_..."
                    value={setupToken}
                    onChange={(e) => setSetupToken(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl bg-zinc-950/90 border border-white/10 pl-10 pr-12 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'Hide token' : 'Show token'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {setupError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-500/10 border border-rose-400/25 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                  <span>{setupError}</span>
                </div>
              )}

              <div className="pt-1 space-y-2.5">
                <button
                  type="submit"
                  disabled={verifying}
                  className="w-full min-h-[48px] rounded-xl bg-violet-500 hover:bg-violet-400 active:scale-[0.99] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60 shadow-[0_8px_24px_rgba(139,92,246,0.28)]"
                >
                  {verifying ? 'Verifying with GitHub...' : 'Unlock & Connect GitHub'}
                </button>

                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void handleSetupConnect(true)}
                  className="w-full min-h-[44px] rounded-xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] text-zinc-300 font-medium text-xs sm:text-sm transition cursor-pointer"
                >
                  Preview in Local Sandbox (Add Token Later)
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      <footer className="w-full max-w-5xl mx-auto text-center text-xs text-zinc-600">
        Eclipse Core · Client-side GitHub REST API Control Plane
      </footer>
    </div>
  );
}
