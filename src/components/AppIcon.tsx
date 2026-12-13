import {Box} from 'lucide-react';
import {useEffect, useState} from 'react';

// In-memory LRU-style status cache so broken or loaded icon URLs settle cleanly across views
const iconStatusCache = new Map<string, 'loaded' | 'error'>();
const MAX_CACHE_SIZE = 64;

function recordCache(url: string, status: 'loaded' | 'error') {
  if (iconStatusCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = iconStatusCache.keys().next().value;
    if (oldestKey) iconStatusCache.delete(oldestKey);
  }
  iconStatusCache.set(url, status);
}

interface AppIconProps {
  name: string;
  iconUrl?: string;
  accentHex?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function AppIcon({
  name,
  iconUrl = '',
  accentHex = '#8B5CF6',
  size = 'md',
}: AppIconProps) {
  const trimmedUrl = iconUrl.trim();
  const [failed, setFailed] = useState<boolean>(
    () => !trimmedUrl || iconStatusCache.get(trimmedUrl) === 'error',
  );

  useEffect(() => {
    if (!trimmedUrl) {
      setFailed(true);
      return;
    }
    setFailed(iconStatusCache.get(trimmedUrl) === 'error');
  }, [trimmedUrl]);

  const dimensions =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-2xl'
        : 'w-10 h-10 rounded-xl';

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(accentHex) ? accentHex : '#8B5CF6';

  return (
    <div
      className={`${dimensions} relative overflow-hidden border border-white/12 bg-zinc-950/90 flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]`}
      style={
        failed
          ? {
              backgroundImage: `radial-gradient(circle at 30% 25%, ${safeAccent}2E, transparent 72%)`,
            }
          : undefined
      }
    >
      {!failed && trimmedUrl ? (
        <img
          src={trimmedUrl}
          alt={`${name} app icon`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onLoad={() => recordCache(trimmedUrl, 'loaded')}
          onError={() => {
            recordCache(trimmedUrl, 'error');
            setFailed(true);
          }}
          className="w-full h-full object-cover"
        />
      ) : (
        <Box className={iconSize} style={{color: safeAccent}} aria-hidden="true" />
      )}
    </div>
  );
}
