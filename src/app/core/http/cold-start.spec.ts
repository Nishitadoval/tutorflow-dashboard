import { HttpErrorResponse } from '@angular/common/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Observable, defer, of, throwError } from 'rxjs';
import { isTransient, withColdStartRetry } from './cold-start';

const httpError = (status: number) => new HttpErrorResponse({ status });

function makeTracker() {
  const events: string[] = [];
  return {
    events,
    tracker: {
      begin: () => {
        events.push('begin');
        return { end: () => events.push('end') };
      },
    },
  };
}

/** A request that fails with the given statuses in order, then succeeds. */
function flaky<T>(statuses: number[], value: T) {
  let calls = 0;
  const send = (): Observable<T> =>
    defer(() => {
      const status = statuses[calls++];
      return status === undefined ? of(value) : throwError(() => httpError(status));
    });
  return { send, calls: () => calls };
}

describe('isTransient', () => {
  it.each([0, 502, 503, 504])('treats %i as a server that is probably still waking up', (status) => {
    expect(isTransient(httpError(status))).toBe(true);
  });

  it.each([400, 401, 404, 422, 500])('does not retry %i, since retrying would only hide a bug', (status) => {
    expect(isTransient(httpError(status))).toBe(false);
  });

  it('ignores errors that are not HTTP errors', () => {
    expect(isTransient(new Error('boom'))).toBe(false);
  });
});

describe('withColdStartRetry', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('retries transient failures until the server answers', async () => {
    const { send, calls } = flaky([0, 503, 502], 'students');
    const { tracker } = makeTracker();
    const result = new Promise((resolve) => withColdStartRetry(send, tracker).subscribe(resolve));

    await vi.advanceTimersByTimeAsync(3 * 4000);

    expect(await result).toBe('students');
    expect(calls()).toBe(4);
  });

  it('fails immediately on a non-transient error', async () => {
    const { send, calls } = flaky([404], 'never');
    const { tracker } = makeTracker();
    const failure = new Promise<HttpErrorResponse>((resolve) =>
      withColdStartRetry(send, tracker).subscribe({ error: resolve })
    );

    expect((await failure).status).toBe(404);
    expect(calls()).toBe(1);
  });

  it('gives up after the retry budget and surfaces the last error', async () => {
    const { send, calls } = flaky([503, 503, 503, 503, 503], 'never');
    const { tracker } = makeTracker();
    const failure = new Promise<HttpErrorResponse>((resolve) =>
      withColdStartRetry(send, tracker, { retries: 2, delayMs: 1000 }).subscribe({ error: resolve })
    );

    await vi.advanceTimersByTimeAsync(5000);

    expect((await failure).status).toBe(503);
    expect(calls()).toBe(3); // the first attempt plus two retries
  });

  it('holds one tracker token across all retries, so the "waking up" notice does not flicker', async () => {
    const { send } = flaky([503, 503], 'ok');
    const { tracker, events } = makeTracker();
    const done = new Promise((resolve) => withColdStartRetry(send, tracker).subscribe({ complete: () => resolve(null) }));

    await vi.advanceTimersByTimeAsync(2 * 4000);
    await done;

    expect(events).toEqual(['begin', 'end']);
  });

  it('releases the tracker token when the request is cancelled', () => {
    const { tracker, events } = makeTracker();
    const subscription = withColdStartRetry(() => new Observable<never>(), tracker).subscribe();
    subscription.unsubscribe();
    expect(events).toEqual(['begin', 'end']);
  });
});
