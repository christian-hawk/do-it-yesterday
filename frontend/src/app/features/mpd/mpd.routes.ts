import { Routes } from '@angular/router';
import { ProductsListComponent } from './components/products-list.component';
import { OrganizationsListComponent } from './components/organizations-list.component';
import { ProductDetailComponent } from './components/product-detail/product-detail.component';
import { ProductEditComponent } from './components/product-detail/product-edit.component';
import { MpdImportComponent } from './components/mpd-import.component';
import { OrganizationDetailComponent } from './components/organization-detail/organization-detail.component';
import { OrganizationEditComponent } from './components/organization-detail/organization-edit.component';
import {
    canCreateProductsGuard,
    canUpdateProductsGuard,
    canCreateOrganizationsGuard,
    canUpdateOrganizationsGuard
} from '@/app/core/guards';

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
        path: 'import',
        component: MpdImportComponent,
        canActivate: [canCreateProductsGuard],
        title: 'Import MPD'
    },
    {
        path: 'products/new',
        component: ProductEditComponent,
        canActivate: [canCreateProductsGuard],
        title: 'Create New Product'
    },
    {
        path: 'products/:id',
        component: ProductDetailComponent,
        title: 'Product Details'
    },
    {
        path: 'products/:id/edit',
        component: ProductEditComponent,
        canActivate: [canUpdateProductsGuard],
        title: 'Edit Product'
    },
    {
        path: 'organizations',
        component: OrganizationsListComponent,
        title: 'Organizations'
    },
    {
        path: 'organizations/new',
        component: OrganizationEditComponent,
        canActivate: [canCreateOrganizationsGuard],
        title: 'Create New Organization'
    },
    {
        path: 'organizations/:id',
        component: OrganizationDetailComponent,
        title: 'Organization Details'
    },
    {
        path: 'organizations/:id/edit',
        component: OrganizationEditComponent,
        canActivate: [canUpdateOrganizationsGuard],
        title: 'Edit Organization'
    },
];
