import type { Instrumentation } from 'next';

/**
 * Server errors (rendering, route handlers, the proxy) as one structured
 * line each, in the same shape as the Convex logs. The digest is the
 * reference the error page shows, so a user's report finds this line. The
 * query string is dropped and no headers are kept: both can carry personal
 * data or credentials.
 */
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context,
) => {
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'next.request_error',
      digest:
        typeof error === 'object' && error !== null && 'digest' in error
          ? String(error.digest)
          : null,
      errorName: error instanceof Error ? error.name : typeof error,
      method: request.method,
      path: request.path.split('?')[0],
      routePath: context.routePath,
      routeType: context.routeType,
      renderSource: context.renderSource,
    }),
  );
};
