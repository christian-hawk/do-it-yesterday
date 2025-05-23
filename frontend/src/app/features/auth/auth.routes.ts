import { publicGuard } from '@/app/core/guards';
import { Routes } from '@angular/router';
import {
    DeviceVerifyComponent,
    MfaSetupComponent,
    MfaVerifyComponent,
    PasswordChallengeComponent,
    PasswordRemindComponent,
    PasswordResetComponent,
    RegisterComponent,
    VerifyEmailComponent,
} from './components';
import { LoginComponent } from './components/login.component';

export const AUTH_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full',
    },
    {
        path: 'login',
        component: LoginComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'register',
        component: RegisterComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'verify-email/:token',
        component: VerifyEmailComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'remind-password',
        component: PasswordRemindComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'reset-password/:token',
        component: PasswordResetComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'mfa-setup',
        component: MfaSetupComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'mfa-verify',
        component: MfaVerifyComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'device-verify',
        component: DeviceVerifyComponent,
        canActivate: [publicGuard],
    },
    {
        path: 'password-change',
        component: PasswordChallengeComponent,
        canActivate: [publicGuard],
    },
];
