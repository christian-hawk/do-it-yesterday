import { Routes } from '@angular/router';
import {
    DevicesComponent,
    MfaMethodsComponent,
    PasswordChangeComponent,
    ProfileComponent,
    SettingsComponent,
    SignaturesComponent,
} from './components';

export const SETTINGS_ROUTES: Routes = [
    {
        path: '',
        component: SettingsComponent,
        children: [
            {
                path: '',
                component: ProfileComponent,
            },
            {
                path: 'devices',
                component: DevicesComponent,
            },
            {
                path: 'mfa-methods',
                component: MfaMethodsComponent,
            },
            {
                path: 'change-password',
                component: PasswordChangeComponent,
            },
            {
                path: 'signatures',
                component: SignaturesComponent,
            },
        ],
    },
];
