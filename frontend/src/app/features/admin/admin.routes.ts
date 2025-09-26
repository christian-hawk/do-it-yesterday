import { Routes } from '@angular/router';
import { AdminDashboardComponent } from './components/admin-dashboard.component';
import { UsersManagementComponent } from './components/users-management.component';
import { canReadUsersGuard, canManageUsersGuard } from '@/app/core/guards';

export const ADMIN_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
    },
    {
        path: 'dashboard',
        component: AdminDashboardComponent,
        title: 'Admin Dashboard'
    },
    {
        path: 'users',
        component: UsersManagementComponent,
        canActivate: [canReadUsersGuard],
        title: 'User Management'
    },
];
