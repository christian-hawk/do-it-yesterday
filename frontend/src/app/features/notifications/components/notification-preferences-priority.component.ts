import { Component, OnInit, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotificationsService } from '../services/notifications.service';
import {
    NotificationPreferences,
    NotificationPriority,
    EmailPreferences,
    SmsPreferences,
} from '@/app/shared/interfaces/notification.interface';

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
    imports: [CommonModule, FormsModule],
    template: `
        <div class="preferences-container">
            <div class="preference-section">
                <h3 class="section-title">
                    <span class="icon">📧</span>
                    Email Notification Preferences
                </h3>
                <p class="section-description">
                    Choose which priority levels should trigger email notifications. Emails will only be sent for the
                    priorities you select below.
                </p>

                <div class="preference-toggle">
                    <label class="toggle-label">
                        <input
                            type="checkbox"
                            [(ngModel)]="emailEnabled"
                            (change)="onEmailEnabledChange()"
                            class="toggle-input"
                        />
                        <span class="toggle-slider"></span>
                        <span class="toggle-text">Enable Email Notifications</span>
                    </label>
                </div>

                @if (emailEnabled) {
                <div class="priority-options">
                    @for (option of priorityOptions(); track option.value) {
                    <div class="priority-card" [class.selected]="isEmailPrioritySelected(option.value)">
                        <label class="priority-label">
                            <input
                                type="checkbox"
                                [checked]="isEmailPrioritySelected(option.value)"
                                (change)="toggleEmailPriority(option.value)"
                                class="priority-checkbox"
                            />
                            <div class="priority-content">
                                <div class="priority-header">
                                    <span class="priority-icon" [style.color]="option.color">{{ option.icon }}</span>
                                    <span class="priority-label-text">{{ option.label }}</span>
                                </div>
                                <p class="priority-description">{{ option.description }}</p>
                            </div>
                        </label>
                    </div>
                    }
                </div>
                }
            </div>

            <div class="preference-section">
                <h3 class="section-title">
                    <span class="icon">📱</span>
                    SMS Notification Preferences
                </h3>
                <p class="section-description">
                    Choose which priority levels should trigger SMS notifications. SMS is best reserved for critical
                    alerts.
                </p>

                <div class="preference-toggle">
                    <label class="toggle-label">
                        <input
                            type="checkbox"
                            [(ngModel)]="smsEnabled"
                            (change)="onSmsEnabledChange()"
                            class="toggle-input"
                        />
                        <span class="toggle-slider"></span>
                        <span class="toggle-text">Enable SMS Notifications</span>
                    </label>
                </div>

                @if (smsEnabled) {
                <div class="priority-options">
                    @for (option of priorityOptions(); track option.value) {
                    <div class="priority-card" [class.selected]="isSmsPrioritySelected(option.value)">
                        <label class="priority-label">
                            <input
                                type="checkbox"
                                [checked]="isSmsPrioritySelected(option.value)"
                                (change)="toggleSmsPriority(option.value)"
                                class="priority-checkbox"
                            />
                            <div class="priority-content">
                                <div class="priority-header">
                                    <span class="priority-icon" [style.color]="option.color">{{ option.icon }}</span>
                                    <span class="priority-label-text">{{ option.label }}</span>
                                </div>
                                <p class="priority-description">{{ option.description }}</p>
                            </div>
                        </label>
                    </div>
                    }
                </div>
                }
            </div>

            <div class="info-card">
                <div class="info-icon">ℹ️</div>
                <div class="info-content">
                    <h4>How Priority-Based Notifications Work</h4>
                    <ul>
                        <li>
                            <strong>Urgent:</strong> Critical security alerts, system failures, immediate action required
                        </li>
                        <li><strong>High:</strong> Important updates, approvals needed, deadline warnings</li>
                        <li><strong>Normal:</strong> Regular updates, task assignments, general notifications</li>
                        <li><strong>Low:</strong> General updates, minor changes, informational notices</li>
                    </ul>
                    <p class="info-note">
                        💡 In-app notifications will always be shown regardless of these settings. Email and SMS
                        preferences only control those specific channels.
                    </p>
                </div>
            </div>

            <div class="action-buttons">
                <button class="btn btn-secondary" (click)="resetToDefaults()" [disabled]="saving()">
                    Reset to Defaults
                </button>
                <button class="btn btn-primary" (click)="savePreferences()" [disabled]="saving() || !hasChanges()">
                    @if (saving()) {
                    <span class="spinner"></span>
                    Saving...
                    } @else { Save Preferences }
                </button>
            </div>

            @if (saveSuccess()) {
            <div class="alert alert-success">✓ Your notification preferences have been saved successfully!</div>
            } @if (saveError()) {
            <div class="alert alert-error">✗ Failed to save preferences. Please try again.</div>
            }
        </div>
    `,
    styles: [
        `
            .preferences-container {
                max-width: 800px;
                margin: 0 auto;
                padding: 2rem;
            }

            .preference-section {
                background: white;
                border-radius: 12px;
                padding: 2rem;
                margin-bottom: 2rem;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
            }

            .section-title {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                font-size: 1.5rem;
                font-weight: 600;
                margin-bottom: 0.5rem;
                color: #1a202c;
            }

            .icon {
                font-size: 1.75rem;
            }

            .section-description {
                color: #4a5568;
                margin-bottom: 1.5rem;
                line-height: 1.6;
            }

            .preference-toggle {
                margin-bottom: 1.5rem;
            }

            .toggle-label {
                display: flex;
                align-items: center;
                gap: 1rem;
                cursor: pointer;
                font-weight: 500;
            }

            .toggle-input {
                position: absolute;
                opacity: 0;
            }

            .toggle-slider {
                position: relative;
                width: 48px;
                height: 24px;
                background: #cbd5e0;
                border-radius: 12px;
                transition: background 0.3s;
            }

            .toggle-slider::before {
                content: '';
                position: absolute;
                width: 20px;
                height: 20px;
                left: 2px;
                top: 2px;
                background: white;
                border-radius: 50%;
                transition: transform 0.3s;
            }

            .toggle-input:checked + .toggle-slider {
                background: #4299e1;
            }

            .toggle-input:checked + .toggle-slider::before {
                transform: translateX(24px);
            }

            .priority-options {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
                gap: 1rem;
                margin-top: 1rem;
            }

            .priority-card {
                border: 2px solid #e2e8f0;
                border-radius: 8px;
                padding: 1rem;
                transition: all 0.2s;
                cursor: pointer;
            }

            .priority-card:hover {
                border-color: #cbd5e0;
                box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
            }

            .priority-card.selected {
                border-color: #4299e1;
                background: #ebf8ff;
            }

            .priority-label {
                display: flex;
                gap: 1rem;
                cursor: pointer;
            }

            .priority-checkbox {
                margin-top: 0.25rem;
                width: 18px;
                height: 18px;
                cursor: pointer;
            }

            .priority-content {
                flex: 1;
            }

            .priority-header {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                margin-bottom: 0.5rem;
            }

            .priority-icon {
                font-size: 1.25rem;
            }

            .priority-label-text {
                font-weight: 600;
                color: #2d3748;
            }

            .priority-description {
                font-size: 0.875rem;
                color: #718096;
                margin: 0;
                line-height: 1.4;
            }

            .info-card {
                display: flex;
                gap: 1rem;
                background: #f7fafc;
                border-left: 4px solid #4299e1;
                padding: 1.5rem;
                border-radius: 8px;
                margin-bottom: 2rem;
            }

            .info-icon {
                font-size: 2rem;
            }

            .info-content h4 {
                margin-top: 0;
                margin-bottom: 0.75rem;
                color: #2d3748;
            }

            .info-content ul {
                margin: 0 0 1rem 0;
                padding-left: 1.5rem;
                color: #4a5568;
            }

            .info-content li {
                margin-bottom: 0.5rem;
                line-height: 1.5;
            }

            .info-note {
                margin: 0;
                padding: 0.75rem;
                background: white;
                border-radius: 6px;
                font-size: 0.875rem;
                color: #4a5568;
            }

            .action-buttons {
                display: flex;
                justify-content: flex-end;
                gap: 1rem;
                margin-top: 2rem;
            }

            .btn {
                padding: 0.75rem 1.5rem;
                border-radius: 6px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
                border: none;
                font-size: 1rem;
                display: flex;
                align-items: center;
                gap: 0.5rem;
            }

            .btn:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .btn-primary {
                background: #4299e1;
                color: white;
            }

            .btn-primary:hover:not(:disabled) {
                background: #3182ce;
            }

            .btn-secondary {
                background: white;
                color: #4a5568;
                border: 1px solid #cbd5e0;
            }

            .btn-secondary:hover:not(:disabled) {
                background: #f7fafc;
            }

            .spinner {
                width: 16px;
                height: 16px;
                border: 2px solid rgba(255, 255, 255, 0.3);
                border-top-color: white;
                border-radius: 50%;
                animation: spin 0.6s linear infinite;
            }

            @keyframes spin {
                to {
                    transform: rotate(360deg);
                }
            }

            .alert {
                padding: 1rem;
                border-radius: 8px;
                margin-top: 1rem;
                font-weight: 500;
            }

            .alert-success {
                background: #c6f6d5;
                color: #22543d;
            }

            .alert-error {
                background: #fed7d7;
                color: #742a2a;
            }
        `,
    ],
})
export class NotificationPreferencesPriorityComponent implements OnInit {
    preferences = signal<NotificationPreferences | null>(null);
    emailEnabled = false;
    emailPriorities: NotificationPriority[] = [];
    smsEnabled = false;
    smsPriorities: NotificationPriority[] = [];
    saving = signal(false);
    saveSuccess = signal(false);
    saveError = signal(false);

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
        this.saveSuccess.set(false);
        this.saveError.set(false);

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
            this.saveSuccess.set(true);

            // Hide success message after 3 seconds
            setTimeout(() => this.saveSuccess.set(false), 3000);
        } catch (error) {
            console.error('Failed to save preferences:', error);
            this.saveError.set(true);

            // Hide error message after 5 seconds
            setTimeout(() => this.saveError.set(false), 5000);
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

