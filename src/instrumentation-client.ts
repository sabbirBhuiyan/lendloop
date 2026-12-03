import { reportError } from '@/lib/report-error';

// Errors nothing else caught: a throw in an event handler or a timer, or a
// promise nobody awaited. In development Next's overlay already shows them.
if (process.env.NODE_ENV === 'production') {
  window.addEventListener('error', (event) => {
    reportError(event.error ?? event.message, 'window.error');
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, 'window.unhandledrejection');
  });
}
