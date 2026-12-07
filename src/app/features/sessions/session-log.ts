import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Session } from '../../core/models/tutorflow.models';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-session-log',
  imports: [FormsModule],
  templateUrl: './session-log.html',
  styleUrl: './session-log.css',
})
export class SessionLogComponent {
  sessions = input.required<Session[]>();
  logNote = output<{ session_date: string; note: string }>();
  update = output<{ id: number; session_date: string; note: string }>();
  remove = output<number>();

  date = signal(todayIso());
  note = signal('');

  /** The session currently being edited inline, if any. */
  editingId = signal<number | null>(null);
  editDate = signal('');
  editNote = signal('');

  submit() {
    const note = this.note().trim();
    if (!note) return;
    this.logNote.emit({ session_date: this.date(), note });
    this.note.set('');
  }

  startEdit(session: Session) {
    this.editingId.set(session.id);
    this.editDate.set(session.session_date);
    this.editNote.set(session.note);
  }

  cancelEdit() {
    this.editingId.set(null);
  }

  saveEdit(session: Session) {
    const note = this.editNote().trim();
    const date = this.editDate();
    if (!note || !date) return;
    // Only send what actually changed, so a no-op save is just a close.
    if (note !== session.note || date !== session.session_date) {
      this.update.emit({ id: session.id, session_date: date, note });
    }
    this.editingId.set(null);
  }

  confirmDelete(session: Session) {
    if (confirm(`Delete the ${session.session_date} session note?`)) {
      this.remove.emit(session.id);
    }
  }
}
