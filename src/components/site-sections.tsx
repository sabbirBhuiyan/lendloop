import { LIMITS } from '@convex/lib/domain';

import { AUTHOR } from '@/lib/site';

const HOW = [
  {
    title: 'Book by date range',
    line: 'Pick the days you need. The owner approves or declines.',
    figure: `up to ${LIMITS.maxLoanDays} days`,
  },
  {
    title: 'Automatic reminders',
    line: 'We’ll handle the reminders: an email when the owner answers, a nudge if a loan runs late.',
    figure: '09:00 daily',
  },
  {
    title: 'Trusted Lender badges',
    line: 'Shown beside a lender’s first name once you sign in.',
    figure: 'first names only',
  },
] as const;

/** The three things to know about a loan, from the landing page. */
export function HowLoansWork({ headingId }: { headingId: string }) {
  return (
    <div className="grid gap-x-[var(--gap-columns)] gap-y-10 lg:grid-cols-12">
      <h2 id={headingId} className="text-section lg:col-span-4">
        How a loan works
      </h2>
      <ol className="border-ink reveal border-t lg:col-span-8">
        {HOW.map((step) => (
          <li
            key={step.title}
            className="border-rule grid gap-x-8 gap-y-2 border-b py-7 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline"
          >
            <div>
              <h3 className="text-title">{step.title}</h3>
              <p className="mt-2 max-w-[48ch]">{step.line}</p>
            </div>
            <p className="num text-ink text-sm sm:text-right">{step.figure}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="container flex flex-wrap items-end justify-between gap-x-16 gap-y-10 py-16">
      <div>
        <p className="font-display text-ink text-2xl font-semibold tracking-[-0.02em]">
          A neighbourhood tool library.
        </p>
        <p className="mt-3 text-sm">LendLoop is a fictional demo.</p>
      </div>
      <div className="text-sm sm:text-right">
        <p>
          Designed and built by{' '}
          <span className="text-ink font-medium">{AUTHOR.name}</span>.
        </p>
        <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-2 sm:justify-end">
          <li>
            <a
              href={AUTHOR.url}
              className="link"
              target="_blank"
              rel="author noopener"
            >
              {AUTHOR.url.replace('https://', '')}
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
          <li>
            <a href={`mailto:${AUTHOR.email}`} className="link">
              {AUTHOR.email}
            </a>
          </li>
        </ul>
      </div>
    </footer>
  );
}
