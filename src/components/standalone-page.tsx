import type { ReactNode } from 'react';

import { cx } from './ui/primitives';
import { Logo } from './logo';

/** Frame for pages outside the app shell: the 404 and the error fallbacks. */
export function StandalonePage({
  children,
  isWide = false,
}: {
  children: ReactNode;
  isWide?: boolean;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-ink bg-paper border-b">
        <div className="container flex h-16 items-center">
          <Logo />
        </div>
      </header>
      <main className="container grid flex-1 content-center py-12 sm:py-16">
        <div className={cx(!isWide && 'max-w-xl')}>{children}</div>
      </main>
    </div>
  );
}
