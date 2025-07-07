import { ClientsComponent } from './components/clients.component';
import { ClientInformationRecordsComponent } from './components/client-information-records.component';
import { ClientInformationRecordDetailComponent } from './components/cir-details/client-information-record-detail.component';
import { CreateCirContainerComponent } from './components/cir-forms/containers/create-cir-container.component';
import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '@/app/core/guards';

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
        path: 'records/new',
        component: CreateCirContainerComponent,
        canDeactivate: [unsavedChangesGuard],
    },
    {
        path: 'records/:id',
        component: ClientInformationRecordDetailComponent,
    },
    {
        path: 'records/:id/edit',
        component: CreateCirContainerComponent,
        canDeactivate: [unsavedChangesGuard],
    },
];
