import { Routes } from '@angular/router';
import { ProfileComponent } from './components/profile.component';
import { DevicesComponent } from './components/devices.component';
import { MfaMethodsComponent } from './components/mfa-methods.component';
import { ChangePasswordComponent } from './components/change-password.component';

export const PROFILE_ROUTES: Routes = [
    {
        path: '',
        component: ProfileComponent
    },
    {
        path: 'devices',
        component: DevicesComponent
    },
    {
        path: 'mfa-methods',
        component: MfaMethodsComponent
    },
    {
        path: 'change-password',
        component: ChangePasswordComponent
    }
];