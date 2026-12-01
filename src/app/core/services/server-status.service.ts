import { Injectable, computed, signal } from '@angular/core';

/** A request pending longer than this is probably waiting on a sleeping server. */
export const SLOW_REQUEST_MS = 2500;

@Injectable({ providedIn: 'root' })
export class ServerStatusService {
  private readonly slowCount = signal(0);

  /** True while at least one request has been pending long enough to suggest a cold start. */
  readonly waking = computed(() => this.slowCount() > 0);

  /** Marks a request as started; call end() when it finishes, fails or is cancelled. */
  begin(slowAfterMs = SLOW_REQUEST_MS): { end(): void } {
    let slow = false;
    let ended = false;
    const timer = setTimeout(() => {
      if (ended) return;
      slow = true;
      this.slowCount.update((n) => n + 1);
    }, slowAfterMs);

    return {
      end: () => {
        if (ended) return;
        ended = true;
        clearTimeout(timer);
        if (slow) this.slowCount.update((n) => n - 1);
      },
    };
  }
}
