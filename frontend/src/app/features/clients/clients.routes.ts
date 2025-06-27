import { ClientsComponent } from './components/clients.component';
import { ClientInformationRecordsComponent } from './components/client-information-records.component';
import { ClientInformationRecordDetailComponent } from './components/cir-details/client-information-record-detail.component';
import { ClientInformationRecordFormComponent } from './components/client-information-record-form.component';
import { Routes } from '@angular/router';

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
        component: ClientInformationRecordFormComponent,
    },
    {
        path: 'records/:id',
        component: ClientInformationRecordDetailComponent,
    },
    {
        path: 'records/:id/edit',
        component: ClientInformationRecordFormComponent,
    },
];
