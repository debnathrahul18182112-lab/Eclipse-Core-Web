import {Code2, Eye, Globe, Plus, Trash2, X} from 'lucide-react';
import {useState} from 'react';
import type {AppControlProfile, LabsModule, LabsModuleMode} from '../../types/control';
import {ToggleSwitch} from '../ToggleSwitch';

interface LabsModulesSectionProps {
  app: AppControlProfile;
  onChange: (updated: AppControlProfile) => void;
}

const STARTER_INLINE_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    body { margin: 0; padding: 20px; background: #09090B; color: #F4F4F5; font-family: system-ui, sans-serif; }
    .panel { background: #14141A; border: 1px solid rgba(255,255,255,0.1); border-radius: 14px; padding: 16px; }
    button { background: #8B5CF6; color: #fff; border: 0; border-radius: 10px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
  </style>
</head>
<body>
  <div class="panel">
    <h2 style="margin:0 0 8px">Dynamic Mini-Tool</h2>
    <p style="margin:0 0 14px;color:#A1A1AA;font-size:14px">Rendered directly inside the Android in-app WebView with zero APK update.</p>
    <button onclick="document.getElementById('out').textContent='Executed at ' + new Date().toLocaleTimeString()">Run Check</button>
    <p id="out" style="margin:12px 0 0;font-family:monospace;font-size:12px;color:#22D3EE"></p>
  </div>
</body>
</html>`;

export function LabsModulesSection({app, onChange}: LabsModulesSectionProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [previewModule, setPreviewModule] = useState<LabsModule | null>(null);

  const handleAddModule = () => {
    const nextNumber = app.labsModules.length + 1;
    const newModule: LabsModule = {
      id: `lab_tool_${nextNumber}`,
      title: `Labs Module ${nextNumber}`,
      description: 'In-app WebView mini-tool delivered via remote config.',
      enabled: true,
      mode: 'inline_html',
      content: STARTER_INLINE_HTML,
    };
    const nextList = [...app.labsModules, newModule];
    onChange({...app, labsModules: nextList});
    setEditingIndex(nextList.length - 1);
  };

  const handleUpdateModule = (index: number, patch: Partial<LabsModule>) => {
    const nextList = app.labsModules.map((mod, idx) =>
      idx === index ? {...mod, ...patch} : mod,
    );
    onChange({...app, labsModules: nextList});
  };

  const handleDeleteModule = (index: number) => {
    const nextList = app.labsModules.filter((_, idx) => idx !== index);
    onChange({...app, labsModules: nextList});
    if (editingIndex === index) {
      setEditingIndex(null);
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
  };

  const handleModeSwitch = (index: number, mode: LabsModuleMode) => {
    const target = app.labsModules[index];
    if (!target || target.mode === mode) return;
    handleUpdateModule(index, {
      mode,
      content:
        mode === 'url'
          ? target.content.startsWith('http')
            ? target.content
            : 'https://'
          : target.content.includes('<html')
            ? target.content
            : STARTER_INLINE_HTML,
    });
  };

  return (
    <section className="glass-panel rounded-2xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Dynamic Labs & Mini-Modules
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Ship new WebView mini-tools via external URL or inline HTML/CSS/JS without an APK update.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddModule}
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Module</span>
        </button>
      </div>

      {app.labsModules.length === 0 ? (
        <div className="py-10 text-center border-t border-white/[0.06]">
          <p className="text-sm font-medium text-zinc-200">
            No dynamic labs modules configured for {app.name}.
          </p>
          <p className="mt-1 text-xs text-zinc-500 max-w-md mx-auto">
            Create a URL or Inline HTML module to hot-deploy utilities directly inside your Android
            WebView container.
          </p>
          <button
            type="button"
            onClick={handleAddModule}
            className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-sm font-medium text-zinc-100 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Labs Module</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {app.labsModules.map((mod, index) => {
            const isExpanded = editingIndex === index;
            return (
              <div key={`${mod.id}-${index}`} className="py-4 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingIndex(isExpanded ? null : index)}
                    className="min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-sm font-semibold text-zinc-100 group-hover:text-violet-300 transition-colors">
                        {mod.title || 'Untitled Module'}
                      </span>
                      <span className="font-mono text-xs text-zinc-500">{mod.id}</span>
                      <span className="text-zinc-700" aria-hidden="true">·</span>
                      <span className="text-xs text-cyan-300 font-mono">
                        {mod.mode === 'inline_html' ? 'inline_html' : 'url'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400 line-clamp-1">
                      {mod.description || 'No description'}
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewModule(mod)}
                      aria-label={`Preview ${mod.title}`}
                      title="Preview WebView output"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-cyan-300 hover:bg-cyan-500/10 cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <ToggleSwitch
                      checked={mod.enabled}
                      onChange={(checked) => handleUpdateModule(index, {enabled: checked})}
                      label={`Toggle module ${mod.title}`}
                      tone="cyan"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteModule(index)}
                      aria-label={`Delete module ${mod.title}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="pt-3 border-t border-white/[0.06] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-zinc-300">
                          Module ID
                        </label>
                        <input
                          type="text"
                          value={mod.id}
                          onChange={(e) =>
                            handleUpdateModule(index, {
                              id: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                            })
                          }
                          className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-300">
                          Module Title
                        </label>
                        <input
                          type="text"
                          value={mod.title}
                          onChange={(e) => handleUpdateModule(index, {title: e.target.value})}
                          className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300">
                        Description
                      </label>
                      <input
                        type="text"
                        value={mod.description}
                        onChange={(e) => handleUpdateModule(index, {description: e.target.value})}
                        placeholder="Short description displayed in the in-app Labs list"
                        className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-medium text-zinc-300 mb-1.5">
                        Delivery Mode
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-950/90 border border-white/[0.08] max-w-sm">
                        <button
                          type="button"
                          onClick={() => handleModeSwitch(index, 'url')}
                          className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            mod.mode === 'url'
                              ? 'bg-zinc-100 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>URL</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModeSwitch(index, 'inline_html')}
                          className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            mod.mode === 'inline_html'
                              ? 'bg-zinc-100 text-zinc-950'
                              : 'text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          <Code2 className="w-3.5 h-3.5" />
                          <span>Inline HTML</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-zinc-300">
                          {mod.mode === 'url' ? 'Target WebView URL' : 'Raw HTML / CSS / JS Payload'}
                        </label>
                        {mod.mode === 'inline_html' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateModule(index, {content: STARTER_INLINE_HTML})
                            }
                            className="text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
                          >
                            Load starter template
                          </button>
                        )}
                      </div>

                      {mod.mode === 'url' ? (
                        <input
                          type="url"
                          value={mod.content}
                          onChange={(e) => handleUpdateModule(index, {content: e.target.value})}
                          placeholder="https://debnathrahul18182112-lab.github.io/..."
                          className="mt-1.5 w-full min-h-[44px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 font-mono text-xs sm:text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-400 focus:outline-none"
                        />
                      ) : (
                        <textarea
                          rows={10}
                          spellCheck={false}
                          value={mod.content}
                          onChange={(e) => handleUpdateModule(index, {content: e.target.value})}
                          className="mt-1.5 w-full rounded-xl bg-zinc-950 border border-white/10 p-3.5 font-mono text-xs leading-relaxed text-zinc-200 focus:border-violet-400 focus:outline-none resize-y"
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewModule(mod)}
                        className="min-h-[40px] inline-flex items-center gap-2 px-3.5 rounded-xl bg-cyan-500/10 border border-cyan-400/25 text-xs font-medium text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Sandbox Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingIndex(null)}
                        className="min-h-[40px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer"
                      >
                        Collapse Editor
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Sandboxed WebView Preview Modal */}
      {previewModule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="webview-preview-title"
        >
          <div className="glass-panel w-full max-w-lg rounded-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3
                  id="webview-preview-title"
                  className="text-sm font-semibold text-zinc-100 truncate"
                >
                  WebView Preview · {previewModule.title}
                </h3>
                <p className="text-xs text-zinc-500 font-mono truncate">
                  {previewModule.mode === 'inline_html'
                    ? 'Sandboxed inline_html render'
                    : previewModule.content}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModule(null)}
                aria-label="Close preview"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 bg-[#09090B] min-h-[380px]">
              {previewModule.mode === 'inline_html' ? (
                <iframe
                  title={`Preview of ${previewModule.title}`}
                  sandbox="allow-scripts"
                  srcDoc={previewModule.content}
                  className="w-full h-[420px] border-0 bg-[#09090B]"
                />
              ) : (
                <div className="p-6 text-center space-y-4">
                  <p className="text-sm text-zinc-300">
                    External URL modules open directly inside the Android WebView.
                  </p>
                  <p className="font-mono text-xs text-cyan-300 break-all">
                    {previewModule.content || 'No URL set'}
                  </p>
                  {previewModule.content.startsWith('http') && (
                    <a
                      href={previewModule.content}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-semibold"
                    >
                      Open URL in New Tab
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
