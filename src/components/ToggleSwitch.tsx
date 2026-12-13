interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  tone?: 'violet' | 'amber' | 'cyan';
  disabled?: boolean;
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  tone = 'violet',
  disabled = false,
}: ToggleSwitchProps) {
  const activeBg =
    tone === 'amber'
      ? 'bg-amber-500 border-amber-400/60'
      : tone === 'cyan'
        ? 'bg-cyan-500 border-cyan-400/60'
        : 'bg-violet-500 border-violet-400/60';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="min-h-[44px] min-w-[52px] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 rounded-xl disabled:opacity-40 cursor-pointer shrink-0"
    >
      <span
        className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors duration-150 ${
          checked ? activeBg : 'bg-zinc-900 border-white/15'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}
