import { Routes } from '@angular/router';

export const RELEASE_ROUTES: Routes = [
    {
        path: '',
        loadComponent: () => import('./components/release-list.component').then((m) => m.ReleaseListComponent),
    },
    {
        path: 'create',
        loadComponent: () => import('./components/release-create.component').then((m) => m.ReleaseCreateComponent),
    },
    {
        path: ':id',
        loadComponent: () => import('./components/release-detail.component').then((m) => m.ReleaseDetailComponent),
    },
];


