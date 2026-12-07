import { Routes } from '@angular/router';
import { HomeComponent } from './features/home/home';
import { StudentWorkspaceComponent } from './features/workspace/workspace';

export const routes: Routes = [
  { path: '', component: HomeComponent, pathMatch: 'full' },
  { path: 'students/:id', component: StudentWorkspaceComponent },
  { path: '**', redirectTo: '' },
];
