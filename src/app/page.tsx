import { preloadQuery } from 'convex/nextjs';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { AuthCta } from '@/components/auth-cta';
import { Logo } from '@/components/logo';
import {
  PublicToolList,
  PublicToolListSkeleton,
} from '@/components/public-tool-list';
import { SurveyMap } from '@/components/survey-map';
import { api } from '@convex/_generated/api';
import { LIMITS } from '@convex/lib/domain';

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
    title: 'Trusted lender badges',
    line: 'Shown beside a lender’s first name once you sign in.',
    figure: 'first names only',
  },
] as const;

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-ink bg-paper relative z-10 border-b">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Logo />
          <div className="max-sm:hidden">
            <AuthCta variant="nav" />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section
          aria-labelledby="hero-heading"
          className="relative isolate flex min-h-[calc(100dvh-4rem)] items-center overflow-clip"
        >
          <SurveyMap />
          <div className="relative container grid items-center gap-x-20 gap-y-12 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <div className="hero-words">
              <h1
                id="hero-heading"
                className="text-display max-w-[11ch] leading-none"
              >
                Borrow what you need. Lend what you don’t.
              </h1>
              <p className="lead mt-6">
                A neighbourhood tool library for drills, ladders and tents.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
                <AuthCta variant="hero" />
                <a href="#how" className="link">
                  How a loan works
                </a>
              </div>
            </div>
            <div className="hero-shelf w-full max-w-xl justify-self-end">
              <Suspense fallback={<PublicToolListSkeleton />}>
                <PreloadedTools />
              </Suspense>
            </div>
          </div>
        </section>

        <section
          id="how"
          aria-labelledby="how-heading"
          className="border-ink border-t py-[var(--section-gap-s)]"
        >
          <div className="container grid gap-x-[var(--gap-columns)] gap-y-10 lg:grid-cols-12">
            <h2 id="how-heading" className="text-section lg:col-span-4">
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
                  <p className="num text-ink text-sm sm:text-right">
                    {step.figure}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="close-heading" className="bg-accent">
          <div className="container flex flex-wrap items-center justify-between gap-8 py-20">
            <h2 id="close-heading" className="max-w-[22ch] text-3xl">
              Owner details are only visible to signed-in neighbours.
            </h2>
            <AuthCta variant="band" />
          </div>
        </section>
      </main>

      <footer className="container py-16">
        <p className="font-display text-ink text-2xl font-semibold tracking-[-0.02em]">
          A neighbourhood tool library.
        </p>
        <p className="mt-3 text-sm">LendLoop is a fictional demo.</p>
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
