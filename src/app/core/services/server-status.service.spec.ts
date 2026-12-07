import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ServerStatusService, SLOW_REQUEST_MS } from './server-status.service';

describe('ServerStatusService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays quiet for requests that finish quickly', () => {
    const status = new ServerStatusService();
    const request = status.begin();
    vi.advanceTimersByTime(SLOW_REQUEST_MS - 1);
    request.end();
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    expect(status.waking()).toBe(false);
  });

  it('reports waking once a request has been pending too long, and clears when it ends', () => {
    const status = new ServerStatusService();
    const request = status.begin();
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    expect(status.waking()).toBe(true);
    request.end();
    expect(status.waking()).toBe(false);
  });

  it('stays on until every slow request has finished', () => {
    const status = new ServerStatusService();
    const a = status.begin();
    const b = status.begin();
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    a.end();
    expect(status.waking()).toBe(true);
    b.end();
    expect(status.waking()).toBe(false);
  });

  it('ignores a second end() call', () => {
    const status = new ServerStatusService();
    const a = status.begin();
    const b = status.begin();
    vi.advanceTimersByTime(SLOW_REQUEST_MS);
    a.end();
    a.end();
    expect(status.waking()).toBe(true); // b is still slow
    b.end();
  });
});
