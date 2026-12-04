import type { Metadata } from 'next';

import { Logo } from '@/components/logo';

export const metadata: Metadata = { robots: { index: false, follow: true } };

/** Sign-in and sign-up live in the app, never on Clerk's hosted pages. */
export default function AuthLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-ink bg-paper border-b">
        <div className="container flex h-16 items-center">
          <Logo />
        </div>
      </header>
      <main className="container flex flex-1 justify-center py-10 max-sm:px-3">
        {children}
      </main>
    </div>
  );
}
