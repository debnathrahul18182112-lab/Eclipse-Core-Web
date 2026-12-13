import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  RotateCcw,
  Wand2,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {normalizeAppsConfig} from '../data/defaultApps';
import type {AppsConfigSchema} from '../types/control';

interface RawJsonPanelProps {
  config: AppsConfigSchema;
  rawUrl: string;
  fileSha: string | null;
  hasUnsavedChanges: boolean;
  onApplyConfig: (next: AppsConfigSchema) => void;
  onRevertToRemote: () => void;
}

export function RawJsonPanel({
  config,
  rawUrl,
  fileSha,
  hasUnsavedChanges,
  onApplyConfig,
  onRevertToRemote,
}: RawJsonPanelProps) {
  const [draftText, setDraftText] = useState(() => JSON.stringify(config, null, 2));
  const [parseError, setParseError] = useState('');
  const [dirtyText, setDirtyText] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    setDraftText(JSON.stringify(config, null, 2));
    setParseError('');
    setDirtyText(false);
  }, [config]);

  const handleTextChange = (value: string) => {
    setDraftText(value);
    setDirtyText(true);
    try {
      JSON.parse(value);
      setParseError('');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Invalid JSON syntax');
    }
  };

  const handleApply = () => {
    try {
      const parsed = JSON.parse(draftText);
      const normalized = normalizeAppsConfig(parsed);
      onApplyConfig(normalized);
      setParseError('');
      setDirtyText(false);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Invalid JSON syntax');
    }
  };

  const handleFormat = () => {
    try {
      const parsed = JSON.parse(draftText);
      setDraftText(JSON.stringify(parsed, null, 2));
      setParseError('');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Cannot format invalid JSON');
    }
  };

  const copyText = async (text: string, which: 'json' | 'url') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'json') {
        setCopiedJson(true);
        setTimeout(() => setCopiedJson(false), 1600);
      } else {
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 1600);
      }
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100">
          Raw JSON Config
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Inspect or directly edit the full payload committed to GitHub.
          {fileSha && (
            <>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span className="font-mono text-xs text-zinc-300">SHA {fileSha.slice(0, 7)}</span>
            </>
          )}
        </p>
      </div>

      {/* Copyable Raw GitHub URL Bar */}
      <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-300">Raw GitHub Config URL</span>
          <a
            href={rawUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
          >
            <span>Open raw</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <code className="flex-1 min-h-[44px] flex items-center rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 py-2 font-mono text-xs text-cyan-200 break-all">
            {rawUrl}
          </code>
          <button
            type="button"
            onClick={() => void copyText(rawUrl, 'url')}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-xs font-medium text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied URL</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy URL</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* JSON Editor Panel */}
      <section className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFormat}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Format</span>
            </button>
            <button
              type="button"
              onClick={() => void copyText(draftText, 'json')}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              {copiedJson ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied JSON</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
            {hasUnsavedChanges && (
              <button
                type="button"
                onClick={onRevertToRemote}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] text-xs font-medium text-zinc-300 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Revert Draft</span>
              </button>
            )}
          </div>

          {dirtyText && (
            <button
              type="button"
              disabled={Boolean(parseError)}
              onClick={handleApply}
              className="min-h-[40px] px-4 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Apply JSON Edits
            </button>
          )}
        </div>

        {parseError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-500/10 border border-rose-400/25 px-3.5 py-2.5 text-xs text-rose-200 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
            <span className="font-mono">{parseError}</span>
          </div>
        )}

        <textarea
          aria-label="Raw remote-control apps-config.json editor"
          rows={22}
          spellCheck={false}
          value={draftText}
          onChange={(e) => handleTextChange(e.target.value)}
          className="w-full rounded-xl bg-zinc-950 border border-white/10 p-4 font-mono text-xs leading-relaxed text-zinc-200 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-y"
        />
      </section>
    </div>
  );
}
