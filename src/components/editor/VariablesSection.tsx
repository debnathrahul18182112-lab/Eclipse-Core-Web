import {Check, Copy, Plus, Trash2} from 'lucide-react';
import {useState} from 'react';
import type {AppControlProfile} from '../../types/control';

interface VariablesSectionProps {
  app: AppControlProfile;
  onChange: (updated: AppControlProfile) => void;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function VariablesSection({app, onChange}: VariablesSectionProps) {
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState('');

  const entries = Object.entries(app.variables);

  const normalizeKey = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_')
      .replace(/[^a-z0-9_]/g, '');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const key = normalizeKey(newKey);
    if (!key) {
      setError('Enter a variable key (e.g. api_base_url or primary_accent).');
      return;
    }
    if (key in app.variables) {
      setError(`Variable "${key}" already exists.`);
      return;
    }
    onChange({
      ...app,
      variables: {
        ...app.variables,
        [key]: newValue.trim(),
      },
    });
    setNewKey('');
    setNewValue('');
  };

  const handleUpdateValue = (key: string, value: string) => {
    onChange({
      ...app,
      variables: {
        ...app.variables,
        [key]: value,
      },
    });
  };

  const handleDelete = (key: string) => {
    const next = {...app.variables};
    delete next[key];
    onChange({...app, variables: next});
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-6">
      <div>
        <h2 className="text-base font-semibold text-zinc-100">Remote Variables & Endpoints</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Store API URLs, comma-separated AI model lists, web reader domains, or hex accent colors.
        </p>
      </div>

      {/* Add Variable Form */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 md:grid-cols-[1fr_1.5fr_auto] gap-2.5 pb-5 border-b border-white/[0.06]"
      >
        <input
          type="text"
          value={newKey}
          onChange={(e) => {
            setNewKey(e.target.value);
            setError('');
          }}
          placeholder="key (e.g. reader_domains)"
          aria-label="New variable key"
          className="min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
        />
        <input
          type="text"
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="value or comma-separated list"
          aria-label="New variable value"
          className="min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
        />
        <button
          type="submit"
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </form>
      {error && <p className="-mt-3 text-xs text-rose-300">{error}</p>}

      {/* Variables List */}
      {entries.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm text-zinc-300">No remote variables configured yet.</p>
          <p className="mt-1 text-xs text-zinc-500">
            Add endpoints, model lists, or hex accent values above.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {entries.map(([key, value]) => {
            const isHex = HEX_COLOR_RE.test(value.trim());
            const listItems = value.includes(',')
              ? value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];

            return (
              <div key={key} className="py-4 first:pt-0 last:pb-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <label
                      htmlFor={`var-${app.id}-${key}`}
                      className="font-mono text-xs sm:text-sm font-medium text-zinc-200 truncate"
                    >
                      {key}
                    </label>
                    {listItems.length > 1 && (
                      <span className="text-xs text-zinc-500 font-mono-tabular whitespace-nowrap">
                        · {listItems.length} list items
                      </span>
                    )}
                    {isHex && (
                      <span className="text-xs text-zinc-500 whitespace-nowrap">· Hex color</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopy(key, value)}
                      aria-label={`Copy value for ${key}`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/5 cursor-pointer"
                    >
                      {copiedKey === key ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(key)}
                      aria-label={`Delete variable ${key}`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isHex && (
                    <input
                      type="color"
                      value={value.trim()}
                      onChange={(e) => handleUpdateValue(key, e.target.value.toUpperCase())}
                      aria-label={`Pick color for ${key}`}
                      className="h-11 w-11 rounded-xl border border-white/15 bg-transparent cursor-pointer shrink-0 p-1"
                    />
                  )}
                  <input
                    id={`var-${app.id}-${key}`}
                    type="text"
                    value={value}
                    onChange={(e) => handleUpdateValue(key, e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
