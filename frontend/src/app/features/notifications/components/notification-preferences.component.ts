import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { NotificationPreferences, NotificationCategory, NotificationType, UpdatePreferencesDto } from '@/app/shared/interfaces/notification.interface';
import { HeaderComponent } from '@/app/shared/components';
import { ButtonModule } from 'primeng/button';
import { InputSwitchModule } from 'primeng/inputswitch';
import { CheckboxModule } from 'primeng/checkbox';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';
import { AccordionModule } from 'primeng/accordion';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

@Component({
    selector: 'qc-notification-preferences',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        HeaderComponent,
        ButtonModule,
        InputSwitchModule,
        CheckboxModule,
        CardModule,
        DividerModule,
        AccordionModule,
        ToastModule,
    ],
    providers: [MessageService],
    templateUrl: './notification-preferences.component.html',
    styleUrl: './notification-preferences.component.css',
})
export class NotificationPreferencesComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private messageService = inject(MessageService);
    private destroyRef = inject(DestroyRef);

    preferences: NotificationPreferences | null = null;
    saving = false;
    categoryEnabled: Record<string, boolean> = {};

    notificationCategories = [
        {
            value: NotificationCategory.SYSTEM_SECURITY,
            label: 'System Security',
            description: 'Login alerts, permission changes, security events',
            icon: 'pi pi-shield',
            color: 'text-red-600',
        },
        {
            value: NotificationCategory.PROJECT_LIFECYCLE,
            label: 'Project Lifecycle',
            description: 'Project creation, status changes, deadlines',
            icon: 'pi pi-briefcase',
            color: 'text-blue-600',
        },
        {
            value: NotificationCategory.TASK_MANAGEMENT,
            label: 'Task Management',
            description: 'Task assignments, updates, completions',
            icon: 'pi pi-check-square',
            color: 'text-green-600',
        },
        {
            value: NotificationCategory.DOCUMENT_WORKFLOW,
            label: 'Document Workflow',
            description: 'Document uploads, reviews, approvals',
            icon: 'pi pi-file',
            color: 'text-purple-600',
        },
        {
            value: NotificationCategory.SAMPLE_MANAGEMENT,
            label: 'Sample Management',
            description: 'Sample requests, test results, inspections',
            icon: 'pi pi-chart-line',
            color: 'text-orange-600',
        },
        {
            value: NotificationCategory.DEVIATION_COMPLIANCE,
            label: 'Deviation & Compliance',
            description: 'Deviations, quality exceptions, dispositions',
            icon: 'pi pi-exclamation-triangle',
            color: 'text-yellow-600',
        },
        {
            value: NotificationCategory.COLLABORATION,
            label: 'Collaboration',
            description: 'Mentions, comments, team assignments',
            icon: 'pi pi-users',
            color: 'text-cyan-600',
        },
        {
            value: NotificationCategory.SYSTEM,
            label: 'System Announcements',
            description: 'System updates, maintenance notifications',
            icon: 'pi pi-megaphone',
            color: 'text-gray-600',
        },
    ];

    ngOnInit(): void {
        this.loadPreferences();
    }

    loadPreferences(): void {
        this.notificationsService
            .getPreferences()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((prefs: NotificationPreferences) => {
                this.preferences = prefs;
                // Initialize category checkboxes
                prefs.enabledCategories.forEach((cat: NotificationCategory) => {
                    this.categoryEnabled[cat] = true;
                });
            });
    }

    savePreferences(): void {
        if (!this.preferences) return;

        this.saving = true;

        // Update enabled categories based on checkboxes
        this.preferences.enabledCategories = Object.entries(this.categoryEnabled)
            .filter(([, enabled]) => enabled)
            .map(([category]) => category as NotificationCategory);

        // Convert preferences to DTO for update
        const updateDto: UpdatePreferencesDto = {
            channels: this.preferences.channels,
            enabledCategories: this.preferences.enabledCategories,
            quietHoursEnabled: this.preferences.quietHoursEnabled,
            quietHoursStart: this.preferences.quietHoursStart || undefined,
            quietHoursEnd: this.preferences.quietHoursEnd || undefined,
            groupByContext: this.preferences.groupByContext,
            desktopNotifications: this.preferences.desktopNotificationsEnabled,
            soundEnabled: this.preferences.soundEnabled,
        };

        this.notificationsService
            .updatePreferences(updateDto)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: () => {
                    this.saving = false;
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Preferences Saved',
                        detail: 'Your notification preferences have been updated successfully',
                    });
                },
                error: () => {
                    this.saving = false;
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to save notification preferences',
                    });
                },
            });
    }

    resetToDefaults(): void {
        this.saving = true;

        // Create default preferences DTO
        const defaultPreferences: UpdatePreferencesDto = {
            channels: {
                inApp: true,
                email: true,
                sms: false,
            },
            enabledCategories: Object.values(NotificationCategory),
            quietHoursEnabled: false,
            quietHoursStart: undefined,
            quietHoursEnd: undefined,
            groupByContext: true,
            desktopNotifications: true,
            soundEnabled: true,
            securityDigestEnabled: true,
        };

        // Save defaults to backend
        this.notificationsService
            .updatePreferences(defaultPreferences)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                next: (updatedPrefs: NotificationPreferences) => {
                    this.preferences = updatedPrefs;
                    
                    // Reset category checkboxes
                    this.categoryEnabled = {};
                    updatedPrefs.enabledCategories.forEach((cat: NotificationCategory) => {
                        this.categoryEnabled[cat] = true;
                    });

                    this.saving = false;
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Reset to Defaults',
                        detail: 'Preferences have been reset to default values and saved successfully',
                    });
                },
                error: () => {
                    this.saving = false;
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to reset preferences to defaults',
                    });
                },
            });
    }
}
