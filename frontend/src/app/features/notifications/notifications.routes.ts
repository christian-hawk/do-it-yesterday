import { Routes } from '@angular/router';
import { NotificationsProfessionalComponent } from './components/notifications-professional.component';
import { NotificationsEnhancedComponent } from './components/notifications-enhanced.component';
import { NotificationPreferencesComponent } from './components/notification-preferences.component';
import { SecurityDashboardComponent } from './components/security-dashboard.component';
import { NotificationDetailPageComponent } from './components/notification-detail-page.component';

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
        path: ':id',
        component: NotificationDetailPageComponent,
        title: 'Notification Details',
    },
];


