import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { NotificationPreferences, NotificationCategory, NotificationType } from '@/app/shared/interfaces/notification.interface';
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
    template: `
        <qc-header title="Notification Preferences">
            <div class="flex gap-3">
                <p-button
                    label="Save Preferences"
                    icon="pi pi-save"
                    styleClass="save-preferences-btn"
                    (click)="savePreferences()"
                    [loading]="saving"
                />
                <p-button
                    label="Reset to Defaults"
                    icon="pi pi-refresh"
                    severity="secondary"
                    [outlined]="true"
                    (click)="resetToDefaults()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            @if (preferences) {
                <div class="max-w-5xl mx-auto space-y-6">
                    <!-- Delivery Channels -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                        <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                            <h2 class="text-xl font-bold flex items-center gap-3">
                                <i class="pi pi-send text-lime-600"></i>
                                Delivery Channels
                            </h2>
                            <p class="text-sm opacity-70 mt-2">Choose how you want to receive notifications</p>
                        </div>
                        <div class="p-6 space-y-6">
                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div class="flex items-center gap-4">
                                    <div class="w-12 h-12 bg-lime-100 rounded-lg flex items-center justify-center">
                                        <i class="pi pi-bell text-lime-600 text-xl"></i>
                                    </div>
                                    <div>
                                        <h3 class="font-semibold">In-App Notifications</h3>
                                        <p class="text-sm opacity-70">Show notifications in the application</p>
                                    </div>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.channels.inApp" />
                            </div>

                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div class="flex items-center gap-4">
                                    <div class="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                                        <i class="pi pi-envelope text-blue-600 text-xl"></i>
                                    </div>
                                    <div>
                                        <h3 class="font-semibold">Email Notifications</h3>
                                        <p class="text-sm opacity-70">Receive notifications via email</p>
                                    </div>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.channels.email" />
                            </div>

                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div class="flex items-center gap-4">
                                    <div class="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                                        <i class="pi pi-mobile text-purple-600 text-xl"></i>
                                    </div>
                                    <div>
                                        <h3 class="font-semibold">SMS Notifications</h3>
                                        <p class="text-sm opacity-70">Receive urgent notifications via SMS</p>
                                    </div>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.channels.sms" />
                            </div>
                        </div>
                    </div>

                    <!-- Notification Categories -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                        <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                            <h2 class="text-xl font-bold flex items-center gap-3">
                                <i class="pi pi-tags text-lime-600"></i>
                                Notification Categories
                            </h2>
                            <p class="text-sm opacity-70 mt-2">Enable or disable entire categories of notifications</p>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                @for (category of notificationCategories; track category.value) {
                                    <div class="flex items-start gap-3 p-4 border-1 border-neutral-150 rounded-lg hover:bg-gray-50 transition-colors">
                                        <p-checkbox
                                            [binary]="true"
                                            [(ngModel)]="categoryEnabled[category.value]"
                                            inputId="cat-{{category.value}}"
                                        />
                                        <label [for]="'cat-' + category.value" class="flex-1 cursor-pointer">
                                            <div class="font-semibold flex items-center gap-2">
                                                <i [class]="category.icon" [class]="category.color"></i>
                                                {{ category.label }}
                                            </div>
                                            <p class="text-sm opacity-70 mt-1">{{ category.description }}</p>
                                        </label>
                                    </div>
                                }
                            </div>
                        </div>
                    </div>

                    <!-- Display Options -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                        <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                            <h2 class="text-xl font-bold flex items-center gap-3">
                                <i class="pi pi-cog text-lime-600"></i>
                                Display Options
                            </h2>
                            <p class="text-sm opacity-70 mt-2">Customize how notifications are displayed</p>
                        </div>
                        <div class="p-6 space-y-6">
                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div>
                                    <h3 class="font-semibold">Desktop Notifications</h3>
                                    <p class="text-sm opacity-70">Show browser desktop notifications</p>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.desktopNotifications" />
                            </div>

                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div>
                                    <h3 class="font-semibold">Sound Alerts</h3>
                                    <p class="text-sm opacity-70">Play sound when receiving notifications</p>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.soundEnabled" />
                            </div>
                        </div>
                    </div>

                    <!-- Save Button -->
                    <div class="flex justify-end gap-3">
                        <p-button
                            label="Reset to Defaults"
                            icon="pi pi-refresh"
                            severity="secondary"
                            [outlined]="true"
                            (click)="resetToDefaults()"
                        />
                        <p-button
                            label="Save Preferences"
                            icon="pi pi-save"
                            styleClass="save-preferences-btn"
                            (click)="savePreferences()"
                            [loading]="saving"
                        />
                    </div>
                </div>
            }
        </div>

        <p-toast />
    `,
    styles: [`
        :host {
            display: block;
        }

        .space-y-6 > * + * {
            margin-top: 1.5rem;
        }

        input[type="time"] {
            font-family: inherit;
        }

        ::ng-deep .p-inputswitch.p-inputswitch-checked .p-inputswitch-slider {
            background: #84cc16 !important;
        }

        ::ng-deep .p-checkbox .p-checkbox-box.p-highlight {
            background: #84cc16 !important;
            border-color: #84cc16 !important;
        }

        ::ng-deep .save-preferences-btn {
            background: #1e293b !important;
            border-color: #1e293b !important;
            color: white !important;
        }

        ::ng-deep .save-preferences-btn:hover {
            background: #334155 !important;
            border-color: #334155 !important;
        }
    `],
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
            .subscribe(prefs => {
                this.preferences = prefs;
                // Initialize category checkboxes
                prefs.enabledCategories.forEach(cat => {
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

        this.notificationsService
            .updatePreferences(this.preferences)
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
        this.notificationsService
            .getPreferences()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(prefs => {
                this.preferences = {
                    ...prefs,
                    channels: {
                        inApp: true,
                        email: true,
                        sms: false,
                    },
                    enabledCategories: Object.values(NotificationCategory),
                    quietHoursEnabled: false,
                    groupByContext: true,
                    desktopNotifications: true,
                    soundEnabled: true,
                };

                // Reset category checkboxes
                this.categoryEnabled = {};
                this.preferences.enabledCategories.forEach(cat => {
                    this.categoryEnabled[cat] = true;
                });

                this.messageService.add({
                    severity: 'info',
                    summary: 'Reset to Defaults',
                    detail: 'Preferences have been reset. Click Save to apply changes.',
                });
            });
    }
}


