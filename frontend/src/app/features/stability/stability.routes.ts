import { Routes } from '@angular/router';

export const STABILITY_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'confirmatory-testing',
        pathMatch: 'full',
    },
    {
        path: 'confirmatory-testing',
        loadComponent: () =>
            import('../reports/components/confirmatory-testing/confirmatory-testing-list.component').then(
                (m) => m.ConfirmatoryTestingListComponent,
            ),
        title: 'Confirmatory Testing Schedule',
    },
    {
        path: 'confirmatory-testing/new',
        loadComponent: () =>
            import('../reports/components/confirmatory-testing/confirmatory-testing-form.component').then(
                (m) => m.ConfirmatoryTestingFormComponent,
            ),
        title: 'Create Confirmatory Testing Schedule',
    },
    {
        path: 'confirmatory-testing/:id',
        loadComponent: () =>
            import('../reports/components/confirmatory-testing/confirmatory-testing-detail.component').then(
                (m) => m.ConfirmatoryTestingDetailComponent,
            ),
        title: 'Confirmatory Testing Schedule Details',
    },
    {
        path: 'confirmatory-testing/:scheduleId/audit-log/:yearlyTestId',
        loadComponent: () =>
            import('../reports/components/confirmatory-testing/audit-log-detail.component').then(
                (m) => m.AuditLogDetailComponent,
            ),
        title: 'Audit Log',
    },
    {
        path: 'confirmatory-testing/:id/edit',
        loadComponent: () =>
            import('../reports/components/confirmatory-testing/confirmatory-testing-form.component').then(
                (m) => m.ConfirmatoryTestingFormComponent,
            ),
        title: 'Edit Confirmatory Testing Schedule',
    },
];
