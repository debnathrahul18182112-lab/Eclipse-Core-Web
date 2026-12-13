import {AlertTriangle, ArrowUpRight, Info, ShieldAlert, Sparkles} from 'lucide-react';
import {HIKARI_DECK_LIVE_URL} from '../../data/defaultApps';
import type {AppControlProfile, NoticeSeverity} from '../../types/control';
import {ToggleSwitch} from '../ToggleSwitch';

interface StatusNoticeSectionProps {
  app: AppControlProfile;
  onChange: (updated: AppControlProfile) => void;
}

const SEVERITY_OPTIONS: Array<{
  value: NoticeSeverity;
  label: string;
  accentText: string;
  previewBorder: string;
}> = [
  {
    value: 'info',
    label: 'Info',
    accentText: 'text-cyan-300',
    previewBorder: 'border-cyan-400/25 bg-cyan-500/[0.06]',
  },
  {
    value: 'warning',
    label: 'Warning',
    accentText: 'text-amber-300',
    previewBorder: 'border-amber-400/25 bg-amber-500/[0.06]',
  },
  {
    value: 'update',
    label: 'Update',
    accentText: 'text-violet-300',
    previewBorder: 'border-violet-400/25 bg-violet-500/[0.06]',
  },
];

export function StatusNoticeSection({app, onChange}: StatusNoticeSectionProps) {
  const activeSeverity =
    SEVERITY_OPTIONS.find((item) => item.value === app.notice.severity) || SEVERITY_OPTIONS[0];

  const updateNotice = (patch: Partial<AppControlProfile['notice']>) => {
    onChange({
      ...app,
      notice: {
        ...app.notice,
        ...patch,
      },
    });
  };

  const handleMinVersionChange = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      onChange({...app, minVersionCode: null});
      return;
    }
    const parsed = Number.parseInt(cleaned, 10);
    onChange({...app, minVersionCode: parsed > 0 ? parsed : null});
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* 1. Status & Maintenance */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">Status & Maintenance</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Pause live app access and display a maintenance gate message to users.
              </p>
            </div>
            <ToggleSwitch
              checked={app.maintenanceMode}
              onChange={(checked) => onChange({...app, maintenanceMode: checked})}
              label={`Toggle maintenance mode for ${app.name}`}
              tone="amber"
            />
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Current State</span>
              <span
                className={`font-medium ${
                  app.maintenanceMode ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {app.maintenanceMode ? 'Maintenance Mode Enabled' : 'Operational (Live)'}
              </span>
            </div>

            <div>
              <label
                htmlFor={`maint-msg-${app.id}`}
                className="block text-xs font-medium text-zinc-300"
              >
                Maintenance Message
              </label>
              <textarea
                id={`maint-msg-${app.id}`}
                rows={3}
                value={app.maintenanceMessage}
                onChange={(e) => onChange({...app, maintenanceMessage: e.target.value})}
                placeholder="Explain why the app is temporarily paused and when it will return..."
                className="mt-1.5 w-full rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-y"
              />
            </div>

            {app.maintenanceMode && (
              <div className="pt-3 border-t border-white/[0.06]">
                <p className="text-xs text-zinc-500 mb-2">Client Screen Preview</p>
                <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.07] p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{app.name} Maintenance</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                    {app.maintenanceMessage.trim() || 'No maintenance message specified.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 2. Live Notice Banner */}
        <section className="glass-panel rounded-2xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100">Live Notice Banner</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Push an instant announcement, update prompt, or advisory banner to {app.name}.
              </p>
            </div>
            <ToggleSwitch
              checked={app.notice.enabled}
              onChange={(checked) => updateNotice({enabled: checked})}
              label={`Toggle live notice banner for ${app.name}`}
              tone="cyan"
            />
          </div>

          <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-4">
            <div>
              <span className="block text-xs font-medium text-zinc-300 mb-1.5">Severity</span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-950/90 border border-white/[0.08]">
                {SEVERITY_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateNotice({severity: option.value})}
                    className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      app.notice.severity === option.value
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor={`notice-title-${app.id}`}
                className="block text-xs font-medium text-zinc-300"
              >
                Banner Title
              </label>
              <input
                id={`notice-title-${app.id}`}
                type="text"
                value={app.notice.title}
                onChange={(e) => updateNotice({title: e.target.value})}
                placeholder="e.g. Version 2.4 Available"
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            <div>
              <label
                htmlFor={`notice-msg-${app.id}`}
                className="block text-xs font-medium text-zinc-300"
              >
                Banner Message
              </label>
              <textarea
                id={`notice-msg-${app.id}`}
                rows={2}
                value={app.notice.message}
                onChange={(e) => updateNotice({message: e.target.value})}
                placeholder="Concise notice text shown inside the Android app..."
                className="mt-1.5 w-full rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-y"
              />
            </div>

            <div>
              <label
                htmlFor={`notice-url-${app.id}`}
                className="block text-xs font-medium text-zinc-300"
              >
                Action URL <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              <input
                id={`notice-url-${app.id}`}
                type="url"
                value={app.notice.actionUrl}
                onChange={(e) => updateNotice({actionUrl: e.target.value})}
                placeholder="https://..."
                className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            {/* Live Banner Preview */}
            <div className="pt-3 border-t border-white/[0.06]">
              <p className="text-xs text-zinc-500 mb-2">
                Banner Preview · {app.notice.enabled ? 'Visible to users' : 'Hidden (disabled)'}
              </p>
              <div
                className={`rounded-xl border p-3.5 transition-opacity ${activeSeverity.previewBorder} ${
                  app.notice.enabled ? 'opacity-100' : 'opacity-45'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div
                      className={`flex items-center gap-1.5 text-xs font-semibold ${activeSeverity.accentText}`}
                    >
                      {app.notice.severity === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      ) : app.notice.severity === 'update' ? (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Info className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{app.notice.title || 'Untitled Notice'}</span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-300 leading-relaxed">
                      {app.notice.message || 'Add a message above to preview the live notice.'}
                    </p>
                  </div>
                  {app.notice.actionUrl.trim() && (
                    <a
                      href={app.notice.actionUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Open notice action URL"
                      className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-lg bg-white/10 text-zinc-100 hover:bg-white/20 shrink-0"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 3. Force-Update Control */}
      <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">Force-Update Control</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Require clients below <span className="font-mono text-zinc-300">minVersionCode</span>{' '}
              to update before continuing. Leave blank to disable enforcement.
            </p>
          </div>
          <span
            className={`text-xs font-medium whitespace-nowrap ${
              app.minVersionCode !== null ? 'text-rose-300' : 'text-zinc-500'
            }`}
          >
            {app.minVersionCode !== null ? (
              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                <ShieldAlert className="w-3.5 h-3.5" />
                Enforced below versionCode {app.minVersionCode}
              </span>
            ) : (
              'Not enforced'
            )}
          </span>
        </div>

        <div className="pt-4 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-[0.65fr_1.35fr] gap-4">
          <div>
            <label
              htmlFor={`min-vc-${app.id}`}
              className="block text-xs font-medium text-zinc-300"
            >
              Minimum Version Code <span className="text-zinc-500 font-normal">(optional)</span>
            </label>
            <input
              id={`min-vc-${app.id}`}
              type="text"
              inputMode="numeric"
              value={app.minVersionCode === null ? '' : String(app.minVersionCode)}
              onChange={(e) => handleMinVersionChange(e.target.value)}
              placeholder="e.g. 12"
              className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono-tabular text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`update-url-${app.id}`}
                className="block text-xs font-medium text-zinc-300"
              >
                Update Download URL <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              {!app.updateUrl.trim() && (
                <button
                  type="button"
                  onClick={() => onChange({...app, updateUrl: HIKARI_DECK_LIVE_URL})}
                  className="text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap"
                >
                  Use HikariDeck URL
                </button>
              )}
            </div>
            <input
              id={`update-url-${app.id}`}
              type="url"
              value={app.updateUrl}
              onChange={(e) => onChange({...app, updateUrl: e.target.value})}
              placeholder="https://github.com/.../releases/latest or HikariDeck link"
              className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
