import { Injectable, signal } from '@angular/core';

/**
 * Lets the student workspace tell the roster that something it displays
 * (like an overdue-homework count, or the list itself after adding a
 * student) may have changed, without the two components knowing about each
 * other. They used to talk through the root component's inputs/outputs;
 * with routing, the workspace is no longer a child of anything that could
 * relay the message.
 */
@Injectable({ providedIn: 'root' })
export class RosterRefreshService {
  readonly tick = signal(0);

  bump() {
    this.tick.update((n) => n + 1);
  }
}
