import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { LoginComponent } from './components/login.component';
import { PanelComponent } from './components/panel.component';
export const routes: Routes = [
  {path: 'login', component: LoginComponent},
  {path: 'panel', component: PanelComponent, canActivate: [authGuard]},
  {path: '', pathMatch: 'full', redirectTo: 'login'},
  {path: '**', redirectTo: 'login'}
];
