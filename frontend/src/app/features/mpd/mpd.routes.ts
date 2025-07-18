import { Routes } from '@angular/router';
import { ProductsListComponent } from './components/products-list.component';
import { OrganizationsListComponent } from './components/organizations-list.component';

export const MPD_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'products',
        pathMatch: 'full',
    },
    {
        path: 'products',
        component: ProductsListComponent,
    },
    {
        path: 'organizations',
        component: OrganizationsListComponent,
    },
];
