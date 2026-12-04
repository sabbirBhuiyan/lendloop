import { preloadQuery } from 'convex/nextjs';
import type { Metadata } from 'next';
import { unstable_rethrow } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import { AuthCta } from '@/components/auth-cta';
import { Logo } from '@/components/logo';
import { HowLoansWork, SiteFooter } from '@/components/site-sections';
import {
  PublicToolList,
  PublicToolListSkeleton,
  PublicToolListUnavailable,
} from '@/components/public-tool-list';
import { SurveyMap } from '@/components/survey-map';
import { AUTHOR, SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site';
import { api } from '@convex/_generated/api';

export const metadata: Metadata = { alternates: { canonical: '/' } };

// Structured data for search engines: what the site is, in schema.org terms.
const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: 'en-GB',
    },
    {
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'Any (web browser)',
      author: { '@type': 'Person', name: AUTHOR.name, url: AUTHOR.url },
    },
  ],
};

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <script
        type="application/ld+json"
        // Escape "<" so the JSON can never close the script element.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(STRUCTURED_DATA).replace(/</g, '\\u003c'),
        }}
      />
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
          <div className="container">
            <HowLoansWork headingId="how-heading" />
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

      <SiteFooter />
    </div>
  );
}

async function PreloadedTools() {
  // Request-time data: rendered on the server for a fast first paint, then
  // kept live over Convex's websocket on the client.
  await connection();
  let preloaded;
  try {
    preloaded = await preloadQuery(api.tools.listPublic, {});
  } catch (error: unknown) {
    unstable_rethrow(error);
    // The backend is unreachable: the rest of the page still works, so the
    // shelf says so instead of the whole page failing.
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'landing.shelf_unavailable',
        errorName: error instanceof Error ? error.name : typeof error,
      }),
    );
    return <PublicToolListUnavailable />;
  }
  return <PublicToolList preloaded={preloaded} />;
}
