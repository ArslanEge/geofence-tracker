// The GeoFence mark: a pin standing in a field fenced by a dashed line.
// Same drawing as public/logo.svg, inline so it can switch colours.

const PALETTES = {
  light: { mark: '#15803D', area: '#DCEFE3', dot: '#EE9A22' },
  dark: { mark: '#CFE8D8', area: '#17493A', dot: '#F5B340' },
} as const;

interface LogoMarkProps {
  variant?: keyof typeof PALETTES;
  size?: number;
  className?: string;
}

export function LogoMark({ variant = 'light', size = 30, className }: LogoMarkProps) {
  const c = PALETTES[variant];
  return (
    <svg
      width={size}
      height={size}
      viewBox="3 5 42 42"
      aria-hidden="true"
      className={className}
    >
      <ellipse
        cx="24"
        cy="37"
        rx="19"
        ry="7"
        fill={c.area}
        stroke={c.mark}
        strokeWidth="2"
        strokeDasharray="3.2 2.4"
        strokeLinecap="round"
      />
      <path
        d="M24 37C24 37 14.8 25.04 14.8 15.38A9.2 9.2 0 0 1 33.2 15.38C33.2 25.04 24 37 24 37Z"
        fill={c.mark}
      />
      <circle cx="24" cy="15.38" r="3.4" fill={c.dot} />
    </svg>
  );
}

interface LogoProps {
  variant?: keyof typeof PALETTES;
}

// Mark and wordmark side by side, as in the sidebar.
export function Logo({ variant = 'light' }: LogoProps) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark variant={variant} />
      <span
        className={`text-base font-bold tracking-[-0.02em] ${variant === 'dark' ? 'text-white' : 'text-ink'}`}
      >
        GeoFence
      </span>
    </span>
  );
}
