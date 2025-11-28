import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotificationsService } from '../services/notifications.service';
import {
    NotificationPreferences,
    NotificationPriority,
    EmailPreferences,
    SmsPreferences,
} from '@/app/shared/interfaces/notification.interface';
import { ButtonModule } from 'primeng/button';
import { InputSwitchModule } from 'primeng/inputswitch';
import { CheckboxModule } from 'primeng/checkbox';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

interface PriorityOption {
    value: NotificationPriority;
    label: string;
    description: string;
    icon: string;
    color: string;
}

@Component({
    selector: 'app-notification-preferences-priority',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, InputSwitchModule, CheckboxModule, ToastModule],
    providers: [MessageService],
    template: `
        <div class="max-w-5xl mx-auto p-6 space-y-6">
            <!-- Email Notification Section -->
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                    <h2 class="text-xl font-bold text-gray-900 flex items-center gap-3">
                        <i class="pi pi-envelope text-blue-600 text-2xl"></i>
                        Email Notification Preferences
                    </h2>
                    <p class="text-sm text-gray-500 mt-2">
                        Choose which priority levels should trigger email notifications. Emails will only be sent for the
                        priorities you select below.
                    </p>
                </div>
                <div class="p-6 space-y-6">
                    <!-- Email Toggle -->
                    <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                                <i class="pi pi-envelope text-blue-600 text-xl"></i>
                            </div>
                            <div>
                                <h3 class="font-semibold text-gray-900">Enable Email Notifications</h3>
                                <p class="text-sm text-gray-500">Receive notifications via email</p>
                            </div>
                        </div>
                        <p-inputSwitch [(ngModel)]="emailEnabled" (onChange)="onEmailEnabledChange()" />
                    </div>

                    <!-- Email Priority Options -->
                    @if (emailEnabled) {
                    <div class="ml-16 space-y-2">
                        <p class="text-sm font-medium text-gray-700">Send email for:</p>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            @for (option of priorityOptions(); track option.value) {
                            <div 
                                class="flex items-start gap-3 p-4 border-1 rounded-lg transition-all duration-200 cursor-pointer"
                                [class.border-neutral-150]="!isEmailPrioritySelected(option.value)"
                                [class.bg-white]="!isEmailPrioritySelected(option.value)"
                                [class.hover:bg-gray-50]="!isEmailPrioritySelected(option.value)"
                                [class.border-blue-300]="isEmailPrioritySelected(option.value)"
                                [class.bg-blue-50]="isEmailPrioritySelected(option.value)"
                            >
                                <p-checkbox
                                    [binary]="true"
                                    [ngModel]="isEmailPrioritySelected(option.value)"
                                    (onChange)="toggleEmailPriority(option.value)"
                                    [inputId]="'email-' + option.value"
                                />
                                <label [for]="'email-' + option.value" class="flex-1 cursor-pointer">
                                    <div class="font-semibold flex items-center gap-2 mb-1">
                                        <span [style.color]="option.color">{{ option.icon }}</span>
                                        <span>{{ option.label }}</span>
                                    </div>
                                    <p class="text-sm text-gray-600 m-0">{{ option.description }}</p>
                                </label>
                            </div>
                            }
                        </div>
                    </div>
                    }
                </div>
            </div>

            <!-- SMS Notification Section -->
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6 border-b-1 border-neutral-150 bg-gray-50">
                    <h2 class="text-xl font-bold text-gray-900 flex items-center gap-3">
                        <i class="pi pi-mobile text-purple-600 text-2xl"></i>
                        SMS Notification Preferences
                    </h2>
                    <p class="text-sm text-gray-500 mt-2">
                        Choose which priority levels should trigger SMS notifications. SMS is best reserved for critical alerts.
                    </p>
                </div>
                <div class="p-6 space-y-6">
                    <!-- SMS Toggle -->
                    <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                        <div class="flex items-center gap-4">
                            <div class="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                                <i class="pi pi-mobile text-purple-600 text-xl"></i>
                            </div>
                            <div>
                                <h3 class="font-semibold text-gray-900">Enable SMS Notifications</h3>
                                <p class="text-sm text-gray-500">Receive notifications via SMS</p>
                            </div>
                        </div>
                        <p-inputSwitch [(ngModel)]="smsEnabled" (onChange)="onSmsEnabledChange()" />
                    </div>

                    <!-- SMS Priority Options -->
                    @if (smsEnabled) {
                    <div class="ml-16 space-y-2">
                        <p class="text-sm font-medium text-gray-700">Send SMS for:</p>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                            @for (option of priorityOptions(); track option.value) {
                            <div 
                                class="flex items-start gap-3 p-4 border-1 rounded-lg transition-all duration-200 cursor-pointer"
                                [class.border-neutral-150]="!isSmsPrioritySelected(option.value)"
                                [class.bg-white]="!isSmsPrioritySelected(option.value)"
                                [class.hover:bg-gray-50]="!isSmsPrioritySelected(option.value)"
                                [class.border-purple-300]="isSmsPrioritySelected(option.value)"
                                [class.bg-purple-50]="isSmsPrioritySelected(option.value)"
                            >
                                <p-checkbox
                                    [binary]="true"
                                    [ngModel]="isSmsPrioritySelected(option.value)"
                                    (onChange)="toggleSmsPriority(option.value)"
                                    [inputId]="'sms-' + option.value"
                                />
                                <label [for]="'sms-' + option.value" class="flex-1 cursor-pointer">
                                    <div class="font-semibold flex items-center gap-2 mb-1">
                                        <span [style.color]="option.color">{{ option.icon }}</span>
                                        <span>{{ option.label }}</span>
                                    </div>
                                    <p class="text-sm text-gray-600 m-0">{{ option.description }}</p>
                                </label>
                            </div>
                            }
                        </div>
                    </div>
                    }
                </div>
            </div>

            <!-- Info Card -->
            <div class="border-1 border-lime-200 bg-lime-50 rounded-lg p-6">
                <div class="flex gap-4">
                    <div class="text-3xl flex-shrink-0">ℹ️</div>
                    <div class="flex-1">
                        <h4 class="text-lg font-bold text-gray-900 mb-3">How Priority-Based Notifications Work</h4>
                        <ul class="space-y-2 text-sm text-gray-700 mb-4">
                            <li class="flex gap-2">
                                <span class="font-bold flex-shrink-0">🚨 Urgent:</span>
                                <span>Critical security alerts, system failures, immediate action required</span>
                            </li>
                            <li class="flex gap-2">
                                <span class="font-bold flex-shrink-0">⚠️ High:</span>
                                <span>Important updates, approvals needed, deadline warnings</span>
                            </li>
                            <li class="flex gap-2">
                                <span class="font-bold flex-shrink-0">📋 Normal:</span>
                                <span>Regular updates, task assignments, general notifications</span>
                            </li>
                            <li class="flex gap-2">
                                <span class="font-bold flex-shrink-0">ℹ️ Low:</span>
                                <span>General updates, minor changes, informational notices</span>
                            </li>
                        </ul>
                        <div class="bg-white border-1 border-lime-300 rounded-lg p-4">
                            <p class="text-sm text-gray-700 m-0">
                                💡 <strong>Note:</strong> In-app notifications will always be shown regardless of these settings. 
                                Email and SMS preferences only control those specific channels.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Action Buttons -->
            <div class="flex justify-end gap-3">
                <p-button
                    label="Reset to Defaults"
                    icon="pi pi-refresh"
                    severity="secondary"
                    [outlined]="true"
                    (onClick)="resetToDefaults()"
                    [disabled]="saving()"
                />
                <p-button
                    label="Save Preferences"
                    icon="pi pi-save"
                    (onClick)="savePreferences()"
                    [disabled]="saving() || !hasChanges()"
                    [loading]="saving()"
                />
            </div>
        </div>

        <p-toast />
    `,
})
export class NotificationPreferencesPriorityComponent implements OnInit {
    private messageService = inject(MessageService);

    preferences = signal<NotificationPreferences | null>(null);
    emailEnabled = false;
    emailPriorities: NotificationPriority[] = [];
    smsEnabled = false;
    smsPriorities: NotificationPriority[] = [];
    saving = signal(false);

    originalPreferences: string = '';

    priorityOptions = signal<PriorityOption[]>([
        {
            value: 'urgent',
            label: 'Urgent',
            description: 'Critical alerts requiring immediate attention',
            icon: '🚨',
            color: '#e53e3e',
        },
        {
            value: 'high',
            label: 'High',
            description: 'Important updates and time-sensitive items',
            icon: '⚠️',
            color: '#ed8936',
        },
        {
            value: 'normal',
            label: 'Normal',
            description: 'Regular notifications and updates',
            icon: '📋',
            color: '#4299e1',
        },
        {
            value: 'low',
            label: 'Low',
            description: 'Informational notices and minor updates',
            icon: 'ℹ️',
            color: '#718096',
        },
    ]);

    hasChanges = computed(() => {
        const current = JSON.stringify({
            email: { enabled: this.emailEnabled, priorities: this.emailPriorities },
            sms: { enabled: this.smsEnabled, priorities: this.smsPriorities },
        });
        return current !== this.originalPreferences;
    });

    constructor(private notificationsService: NotificationsService) {}

    async ngOnInit() {
        await this.loadPreferences();
    }

    async loadPreferences() {
        try {
            const prefs = await this.notificationsService.getPreferences();
            this.preferences.set(prefs);

            // Initialize email preferences
            this.emailEnabled = prefs.channels.email.enabled;
            this.emailPriorities = [...prefs.channels.email.priorities];

            // Initialize SMS preferences
            this.smsEnabled = prefs.channels.sms.enabled;
            this.smsPriorities = [...prefs.channels.sms.priorities];

            // Store original state
            this.updateOriginalState();
        } catch (error) {
            console.error('Failed to load preferences:', error);
        }
    }

    updateOriginalState() {
        this.originalPreferences = JSON.stringify({
            email: { enabled: this.emailEnabled, priorities: this.emailPriorities },
            sms: { enabled: this.smsEnabled, priorities: this.smsPriorities },
        });
    }

    onEmailEnabledChange() {
        if (!this.emailEnabled) {
            // Clear all priorities when disabled
            this.emailPriorities = [];
        } else if (this.emailPriorities.length === 0) {
            // Set default priorities when enabled
            this.emailPriorities = ['urgent', 'high'];
        }
    }

    onSmsEnabledChange() {
        if (!this.smsEnabled) {
            // Clear all priorities when disabled
            this.smsPriorities = [];
        } else if (this.smsPriorities.length === 0) {
            // Set default priority when enabled
            this.smsPriorities = ['urgent'];
        }
    }

    isEmailPrioritySelected(priority: NotificationPriority): boolean {
        return this.emailPriorities.includes(priority);
    }

    toggleEmailPriority(priority: NotificationPriority) {
        const index = this.emailPriorities.indexOf(priority);
        if (index > -1) {
            this.emailPriorities.splice(index, 1);
        } else {
            this.emailPriorities.push(priority);
        }
    }

    isSmsPrioritySelected(priority: NotificationPriority): boolean {
        return this.smsPriorities.includes(priority);
    }

    toggleSmsPriority(priority: NotificationPriority) {
        const index = this.smsPriorities.indexOf(priority);
        if (index > -1) {
            this.smsPriorities.splice(index, 1);
        } else {
            this.smsPriorities.push(priority);
        }
    }

    async savePreferences() {
        this.saving.set(true);

        try {
            await this.notificationsService.updatePreferences({
                channels: {
                    email: {
                        enabled: this.emailEnabled,
                        priorities: this.emailPriorities,
                    },
                    sms: {
                        enabled: this.smsEnabled,
                        priorities: this.smsPriorities,
                    },
                },
            });

            this.updateOriginalState();
            this.messageService.add({
                severity: 'success',
                summary: 'Preferences Saved',
                detail: 'Your notification preferences have been saved successfully',
            });
        } catch (error) {
            console.error('Failed to save preferences:', error);
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to save preferences. Please try again.',
            });
        } finally {
            this.saving.set(false);
        }
    }

    resetToDefaults() {
        this.emailEnabled = true;
        this.emailPriorities = ['urgent', 'high'];
        this.smsEnabled = false;
        this.smsPriorities = ['urgent'];
    }
}

