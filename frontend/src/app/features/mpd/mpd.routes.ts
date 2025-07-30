import { Routes } from '@angular/router';
import { ProductsListComponent } from './components/products-list.component';
import { OrganizationsListComponent } from './components/organizations-list.component';
import { ProductDetailComponent } from './components/product-detail/product-detail.component';
import { ProductEditComponent } from './components/product-detail/product-edit.component';
import { OrganizationDetailComponent } from './components/organization-detail/organization-detail.component';
import { OrganizationEditComponent } from './components/organization-detail/organization-edit.component';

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
        path: 'products/new',
        component: ProductEditComponent,
    },
    {
        path: 'products/:id',
        component: ProductDetailComponent,
    },
    {
        path: 'products/:id/edit',
        component: ProductEditComponent,
    },
    {
        path: 'organizations',
        component: OrganizationsListComponent,
    },
    {
        path: 'organizations/new',
        component: OrganizationEditComponent,
    },
    {
        path: 'organizations/:id',
        component: OrganizationDetailComponent,
    },
    {
        path: 'organizations/:id/edit',
        component: OrganizationEditComponent,
    },
];
