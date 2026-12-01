import { Component, inject, signal } from '@angular/core';
import { RosterComponent } from './features/roster/roster';
import { StudentWorkspaceComponent } from './features/workspace/workspace';
import { ServerStatusService } from './core/services/server-status.service';

@Component({
  selector: 'app-root',
  imports: [RosterComponent, StudentWorkspaceComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  status = inject(ServerStatusService);
  selectedId = signal<number | null>(null);
  rosterRefreshTick = signal(0);

  onSelect(id: number) {
    this.selectedId.set(id);
  }

  onWorkspaceDataChanged() {
    this.rosterRefreshTick.update((n) => n + 1);
  }
}
