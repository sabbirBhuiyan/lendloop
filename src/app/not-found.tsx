import type { Metadata } from 'next';
import Link from 'next/link';

import { ShadowBoard } from '@/components/shadow-board';
import { StandalonePage } from '@/components/standalone-page';

export const metadata: Metadata = {
  title: 'Page not found',
  robots: { index: false },
};

export default function NotFound() {
  return (
    <StandalonePage isWide>
      <div className="grid items-center gap-x-20 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="hero-words">
          <h1 className="max-w-[12ch] text-[length:var(--text-section)]">
            This page is out on loan
          </h1>
          <p className="lead mt-5">
            Its spot on the board is empty. The link may be mistyped, or the
            page has moved.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href="/" className="btn btn-primary">
              Go to the home page
            </Link>
            <Link href="/board" className="link">
              Browse the board
            </Link>
          </div>
        </div>
        <div className="hero-shelf w-full max-w-xl justify-self-center lg:justify-self-end">
          <ShadowBoard />
        </div>
      </div>
    </StandalonePage>
  );
}
