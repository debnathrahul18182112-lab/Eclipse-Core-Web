interface BrandMarkProps {
  className?: string;
}

export function BrandMark({className = 'w-7 h-7'}: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ec-grad" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22D3EE" />
          <stop offset="0.58" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="27" stroke="url(#ec-grad)" strokeWidth="2.5" strokeOpacity="0.32" />
      <circle cx="32" cy="32" r="19" fill="url(#ec-grad)" />
      <circle cx="37" cy="35" r="16.5" fill="#09090B" />
      <circle cx="20.5" cy="21.5" r="2" fill="#22D3EE" />
    </svg>
  );
}
