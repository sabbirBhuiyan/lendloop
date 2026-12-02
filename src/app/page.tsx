import { preloadQuery } from 'convex/nextjs';
import { BellRing, CalendarRange, ShieldCheck } from 'lucide-react';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { AuthCta } from '@/components/auth-cta';
import { Logo } from '@/components/logo';
import {
  PublicToolList,
  PublicToolListSkeleton,
} from '@/components/public-tool-list';
import { api } from '@convex/_generated/api';

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <AuthCta compact />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6">
        <section className="grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="bg-brand-50 text-brand-700 ring-brand-200 mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1">
              Neighbourhood tool library
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-balance text-stone-900 sm:text-5xl">
              Borrow what you need. Lend what you don’t.
            </h1>
            <p className="mt-4 max-w-xl text-lg text-pretty text-stone-600">
              LendLoop helps neighbours share the drills, ladders and tents that
              sit unused most of the year. Request a date range, get approved,
              and we’ll handle the reminders.
            </p>
            <div className="mt-8">
              <AuthCta />
            </div>
            <ul className="mt-10 grid gap-4 text-sm text-stone-700 sm:grid-cols-3">
              <Feature
                icon={<CalendarRange className="size-4" />}
                text="Book by date range"
              />
              <Feature
                icon={<BellRing className="size-4" />}
                text="Automatic reminders"
              />
              <Feature
                icon={<ShieldCheck className="size-4" />}
                text="Trusted lender badges"
              />
            </ul>
          </div>

          <section
            aria-labelledby="available-heading"
            className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/80"
          >
            <div className="mb-4 flex items-baseline justify-between">
              <h2
                id="available-heading"
                className="font-semibold text-stone-900"
              >
                Available now
              </h2>
              <span className="text-xs text-stone-500">
                Live from the board
              </span>
            </div>
            <Suspense fallback={<PublicToolListSkeleton />}>
              <PreloadedTools />
            </Suspense>
          </section>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-xs text-stone-500 sm:px-6">
        LendLoop is a fictional demo. Owner details are only visible to
        signed-in neighbours.
      </footer>
    </div>
  );
}

async function PreloadedTools() {
  // Request-time data: rendered on the server for a fast first paint, then
  // kept live over Convex's websocket on the client.
  await connection();
  const preloaded = await preloadQuery(api.tools.listPublic, {});
  return <PublicToolList preloaded={preloaded} />;
}

function Feature({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="text-brand-600 grid size-8 place-items-center rounded-lg bg-white ring-1 ring-stone-200">
        {icon}
      </span>
      {text}
    </li>
  );
}
