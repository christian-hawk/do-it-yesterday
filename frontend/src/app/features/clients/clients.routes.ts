import { ClientsComponent } from './components/clients.component';
import { ClientInformationRecordsComponent } from './components/client-information-records.component';
import { ClientInformationRecordDetailComponent } from './components/cir-details/client-information-record-detail.component';
import { CreateCirContainerComponent } from './components/cir-forms/containers/create-cir-container.component';
import { CirImportComponent } from './components/cir-import.component';
import { AccessControlComponent } from './components/access-control/access-control.component';
import { Routes } from '@angular/router';
import { unsavedChangesGuard, canCreateClientsGuard, canUpdateClientsGuard } from '@/app/core/guards';

export const CLIENTS_ROUTES: Routes = [
    {
        path: '',
        component: ClientsComponent,
    },
    {
        path: 'records',
        component: ClientInformationRecordsComponent,
    },
    {
        path: 'records/import',
        component: CirImportComponent,
        canActivate: [canCreateClientsGuard],
        title: 'Import CIR'
    },
    {
        path: 'records/new',
        component: CreateCirContainerComponent,
        canActivate: [canCreateClientsGuard],
        canDeactivate: [unsavedChangesGuard],
        title: 'Create Client Information Record'
    },
    {
        path: 'records/:id',
        component: ClientInformationRecordDetailComponent,
        title: 'Client Information Record Details'
    },
    {
        path: 'records/:id/edit',
        component: CreateCirContainerComponent,
        canActivate: [canUpdateClientsGuard],
        canDeactivate: [unsavedChangesGuard],
        title: 'Edit Client Information Record'
    },
    {
        path: 'access-control',
        component: AccessControlComponent,
        canActivate: [canUpdateClientsGuard],
        title: 'Client Access Control'
    },
];
