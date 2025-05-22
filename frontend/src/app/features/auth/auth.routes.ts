import { Routes } from '@angular/router';
import { LoginComponent } from './components/login.component';
import { RemindPasswordComponent } from './components/remind-password.component';
import { ResetPasswordComponent } from './components/reset-password.component';
import { VerifyEmailComponent } from './components/verify-email.component';
import { RegisterComponent } from './components/register.component';
import { MfaSetupComponent } from './components/mfa-setup.component';
import { MfaVerifyComponent } from './components/mfa-verify.component';
import { DeviceVerifyComponent } from './components/device-verify.component';
import { PasswordChangeComponent } from './components/password-change.component';
import { PublicGuard } from '@/app/core/guards/public.guard';

export const AUTH_ROUTES: Routes = [
    {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full',
    },
    {
        path: 'login',
        component: LoginComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'register',
        component: RegisterComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'verify-email/:token',
        component: VerifyEmailComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'remind-password',
        component: RemindPasswordComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'reset-password/:token',
        component: ResetPasswordComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'mfa-setup',
        component: MfaSetupComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'mfa-verify',
        component: MfaVerifyComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'device-verify',
        component: DeviceVerifyComponent,
        canActivate: [PublicGuard]
    },
    {
        path: 'password-change',
        component: PasswordChangeComponent,
        canActivate: [PublicGuard]
    },
];
