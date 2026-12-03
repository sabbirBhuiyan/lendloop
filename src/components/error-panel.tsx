'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { appErrorOf, errorReference, reportError } from '@/lib/report-error';

import { Button } from './ui/primitives';

type Recovery = 'retry' | 'sign-in' | 'leave';

/**
 * What to tell the user, by the error's stable code. App errors already
 * carry a message written for people; anything else gets a plain apology
 * and a reference, never the raw error.
 */
function describe(error: unknown): {
  title: string;
  body: string;
  recovery: Recovery;
} {
  const appError = appErrorOf(error);
  if (!appError) {
    return {
      title: 'Something went wrong on our side',
      body: 'Try again. If it keeps happening, quote the reference below.',
      recovery: 'retry',
    };
  }
  switch (appError.code) {
    case 'UNAUTHENTICATED':
      return {
        title: 'Your session has ended',
        body: 'Sign in again to pick up where you left off.',
        recovery: 'sign-in',
      };
    case 'FORBIDDEN':
      return {
        title: 'You don’t have access to this',
        body: 'Your access may have changed while the page was open.',
        recovery: 'leave',
      };
    case 'NOT_FOUND':
      return {
        title: 'This isn’t here any more',
        body: appError.message,
        recovery: 'leave',
      };
    default:
      return {
        title: 'That didn’t work',
        body: appError.message,
        recovery: 'retry',
      };
  }
}

/**
 * The fallback of the route error boundaries (error.tsx, global-error.tsx).
 * Reports the error once, explains it by code, and offers the one way out
 * that can work: try again, sign in again, or go somewhere that exists.
 */
export function ErrorPanel({
  error,
  retry,
  source,
  home,
}: {
  error: unknown;
  retry: () => void;
  source: string;
  home: { href: string; label: string };
}) {
  useEffect(() => {
    reportError(error, source);
  }, [error, source]);

  const { title, body, recovery } = describe(error);
  const reference = appErrorOf(error) ? null : errorReference(error);

  return (
    <div role="alert" className="sheet px-6 py-10 sm:px-8">
      <h1 className="text-title">{title}</h1>
      <p className="mt-2 max-w-[48ch]">{body}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {recovery === 'retry' ? (
          <Button variant="primary" size="md" onClick={() => retry()}>
            Try again
          </Button>
        ) : null}
        {recovery === 'sign-in' ? (
          // A full load runs the session check, which leads to sign-in.
          <Button
            variant="primary"
            size="md"
            onClick={() => window.location.reload()}
          >
            Sign in again
          </Button>
        ) : null}
        <Link href={home.href} className="link">
          {home.label}
        </Link>
      </div>
      {reference ? (
        <p className="mt-6 text-sm">
          Reference <span className="num text-ink">{reference}</span>
        </p>
      ) : null}
    </div>
  );
}
