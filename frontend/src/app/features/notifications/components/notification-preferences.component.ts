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
                            <h2 class="text-xl font-bold text-gray-900 flex items-center gap-3">
                                <i class="pi pi-send text-lime-600"></i>
                                Delivery Channels
                            </h2>
                            <p class="text-sm text-gray-500 mt-2">Choose how you want to receive notifications</p>
                        </div>
                        <div class="p-6 space-y-6">
                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div class="flex items-center gap-4">
                                    <div class="w-12 h-12 bg-lime-100 rounded-lg flex items-center justify-center">
                                        <i class="pi pi-bell text-lime-600 text-xl"></i>
                                    </div>
                                    <div>
                                        <h3 class="font-semibold text-gray-900">In-App Notifications</h3>
                                        <p class="text-sm text-gray-500">Show notifications in the application</p>
                                    </div>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.channels.inApp" />
                            </div>

                            <!-- Email Notifications -->
                            <div class="p-4 bg-gray-50 rounded-lg space-y-4">
                                <div class="flex items-center justify-between">
                                    <div class="flex items-center gap-4">
                                        <div class="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                                            <i class="pi pi-envelope text-blue-600 text-xl"></i>
                                        </div>
                                        <div>
                                            <h3 class="font-semibold text-gray-900">Email Notifications</h3>
                                            <p class="text-sm text-gray-500">Choose which priority levels trigger emails</p>
                                        </div>
                                    </div>
                                    <p-inputSwitch [(ngModel)]="preferences.channels.email.enabled" />
                                </div>
                                @if (preferences.channels.email.enabled) {
                                    <div class="ml-16 space-y-2">
                                        <p class="text-sm font-medium text-gray-700">Send email for:</p>
                                        <div class="grid grid-cols-2 gap-2">
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="emailPriorities.urgent"
                                                    inputId="email-urgent"
                                                />
                                                <label for="email-urgent" class="cursor-pointer flex-1">
                                                    <span class="font-medium">🚨 Urgent</span>
                                                    <span class="text-xs text-gray-500 block">Critical alerts</span>
                                                </label>
                                            </div>
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="emailPriorities.high"
                                                    inputId="email-high"
                                                />
                                                <label for="email-high" class="cursor-pointer flex-1">
                                                    <span class="font-medium">⚠️ High</span>
                                                    <span class="text-xs text-gray-500 block">Important updates</span>
                                                </label>
                                            </div>
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="emailPriorities.normal"
                                                    inputId="email-normal"
                                                />
                                                <label for="email-normal" class="cursor-pointer flex-1">
                                                    <span class="font-medium">📋 Normal</span>
                                                    <span class="text-xs text-gray-500 block">Regular notifications</span>
                                                </label>
                                            </div>
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="emailPriorities.low"
                                                    inputId="email-low"
                                                />
                                                <label for="email-low" class="cursor-pointer flex-1">
                                                    <span class="font-medium">ℹ️ Low</span>
                                                    <span class="text-xs text-gray-500 block">FYI updates</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                }
                            </div>

                            <!-- SMS Notifications -->
                            <div class="p-4 bg-gray-50 rounded-lg space-y-4">
                                <div class="flex items-center justify-between">
                                    <div class="flex items-center gap-4">
                                        <div class="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                                            <i class="pi pi-mobile text-purple-600 text-xl"></i>
                                        </div>
                                        <div>
                                            <h3 class="font-semibold text-gray-900">SMS Notifications</h3>
                                            <p class="text-sm text-gray-500">Choose which priority levels trigger SMS</p>
                                        </div>
                                    </div>
                                    <p-inputSwitch [(ngModel)]="preferences.channels.sms.enabled" />
                                </div>
                                @if (preferences.channels.sms.enabled) {
                                    <div class="ml-16 space-y-2">
                                        <p class="text-sm font-medium text-gray-700">Send SMS for:</p>
                                        <div class="grid grid-cols-2 gap-2">
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="smsPriorities.urgent"
                                                    inputId="sms-urgent"
                                                />
                                                <label for="sms-urgent" class="cursor-pointer flex-1">
                                                    <span class="font-medium"> Urgent</span>
                                                    <span class="text-xs text-gray-500 block">Critical alerts</span>
                                                </label>
                                            </div>
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="smsPriorities.high"
                                                    inputId="sms-high"
                                                />
                                                <label for="sms-high" class="cursor-pointer flex-1">
                                                    <span class="font-medium"> High</span>
                                                    <span class="text-xs text-gray-500 block">Important updates</span>
                                                </label>
                                            </div>
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="smsPriorities.normal"
                                                    inputId="sms-normal"
                                                />
                                                <label for="sms-normal" class="cursor-pointer flex-1">
                                                    <span class="font-medium"> Normal</span>
                                                    <span class="text-xs text-gray-500 block">Regular notifications</span>
                                                </label>
                                            </div>
                                            <div class="flex items-center gap-2 p-2 border-1 border-neutral-150 rounded-lg bg-white">
                                                <p-checkbox
                                                    [binary]="true"
                                                    [(ngModel)]="smsPriorities.low"
                                                    inputId="sms-low"
                                                />
                                                <label for="sms-low" class="cursor-pointer flex-1">
                                                    <span class="font-medium"> Low</span>
                                                    <span class="text-xs text-gray-500 block">FYI updates</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                }
                            </div>
                        </div>
                    </div>

                    <!-- Notification Categories -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                        <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                            <h2 class="text-xl font-bold text-gray-900 flex items-center gap-3">
                                <i class="pi pi-tags text-lime-600"></i>
                                Notification Categories
                            </h2>
                            <p class="text-sm text-gray-500 mt-2">Enable or disable entire categories of notifications</p>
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
                            <h2 class="text-xl font-bold text-gray-900 flex items-center gap-3">
                                <i class="pi pi-cog text-lime-600"></i>
                                Display Options
                            </h2>
                            <p class="text-sm text-gray-500 mt-2">Customize how notifications are displayed</p>
                        </div>
                        <div class="p-6 space-y-6">
                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div>
                                    <h3 class="font-semibold text-gray-900">Desktop Notifications</h3>
                                    <p class="text-sm text-gray-500">Show browser desktop notifications</p>
                                </div>
                                <p-inputSwitch [(ngModel)]="preferences.desktopNotificationsEnabled" />
                            </div>

                            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                                <div>
                                    <h3 class="font-semibold text-gray-900">Sound Alerts</h3>
                                    <p class="text-sm text-gray-500">Play sound when receiving notifications</p>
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
})
export class NotificationPreferencesComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private messageService = inject(MessageService);
    private destroyRef = inject(DestroyRef);

    preferences: NotificationPreferences | null = null;
    saving = false;
    categoryEnabled: Record<string, boolean> = {};
    
    // Priority checkboxes for email
    emailPriorities = {
        urgent: false,
        high: false,
        normal: false,
        low: false
    };
    
    // Priority checkboxes for SMS
    smsPriorities = {
        urgent: false,
        high: false,
        normal: false,
        low: false
    };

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
                
                // Initialize email priority checkboxes
                if (prefs.channels.email.priorities) {
                    this.emailPriorities = {
                        urgent: prefs.channels.email.priorities.includes('urgent'),
                        high: prefs.channels.email.priorities.includes('high'),
                        normal: prefs.channels.email.priorities.includes('normal'),
                        low: prefs.channels.email.priorities.includes('low')
                    };
                }
                
                // Initialize SMS priority checkboxes
                if (prefs.channels.sms.priorities) {
                    this.smsPriorities = {
                        urgent: prefs.channels.sms.priorities.includes('urgent'),
                        high: prefs.channels.sms.priorities.includes('high'),
                        normal: prefs.channels.sms.priorities.includes('normal'),
                        low: prefs.channels.sms.priorities.includes('low')
                    };
                }
            });
    }

    savePreferences(): void {
        if (!this.preferences) return;

        this.saving = true;

        // Update enabled categories based on checkboxes
        this.preferences.enabledCategories = Object.entries(this.categoryEnabled)
            .filter(([, enabled]) => enabled)
            .map(([category]) => category as NotificationCategory);
        
        // Convert email priority checkboxes to array
        const emailPriorities = Object.entries(this.emailPriorities)
            .filter(([, enabled]) => enabled)
            .map(([priority]) => priority as 'urgent' | 'high' | 'normal' | 'low');
        
        // Convert SMS priority checkboxes to array
        const smsPriorities = Object.entries(this.smsPriorities)
            .filter(([, enabled]) => enabled)
            .map(([priority]) => priority as 'urgent' | 'high' | 'normal' | 'low');

        // Convert preferences to DTO for update
        const updateDto: UpdatePreferencesDto = {
            channels: {
                inApp: this.preferences.channels.inApp,
                email: {
                    enabled: this.preferences.channels.email.enabled,
                    priorities: emailPriorities
                },
                sms: {
                    enabled: this.preferences.channels.sms.enabled,
                    priorities: smsPriorities
                }
            },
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
                email: {
                    enabled: true,
                    priorities: ['urgent', 'high']
                },
                sms: {
                    enabled: false,
                    priorities: ['urgent']
                },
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
                    
                    // Reset email priority checkboxes
                    this.emailPriorities = {
                        urgent: updatedPrefs.channels.email.priorities.includes('urgent'),
                        high: updatedPrefs.channels.email.priorities.includes('high'),
                        normal: updatedPrefs.channels.email.priorities.includes('normal'),
                        low: updatedPrefs.channels.email.priorities.includes('low')
                    };
                    
                    // Reset SMS priority checkboxes
                    this.smsPriorities = {
                        urgent: updatedPrefs.channels.sms.priorities.includes('urgent'),
                        high: updatedPrefs.channels.sms.priorities.includes('high'),
                        normal: updatedPrefs.channels.sms.priorities.includes('normal'),
                        low: updatedPrefs.channels.sms.priorities.includes('low')
                    };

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
