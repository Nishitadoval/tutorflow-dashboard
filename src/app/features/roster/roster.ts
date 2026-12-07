import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { combineLatest, debounceTime, distinctUntilChanged, map, catchError, of, startWith, switchMap } from 'rxjs';
import { TutorflowApiService } from '../../core/services/tutorflow-api.service';
import { Student } from '../../core/models/tutorflow.models';
import { RosterRefreshService } from '../../core/services/roster-refresh.service';
import { AddStudentFormComponent } from './add-student-form';

interface RosterState {
  students: Student[];
  loading: boolean;
  error: string | null;
}

const INITIAL_STATE: RosterState = { students: [], loading: true, error: null };

@Component({
  selector: 'app-roster',
  imports: [FormsModule, RouterLink, RouterLinkActive, AddStudentFormComponent],
  templateUrl: './roster.html',
  styleUrl: './roster.css',
})
export class RosterComponent {
  private api = inject(TutorflowApiService);

  private router = inject(Router);
  private refresh = inject(RosterRefreshService);

  searchTerm = signal('');
  adding = signal(false);
  private retryTick = signal(0);

  retry() {
    this.retryTick.update((n) => n + 1);
  }

  onStudentAdded(student: Student) {
    this.adding.set(false);
    this.searchTerm.set(''); // a search filter could hide the student just added
    this.refresh.bump();
    this.router.navigate(['/students', student.id]);
  }

  private state$ = combineLatest([
    toObservable(this.searchTerm).pipe(debounceTime(250), distinctUntilChanged(), startWith('')),
    toObservable(this.refresh.tick),
    toObservable(this.retryTick),
  ]).pipe(
    switchMap(([term]) =>
      this.api.listStudents(term || undefined).pipe(
        map((students): RosterState => ({ students, loading: false, error: null })),
        startWith<RosterState>({ ...INITIAL_STATE, loading: true }),
        catchError(() =>
          of<RosterState>({
            students: [],
            loading: false,
            error: "Couldn't reach the server.",
          })
        )
      )
    )
  );

  state = toSignal(this.state$, { initialValue: INITIAL_STATE });
}
