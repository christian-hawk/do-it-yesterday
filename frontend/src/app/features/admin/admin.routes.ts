import { Routes } from '@angular/router';
import { AdminDashboardComponent } from './components/admin-dashboard.component';
import { UsersManagementComponent } from './components/users-management.component';

export const ADMIN_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
    },
    {
        path: 'dashboard',
        component: AdminDashboardComponent,
    },
    {
        path: 'users',
        component: UsersManagementComponent,
    },
];
