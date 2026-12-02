import Link from 'next/link';

const A_BOTTOM = 'M17.415 19.441A6 6 0 0 1 14.053 21.796';
const B_TOP = 'M14.585 12.559A6 6 0 0 1 17.947 10.204';

/** The LendLoop mark: two linked rings on a tangerine tag (same as the app icon). */
export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      focusable="false"
      className={className}
    >
      <rect width="32" height="32" rx="7" className="fill-accent" />
      <g fill="none" strokeWidth="2.7" className="stroke-ink">
        <circle cx="12.5" cy="16" r="6" />
        <circle cx="19.5" cy="16" r="6" />
      </g>
      {[A_BOTTOM, B_TOP].map((d) => (
        <g key={d} fill="none">
          <path d={d} className="stroke-accent" strokeWidth="5.1" />
          <path d={d} className="stroke-ink" strokeWidth="2.7" />
        </g>
      ))}
    </svg>
  );
}

export function Logo({
  isCompactOnMobile = false,
}: {
  isCompactOnMobile?: boolean;
}) {
  return (
    <Link
      href="/"
      aria-label="LendLoop home"
      className="font-display text-ink flex items-center gap-2.5 rounded-[var(--radius-pill)] text-xl font-semibold tracking-[-0.02em]"
    >
      <LogoMark />
      <span className={isCompactOnMobile ? 'max-sm:sr-only' : undefined}>
        LendLoop
      </span>
    </Link>
  );
}
