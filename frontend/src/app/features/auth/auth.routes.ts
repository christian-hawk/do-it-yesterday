import { Routes } from '@angular/router';
import { LoginComponent } from './components/login.component';
import { ForgotPasswordComponent } from './components/forgot-password.component';
import { ResetPasswordComponent } from './components/reset-password.component';
import { VerifyEmailComponent } from './components/verify-email.component';
import { RegisterComponent } from './components/register.component';
import { MfaSetupComponent } from './components/mfa-setup.component';
import { MfaVerifyComponent } from './components/mfa-verify.component';
import { DeviceVerifyComponent } from './components/device-verify.component';

export const AUTH_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full',
    },
    {
        path: 'login',
        component: LoginComponent,
    },
    {
        path: 'register',
        component: RegisterComponent,
    },
    {
        path: 'verify-email/:token',
        component: VerifyEmailComponent,
    },
    {
        path: 'forgot-password',
        component: ForgotPasswordComponent,
    },
    {
        path: 'reset-password/:token',
        component: ResetPasswordComponent,
    },
    {
        path: 'mfa-setup',
        component: MfaSetupComponent,
    },
    {
        path: 'mfa-verify',
        component: MfaVerifyComponent,
    },
    {
        path: 'device-verify',
        component: DeviceVerifyComponent,
    },
];
