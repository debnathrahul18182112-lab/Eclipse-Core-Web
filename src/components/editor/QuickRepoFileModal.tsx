import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  RefreshCw,
  X,
} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {commitRepoTextFile, fetchRepoTextFile} from '../../services/github';

interface QuickRepoFileModalProps {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string;
  onClose: () => void;
  onCommitted?: () => void;
}

export function QuickRepoFileModal({
  owner,
  repo,
  branch,
  filePath,
  token,
  onClose,
  onCommitted,
}: QuickRepoFileModalProps) {
  const [content, setContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [sha, setSha] = useState<string | null>(null);
  const [htmlUrl, setHtmlUrl] = useState<string | undefined>(undefined);
  const [fileExists, setFileExists] = useState(true);
  const [commitMessage, setCommitMessage] = useState(`Update ${filePath} from Eclipse Core`);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const loadFile = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const file = await fetchRepoTextFile(owner, repo, filePath, branch, token);
      if (file) {
        setContent(file.content);
        setOriginalContent(file.content);
        setSha(file.sha);
        setHtmlUrl(file.htmlUrl);
        setFileExists(true);
      } else {
        const starter = filePath.endsWith('.json')
          ? '{\n  "versionCode": 1,\n  "versionName": "1.0.0",\n  "releaseNotes": ""\n}\n'
          : '';
        setContent(starter);
        setOriginalContent(starter);
        setSha(null);
        setHtmlUrl(undefined);
        setFileExists(false);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : `Failed to load ${filePath}.`,
      });
    } finally {
      setLoading(false);
    }
  }, [owner, repo, filePath, branch, token]);

  useEffect(() => {
    void loadFile();
  }, [loadFile]);

  const handleSave = async () => {
    if (!token.trim()) {
      setFeedback({
        type: 'error',
        text: 'Add a GitHub PAT with repo and workflow scopes in Settings to commit files.',
      });
      return;
    }

    if (filePath.endsWith('.json')) {
      try {
        JSON.parse(content);
      } catch (err) {
        setFeedback({
          type: 'error',
          text: `Invalid JSON: ${err instanceof Error ? err.message : 'Syntax error'}`,
        });
        return;
      }
    }

    setSaving(true);
    setFeedback(null);
    try {
      const result = await commitRepoTextFile(
        owner,
        repo,
        filePath,
        content,
        branch,
        sha,
        commitMessage.trim() || `Update ${filePath} from Eclipse Core`,
        token,
      );
      setSha(result.sha);
      setOriginalContent(content);
      setFileExists(true);
      setFeedback({
        type: 'success',
        text: `Committed ${filePath} (${result.commitSha.slice(0, 7)}) on ${branch}.`,
      });
      onCommitted?.();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : `Failed to commit ${filePath}.`,
      });
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = content !== originalContent || !fileExists;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-file-editor-title"
    >
      <div className="glass-panel w-full max-w-3xl rounded-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="quick-file-editor-title"
              className="text-sm sm:text-base font-semibold text-zinc-100 font-mono truncate"
            >
              {filePath}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 font-mono truncate">
              {owner}/{repo} · {branch}
              {sha ? ` · SHA ${sha.slice(0, 7)}` : !loading ? ' · New file' : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {htmlUrl && (
              <a
                href={htmlUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="View file on GitHub"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={() => void loadFile()}
              disabled={loading}
              aria-label="Reload file from GitHub"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close file editor"
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3">
          {feedback && (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-2.5 py-6">
              <div className="h-4 w-3/4 rounded bg-white/[0.06] animate-pulse" />
              <div className="h-4 w-1/2 rounded bg-white/[0.05] animate-pulse" />
              <div className="h-48 w-full rounded-xl bg-white/[0.04] animate-pulse" />
            </div>
          ) : (
            <>
              <textarea
                aria-label={`Editor for ${filePath}`}
                rows={16}
                spellCheck={false}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-white/10 p-3.5 font-mono text-xs leading-relaxed text-zinc-200 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 resize-y"
              />

              <div>
                <label className="block text-xs font-medium text-zinc-400">Commit Message</label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  className="mt-1.5 w-full min-h-[42px] rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 text-xs sm:text-sm text-zinc-100 focus:border-violet-400 focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
          <span className="text-xs text-zinc-500">
            {hasChanges ? 'Ready to commit' : 'No local edits'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl text-sm text-zinc-300 hover:bg-white/5 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={loading || saving || !hasChanges}
              onClick={() => void handleSave()}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-45 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <CloudUpload className="w-4 h-4" />
              <span>{saving ? 'Committing...' : 'Commit File'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
