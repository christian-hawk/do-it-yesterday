import { ReportsComponent } from './components/reports.component';
import { ConfirmatoryTestingListComponent } from './components/confirmatory-testing/confirmatory-testing-list.component';
import { ConfirmatoryTestingDetailComponent } from './components/confirmatory-testing/confirmatory-testing-detail.component';
import { ConfirmatoryTestingFormComponent } from './components/confirmatory-testing/confirmatory-testing-form.component';
import { AuditLogDetailComponent } from './components/confirmatory-testing/audit-log-detail.component';
import { Routes } from '@angular/router';

export const REPORTS_ROUTES: Routes = [
    {
        path: '',
        component: ReportsComponent,
    },
    {
        path: 'confirmatory-testing',
        component: ConfirmatoryTestingListComponent,
        title: 'Confirmatory Testing Schedule',
    },
    {
        path: 'confirmatory-testing/new',
        component: ConfirmatoryTestingFormComponent,
        title: 'Create Confirmatory Testing Schedule',
    },
    {
        path: 'confirmatory-testing/:id',
        component: ConfirmatoryTestingDetailComponent,
        title: 'Confirmatory Testing Schedule Details',
    },
    {
        path: 'confirmatory-testing/:scheduleId/audit-log/:yearlyTestId',
        component: AuditLogDetailComponent,
        title: 'Audit Log',
    },
    {
        path: 'confirmatory-testing/:id/edit',
        component: ConfirmatoryTestingFormComponent,
        title: 'Edit Confirmatory Testing Schedule',
    },
];
