import {Routes} from '@angular/router';
import {tierAccessGuard} from './guards/tier-access.guard';
import {adminAuthGuard} from './guards/admin-auth.guard';

export const routes: Routes = [
  {path: '', pathMatch: 'full', children: []},
  {path: 'dashboard', pathMatch: 'full', children: []},
  {path: 'courses', pathMatch: 'full', children: []},
  {path: 'mentors', pathMatch: 'full', children: []},
  {path: 'life-lessons', pathMatch: 'full', children: []},
  {path: 'quests', pathMatch: 'full', redirectTo: 'life-lessons'},
  {path: 'growth-quests', pathMatch: 'full', redirectTo: 'life-lessons'},
  {path: 'your-key', pathMatch: 'full', children: []},
  {path: 'faq', pathMatch: 'full', children: []},
  {path: 'coach-spark', pathMatch: 'full', redirectTo: 'your-key'},
  {path: 'community', pathMatch: 'full', children: []},
  {path: 'partners', pathMatch: 'full', children: []},
  {path: 'p/:slug', children: []},
  {path: 'profile', pathMatch: 'full', children: []},
  {path: 'settings', pathMatch: 'full', children: []},
  {path: 'privacy', loadComponent: () => import('./components/legal-page.component').then(module => module.LegalPageComponent), data: {page: 'privacy'}},
  {path: 'terms', loadComponent: () => import('./components/legal-page.component').then(module => module.LegalPageComponent), data: {page: 'terms'}},

  {path: 'admin/login', title: 'Super Admin Access | Lyft’d', loadComponent: () => import('./pages/admin/admin-login/admin-login.component').then(module => module.AdminLoginComponent)},
  {path: 'admin/content', title: 'Media CMS | Lyft’d', canActivate: [adminAuthGuard], loadComponent: () => import('./pages/admin/admin-content.component').then(module => module.AdminContentComponent)},
  {path: 'admin/sponsors', title: 'Partner Co-Branding | Lyft’d', loadComponent: () => import('./pages/admin/sponsor-admin/sponsor-admin.component').then(module => module.SponsorAdminComponent), canActivate: [adminAuthGuard]},
  {path: 'join', loadComponent: () => import('./components/join.component').then(module => module.JoinComponent)},
  {
    path: 'courses/:moduleId/units/:unitId',
    loadComponent: () => import('./components/course-unit.component').then(module => module.CourseUnitComponent),
    canActivate: [tierAccessGuard],
  },
  {
    path: 'modules/:moduleId/units/:unitId',
    loadComponent: () => import('./components/course-unit.component').then(module => module.CourseUnitComponent),
    canActivate: [tierAccessGuard],
  },
  {path: '**', redirectTo: ''},
];
