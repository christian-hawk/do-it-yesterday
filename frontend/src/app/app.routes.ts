import { AuthGuard } from '@/app/core/guards/auth.guard';
import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
    {
        path: '',
        redirectTo: 'auth/login',
        pathMatch: 'full',
    },
    {
        path: 'auth',
        loadChildren: () => import('./features/auth/auth.routes').then((r) => r.AUTH_ROUTES),
    },
    {
        path: 'profile',
        loadChildren: () => import('./features/profile/profile.routes').then((r) => r.PROFILE_ROUTES),
        canActivate: [AuthGuard],
    },
    {
        path: 'admin',
        loadChildren: () => import('./features/admin/admin.routes').then((r) => r.ADMIN_ROUTES),
        canActivate: [AuthGuard],
        canMatch: [adminGuard],
    },
    {
        path: '**',
        redirectTo: 'auth/login',
    },
];
