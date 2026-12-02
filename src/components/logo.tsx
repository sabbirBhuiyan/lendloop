import Link from 'next/link';

export function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 rounded-lg font-semibold text-stone-900"
    >
      <span
        className="bg-brand-600 grid size-8 place-items-center rounded-lg text-white"
        aria-hidden
      >
        <svg
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M8 12a4 4 0 1 1 4 4" strokeLinecap="round" />
          <path d="M16 12a4 4 0 1 1-4-4" strokeLinecap="round" />
        </svg>
      </span>
      LendLoop
    </Link>
  );
}
