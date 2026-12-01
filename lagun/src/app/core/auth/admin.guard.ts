import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

export const AdminGuard = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.init();

  if (auth.roleSnapshot() === 'admin') {
    return true;
  }

  return router.parseUrl('/');
};
