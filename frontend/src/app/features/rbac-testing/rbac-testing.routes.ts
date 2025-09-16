import { Routes } from '@angular/router';
import { RbacTestingComponent } from './rbac-testing.component';
import { RbacDebugComponent } from './rbac-debug.component';

export const rbacTestingRoutes: Routes = [
    {
        path: '',
        component: RbacTestingComponent,
        title: 'RBAC Testing'
    },
    {
        path: 'debug',
        component: RbacDebugComponent,
        title: 'RBAC Debug'
    }
];
