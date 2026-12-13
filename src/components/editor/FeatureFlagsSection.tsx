import {Plus, Trash2} from 'lucide-react';
import {useState} from 'react';
import {COMMON_FLAG_PRESETS} from '../../data/defaultApps';
import type {AppControlProfile} from '../../types/control';
import {ToggleSwitch} from '../ToggleSwitch';

interface FeatureFlagsSectionProps {
  app: AppControlProfile;
  onChange: (updated: AppControlProfile) => void;
}

export function FeatureFlagsSection({app, onChange}: FeatureFlagsSectionProps) {
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState(true);
  const [error, setError] = useState('');

  const entries = Object.entries(app.featureFlags);
  const availablePresets = COMMON_FLAG_PRESETS.filter(
    (preset) => !(preset.key in app.featureFlags),
  );

  const normalizeKey = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_')
      .replace(/[^a-z0-9_]/g, '');

  const handleAddFlag = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const key = normalizeKey(newKey);
    if (!key) {
      setError('Enter a flag key (e.g. show_labs_tab).');
      return;
    }
    if (key in app.featureFlags) {
      setError(`Flag "${key}" already exists.`);
      return;
    }
    onChange({
      ...app,
      featureFlags: {
        ...app.featureFlags,
        [key]: newValue,
      },
    });
    setNewKey('');
    setNewValue(true);
  };

  const handleToggle = (key: string, nextVal: boolean) => {
    onChange({
      ...app,
      featureFlags: {
        ...app.featureFlags,
        [key]: nextVal,
      },
    });
  };

  const handleDelete = (key: string) => {
    const next = {...app.featureFlags};
    delete next[key];
    onChange({...app, featureFlags: next});
  };

  return (
    <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-6">
      <div>
        <h2 className="text-base font-semibold text-zinc-100">Feature Flags</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Toggle remote boolean capabilities in {app.name} without shipping a new build.
        </p>
      </div>

      {/* Add Flag Form */}
      <form
        onSubmit={handleAddFlag}
        className="flex flex-col sm:flex-row sm:items-center gap-2.5 pb-5 border-b border-white/[0.06]"
      >
        <input
          type="text"
          value={newKey}
          onChange={(e) => {
            setNewKey(e.target.value);
            setError('');
          }}
          placeholder="new_feature_flag_key"
          aria-label="New feature flag key"
          className="flex-1 min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
        />
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setNewValue((prev) => !prev)}
            className="min-h-[44px] px-3.5 rounded-xl bg-zinc-950/90 border border-white/10 text-xs font-mono text-zinc-200 hover:border-white/20 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Default: {newValue ? 'ON' : 'OFF'}
          </button>
          <button
            type="submit"
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex-1 sm:flex-initial"
          >
            <Plus className="w-4 h-4" />
            <span>Add Flag</span>
          </button>
        </div>
      </form>
      {error && <p className="-mt-3 text-xs text-rose-300">{error}</p>}

      {/* Quick Presets */}
      {availablePresets.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-zinc-500">Quick-add standard flags</p>
          <div className="flex flex-wrap gap-2">
            {availablePresets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                title={preset.description}
                onClick={() => handleToggle(preset.key, true)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] hover:border-violet-400/40 hover:bg-violet-500/10 font-mono text-xs text-zinc-300 hover:text-zinc-100 transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 text-violet-300" />
                <span>{preset.key}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Flags List */}
      {entries.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm text-zinc-300">No feature flags defined for {app.name}.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Add a flag key above or select one of the standard presets.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {entries.map(([key, enabled]) => {
            const presetMeta = COMMON_FLAG_PRESETS.find((p) => p.key === key);
            return (
              <div
                key={key}
                className="py-3.5 flex items-center justify-between gap-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm text-zinc-100 truncate">{key}</span>
                    <span
                      className={`text-xs font-mono ${
                        enabled ? 'text-emerald-400' : 'text-zinc-500'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  {presetMeta && (
                    <p className="mt-0.5 text-xs text-zinc-500 truncate">{presetMeta.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <ToggleSwitch
                    checked={enabled}
                    onChange={(nextVal) => handleToggle(key, nextVal)}
                    label={`Toggle ${key}`}
                  />
                  <button
                    type="button"
                    onClick={() => handleDelete(key)}
                    aria-label={`Delete flag ${key}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
