import { HttpErrorResponse } from '@angular/common/http';
import { Observable, defer, finalize, retry, throwError, timer } from 'rxjs';

/**
 * Free-tier hosts put idle services to sleep, so the first request after a
 * quiet period can take up to a minute — or fail outright with a gateway
 * error while the service boots. This wraps a request so that:
 *  - transient failures (no response, 502, 503, 504) are retried on a timer
 *    instead of surfacing as "could not load" while the server is just
 *    waking up;
 *  - the tracker is told the request is in flight, so the UI can explain the
 *    wait instead of looking broken.
 * Anything else (400s, 404s, a real 500) fails immediately — retrying those
 * would only hide bugs.
 *
 * Kept free of Angular DI so the retry behavior can be tested on its own.
 */
export interface RequestTracker {
  begin(): { end(): void };
}

const TRANSIENT_STATUSES = [0, 502, 503, 504];

export function isTransient(error: unknown): boolean {
  return error instanceof HttpErrorResponse && TRANSIENT_STATUSES.includes(error.status);
}

export interface ColdStartOptions {
  /** How many times to retry a transient failure. Default 15. */
  retries?: number;
  /** Wait between retries. Default 4s, so ~1 minute total, enough for a cold boot. */
  delayMs?: number;
}

export function withColdStartRetry<T>(
  send: () => Observable<T>,
  tracker: RequestTracker,
  { retries = 15, delayMs = 4000 }: ColdStartOptions = {}
): Observable<T> {
  return defer(() => {
    // One token for the whole logical request, retries included, so the
    // "waking up" notice stays up continuously instead of flickering.
    const token = tracker.begin();
    return defer(send).pipe(
      retry({
        count: retries,
        delay: (error) => (isTransient(error) ? timer(delayMs) : throwError(() => error)),
      }),
      finalize(() => token.end())
    );
  });
}
