import { Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, Subscription, map } from 'rxjs';
import { TutorflowApiService } from '../../core/services/tutorflow-api.service';
import { RosterRefreshService } from '../../core/services/roster-refresh.service';
import { apiErrorMessage } from '../../core/http/api-error';
import { StudentDetail } from '../../core/models/tutorflow.models';
import { SessionLogComponent } from '../sessions/session-log';
import { HomeworkTrackerComponent } from '../homework/homework-tracker';
import { ProgressReportViewerComponent } from '../progress-reports/progress-report-viewer';

type Tab = 'sessions' | 'homework' | 'reports';

@Component({
  selector: 'app-student-workspace',
  imports: [RouterLink, SessionLogComponent, HomeworkTrackerComponent, ProgressReportViewerComponent],
  templateUrl: './workspace.html',
  styleUrl: './workspace.css',
})
export class StudentWorkspaceComponent {
  private api = inject(TutorflowApiService);
  private roster = inject(RosterRefreshService);
  private route = inject(ActivatedRoute);

  /** The student id from the URL (/students/:id). NaN if it isn't a number. */
  studentId = toSignal(this.route.paramMap.pipe(map((p) => Number(p.get('id')))), {
    initialValue: NaN,
  });

  activeTab = signal<Tab>('sessions');
  detail = signal<StudentDetail | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  notFound = signal(false);
  /** A failed write (save, edit, delete), shown above the tabs until dismissed. */
  writeError = signal<string | null>(null);

  private inFlight?: Subscription;

  constructor() {
    effect(() => {
      // A different student: drop the old one's data instead of showing it
      // while the new one loads.
      this.detail.set(null);
      this.writeError.set(null);
      this.fetchDetail(this.studentId(), { silent: false });
    });
  }

  retry() {
    this.fetchDetail(this.studentId(), { silent: false });
  }

  /**
   * `silent` refetches (after a write) keep the current page on screen
   * instead of blanking it with "Loading…", so an open form isn't torn down.
   * Any older request still in flight is cancelled, so a slow response for a
   * previous student can never overwrite the current one.
   */
  private fetchDetail(id: number, { silent }: { silent: boolean }) {
    this.inFlight?.unsubscribe();
    if (!silent) {
      this.loading.set(true);
      this.error.set(null);
      this.notFound.set(false);
    }
    if (!Number.isInteger(id)) {
      this.loading.set(false);
      this.notFound.set(true);
      return;
    }
    this.inFlight = this.api.getStudentDetail(id).subscribe({
      next: (detail) => {
        this.detail.set(detail);
        this.loading.set(false);
        this.error.set(null);
        this.notFound.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && err.status === 404) {
          this.notFound.set(true);
        } else if (!silent) {
          this.error.set("Couldn't load this student.");
        } else {
          this.writeError.set("Saved, but couldn't refresh the page. Reload to see the latest.");
        }
      },
    });
  }

  /** Runs a write, then refreshes the page and the roster; surfaces failures. */
  private write<T>(request: Observable<T>, failureMessage: string) {
    this.writeError.set(null);
    request.subscribe({
      next: () => {
        this.fetchDetail(this.studentId(), { silent: true });
        this.roster.bump();
      },
      error: (err) => this.writeError.set(apiErrorMessage(err, failureMessage)),
    });
  }

  onLogSession(payload: { session_date: string; note: string }) {
    this.write(
      this.api.logSessionNote(this.studentId(), payload.session_date, payload.note),
      "Couldn't save that session note."
    );
  }

  onUpdateSession(payload: { id: number; session_date: string; note: string }) {
    const { id, ...changes } = payload;
    this.write(this.api.updateSession(id, changes), "Couldn't update that session note.");
  }

  onDeleteSession(id: number) {
    this.write(this.api.deleteSession(id), "Couldn't delete that session note.");
  }

  onAssignHomework(payload: { description: string; due_date: string | null }) {
    this.write(
      this.api.assignHomework(this.studentId(), payload.description, payload.due_date),
      "Couldn't assign that homework."
    );
  }

  onToggleHomework(payload: { id: number; completed: boolean }) {
    this.write(this.api.setHomeworkCompleted(payload.id, payload.completed), "Couldn't update that homework.");
  }

  onUpdateHomework(payload: { id: number; description: string; due_date: string | null }) {
    const { id, ...changes } = payload;
    this.write(this.api.updateHomework(id, changes), "Couldn't update that homework.");
  }

  onDeleteHomework(id: number) {
    this.write(this.api.deleteHomework(id), "Couldn't delete that homework.");
  }

  onReportSaved() {
    this.fetchDetail(this.studentId(), { silent: true });
    this.roster.bump();
  }
}
