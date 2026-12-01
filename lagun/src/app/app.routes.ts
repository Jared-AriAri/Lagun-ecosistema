import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { PublicLayoutComponent } from './layouts/public-layout/public-layout.component';
import { AdminGuard } from './core/auth/admin.guard';
import { AuthGuard } from './core/auth/auth.guard';
import { AuthService } from './core/auth/auth.service';
import { LAGUN_BROWSER_PLATFORM, SupabaseService } from './services/supabase.service';

export const routes: Routes = [
  {
    path: 'tv',
    providers: [{ provide: LAGUN_BROWSER_PLATFORM, useValue: 'tv' }, SupabaseService, AuthService],
    resolve: { sessionReady: () => inject(AuthService).init() },
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./tv').then((m) => m.TvComponent) },
      { path: 'login', loadComponent: () => import('./tv/auth/pages/login.page').then((m) => m.LoginPage) },
      { path: 'register', loadComponent: () => import('./tv/auth/pages/register.page').then((m) => m.RegisterPage) },
      { path: 'confirm-email', loadComponent: () => import('./tv/auth/pages/confirm-email.page').then((m) => m.ConfirmEmailPage) },
      { path: ':type/:slug', loadComponent: () => import('./tv/detials/tv-detail').then((m) => m.TvDetailComponent) },
    ],
  },
  {
    path: '',
    component: PublicLayoutComponent,
    resolve: { sessionReady: () => inject(AuthService).init() },
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/landing/pages/landing.page').then((m) => m.LandingPage),
      },
      {
        path: 'news',
        loadComponent: () =>
          import('./features/news/pages/news-list.page').then((m) => m.NewsListPage),
      },
      {
        path: 'news/:slug',
        loadComponent: () =>
          import('./features/news/pages/news-detail.page').then((m) => m.NewsDetailPage),
      },
      {
        path: 'reviews',
        loadComponent: () =>
          import('./features/reviews/pages/reviews-list.page').then((m) => m.ReviewsListPage),
      },
      {
        path: 'reviews/:slug',
        loadComponent: () =>
          import('./features/reviews/pages/review-detail.page').then((m) => m.ReviewDetailPage),
      },
      {
        path: 'terminos',
        loadComponent: () =>
          import('./features/legal/pages/terms.page').then((m) => m.TermsPage),
      },
      {
        path: 'privacidad',
        loadComponent: () =>
          import('./features/legal/pages/privacy.page').then((m) => m.PrivacyPage),
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/pages/login.page').then((m) => m.LoginPage),
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./features/auth/pages/register.page').then((m) => m.RegisterPage),
      },
      {
        path: 'mi-cuenta',
        canActivate: [async () => {
          const auth = inject(AuthService);
          const router = inject(Router);
          return await auth.isLoggedIn() || auth.offlineProfileSnapshot() ? true : router.parseUrl('/login');
        }],
        loadComponent: () =>
          import('./features/profile/pages/mi-cuenta.page').then((m) => m.MiCuentaPage),
      },
      {
        path: 'writer',
        canActivate: [async () => {
          const auth = inject(AuthService);
          const router = inject(Router);
          await auth.init();
          return auth.editorIdentity() ? true : router.parseUrl(auth.isLoggedInSnapshot() ? '/' : '/login');
        }],
        loadComponent: () =>
          import('./features/writer/pages/writer.page').then((m) => m.WriterPage),
      },
      {
        path: 'admin',
        canActivate: [AuthGuard, AdminGuard],
        loadComponent: () =>
          import('./features/admin/pages/admin-users.page').then((m) => m.AdminUsersPage),
      }
    ],
  },
  { path: '**', redirectTo: '' },
];
