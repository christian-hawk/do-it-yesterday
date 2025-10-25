import { Routes } from '@angular/router';
import { NotificationsProfessionalComponent } from './components/notifications-professional.component';
import { NotificationsEnhancedComponent } from './components/notifications-enhanced.component';
import { NotificationPreferencesComponent } from './components/notification-preferences.component';
import { SecurityDashboardComponent } from './components/security-dashboard.component';
import { NotificationsComponent } from './components/notifications.component';

export const NOTIFICATIONS_ROUTES: Routes = [
    {
        path: '',
        component: NotificationsProfessionalComponent,
        title: 'Notifications',
    },
    {
        path: 'enhanced',
        component: NotificationsEnhancedComponent,
        title: 'Notifications (Enhanced)',
    },
    {
        path: 'preferences',
        component: NotificationPreferencesComponent,
        title: 'Notification Preferences',
    },
    {
        path: 'security',
        component: SecurityDashboardComponent,
        title: 'Security Dashboard',
    },
    {
        path: 'simple',
        component: NotificationsComponent,
        title: 'Notifications (Simple)',
    },
];


