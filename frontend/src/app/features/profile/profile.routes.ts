import { Routes } from '@angular/router';
import { ProfileComponent } from './components/profile.component';
import { DevicesComponent } from './components/devices.component';

export const PROFILE_ROUTES: Routes = [
    {
        path: '',
        component: ProfileComponent
    },
    {
        path: 'devices',
        component: DevicesComponent
    }
];