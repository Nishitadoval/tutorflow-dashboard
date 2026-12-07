import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TutorflowApiService } from '../../core/services/tutorflow-api.service';
import { Student } from '../../core/models/tutorflow.models';
import { apiErrorMessage } from '../../core/http/api-error';

@Component({
  selector: 'app-add-student-form',
  imports: [FormsModule],
  templateUrl: './add-student-form.html',
  styleUrl: './add-student-form.css',
})
export class AddStudentFormComponent {
  private api = inject(TutorflowApiService);

  created = output<Student>();

  name = signal('');
  grade = signal('');
  subjectFocus = signal('');
  parentEmail = signal('');
  saving = signal(false);
  error = signal<string | null>(null);

  submit() {
    const name = this.name().trim();
    if (!name || this.saving()) return;

    this.saving.set(true);
    this.error.set(null);
    this.api
      .createStudent({
        name,
        grade: this.grade().trim(),
        subject_focus: this.subjectFocus().trim(),
        parent_email: this.parentEmail().trim(),
      })
      .subscribe({
        next: (student) => {
          this.saving.set(false);
          this.created.emit(student);
        },
        error: (err) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(err, "Couldn't add the student. Please try again."));
        },
      });
  }
}
