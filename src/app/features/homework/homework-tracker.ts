import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HomeworkItem } from '../../core/models/tutorflow.models';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-homework-tracker',
  imports: [FormsModule],
  templateUrl: './homework-tracker.html',
  styleUrl: './homework-tracker.css',
})
export class HomeworkTrackerComponent {
  items = input.required<HomeworkItem[]>();
  assign = output<{ description: string; due_date: string | null }>();
  toggle = output<{ id: number; completed: boolean }>();
  update = output<{ id: number; description: string; due_date: string | null }>();
  remove = output<number>();

  description = signal('');
  dueDate = signal('');

  /** The item currently being edited inline, if any. */
  editingId = signal<number | null>(null);
  editDescription = signal('');
  editDueDate = signal('');

  submit() {
    const description = this.description().trim();
    if (!description) return;
    this.assign.emit({ description, due_date: this.dueDate() || null });
    this.description.set('');
    this.dueDate.set('');
  }

  isOverdue(item: HomeworkItem): boolean {
    if (!item.due_date) return false;
    return item.due_date < todayIso();
  }

  startEdit(item: HomeworkItem) {
    this.editingId.set(item.id);
    this.editDescription.set(item.description);
    this.editDueDate.set(item.due_date ?? '');
  }

  cancelEdit() {
    this.editingId.set(null);
  }

  saveEdit(item: HomeworkItem) {
    const description = this.editDescription().trim();
    const dueDate = this.editDueDate() || null;
    if (!description) return;
    if (description !== item.description || dueDate !== item.due_date) {
      this.update.emit({ id: item.id, description, due_date: dueDate });
    }
    this.editingId.set(null);
  }

  confirmDelete(item: HomeworkItem) {
    if (confirm(`Delete "${item.description}"?`)) {
      this.remove.emit(item.id);
    }
  }
}
