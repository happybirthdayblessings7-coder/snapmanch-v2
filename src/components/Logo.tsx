interface LogoProps {
  size?: number;
  withWordmark?: boolean;
  className?: string;
}

export default function Logo({ size = 32, withWordmark = false, className = '' }: LogoProps) {
  const mark = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sm-stage" x1="4" y1="6" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0F766E" />
          <stop offset="1" stopColor="#115E59" />
        </linearGradient>
        <linearGradient id="sm-snap" x1="14" y1="12" x2="34" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FCD34D" />
          <stop offset="1" stopColor="#D97706" />
        </linearGradient>
      </defs>
      {/* stage / manch: rounded community platform */}
      <rect x="3" y="3" width="42" height="42" rx="12" fill="url(#sm-stage)" />
      {/* people arc: community circle around the snap */}
      <path
        d="M24 10.5c-7.5 0-13.5 6-13.5 13.5S16.5 37.5 24 37.5 37.5 31.5 37.5 24 31.5 10.5 24 10.5Zm0 4.5a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z"
        fill="#5EEAD4"
        fillOpacity="0.55"
      />
      {/* snap: camera aperture dot */}
      <circle cx="24" cy="24" r="7" fill="url(#sm-snap)" />
      <circle cx="24" cy="24" r="3" fill="#FFFBEB" />
      {/* stage steps */}
      <rect x="14" y="39.4" width="20" height="2.6" rx="1.3" fill="#FCD34D" fillOpacity="0.9" />
    </svg>
  );
  if (!withWordmark) return mark;
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {mark}
      <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-teal-700 to-amber-600 bg-clip-text text-transparent">
        SnapManch
      </span>
    </span>
  );
}
