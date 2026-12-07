import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { RosterComponent } from './features/roster/roster';
import { ServerStatusService } from './core/services/server-status.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RosterComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  status = inject(ServerStatusService);
}
