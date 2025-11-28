import { Component, inject, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Notification, NotificationType } from '@/app/shared/interfaces/notification.interface';
import { NotificationHelpers } from '@/app/shared/utils';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { BadgeModule } from 'primeng/badge';

@Component({
    selector: 'qc-notification-detail',
    standalone: true,
    imports: [CommonModule, RouterLink, ButtonModule, RippleModule, BadgeModule],
    template: `
        <!-- Overlay -->
        <div 
            class="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[9999] flex items-center justify-end transition-opacity duration-300"
            [class.opacity-0]="!isVisible"
            [class.pointer-events-none]="!isVisible"
            [class.opacity-100]="isVisible"
            (click)="closeDetail()"
            [attr.aria-label]="'Notification detail overlay'"
            role="dialog"
            [attr.aria-modal]="isVisible"
        >
            <!-- Panel -->
            <div 
                class="w-[540px] max-w-[90vw] h-screen bg-white shadow-2xl flex flex-col overflow-hidden transition-transform duration-400 ease-out"
                [class.translate-x-full]="!isVisible"
                [class.translate-x-0]="isVisible"
                (click)="$event.stopPropagation()"
            >
                @if (notification) {
                    <!-- Header -->
                    <div class="bg-white border-b border-gray-100">
                        <!-- Close Button -->
                        <div class="px-7 pt-5 pb-0 flex justify-end">
                            <button
                                class="w-10 h-10 rounded-lg border-1 border-neutral-150 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-900 transition-all duration-200 flex items-center justify-center"
                                (click)="closeDetail()"
                                aria-label="Close notification detail"
                            >
                                <i class="pi pi-times text-lg"></i>
                            </button>
                        </div>
                        
                        <!-- Header Content -->
                        <div class="px-7 pt-4 pb-7 flex gap-5 items-start">
                            <!-- Icon -->
                            <div 
                                class="w-14 h-14 rounded-xl flex items-center justify-center text-3xl flex-shrink-0 transition-transform duration-300"
                                [ngClass]="{
                                    'bg-gradient-to-br from-red-100 to-red-200 text-red-600 shadow-red-200/50 shadow-lg': notification.priority === 'urgent',
                                    'bg-gradient-to-br from-orange-100 to-orange-200 text-orange-600 shadow-orange-200/50 shadow-lg': notification.priority === 'high',
                                    'bg-gradient-to-br from-lime-100 to-lime-200 text-lime-600 shadow-lime-200/50 shadow-lg': notification.priority === 'normal',
                                    'bg-gradient-to-br from-indigo-100 to-indigo-200 text-indigo-600 shadow-indigo-200/50 shadow-lg': notification.priority === 'low'
                                }"
                            >
                                <i [ngClass]="['pi', getNotificationIcon(notification.type).split(' ')[1]]"></i>
                            </div>
                            
                            <!-- Info -->
                            <div class="flex-1 min-w-0">
                                <h2 class="text-2xl font-bold text-slate-900 mb-3 leading-tight">{{ notification.title }}</h2>
                                <div class="flex items-center gap-2.5 flex-wrap text-xs">
                                    <span 
                                        class="px-3 py-1.5 rounded-md font-bold uppercase tracking-wide text-[11px]"
                                        [ngClass]="{
                                            'bg-red-100 text-red-600': notification.priority === 'urgent',
                                            'bg-orange-100 text-orange-600': notification.priority === 'high',
                                            'bg-lime-100 text-lime-600': notification.priority === 'normal',
                                            'bg-indigo-100 text-indigo-600': notification.priority === 'low'
                                        }"
                                    >
                                        {{ getPriorityLabel(notification.priority) }}
                                    </span>
                                    <span class="text-gray-300">•</span>
                                    <span class="text-gray-500 flex items-center gap-1.5">
                                        <i class="pi pi-clock text-[10px]"></i>
                                        {{ getFullTimestamp(notification.createdAt) }}
                                    </span>
                                    @if (!notification.isRead) {
                                        <span class="text-gray-300">•</span>
                                        <span class="px-2.5 py-1 bg-blue-50 text-blue-600 rounded-md font-semibold text-[11px]">Unread</span>
                                    }
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Content -->
                    <div class="flex-1 overflow-y-auto px-7 py-6 bg-gradient-to-br from-gray-50 to-gray-100">
                        <!-- Message Section -->
                        <div class="bg-white border border-gray-200 rounded-xl p-6 mb-5 shadow-sm hover:shadow-md transition-shadow duration-200">
                            <h3 class="text-xs font-bold text-gray-600 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <span class="w-0.5 h-3.5 bg-gradient-to-b from-lime-500 to-lime-700 rounded-full"></span>
                                Message
                            </h3>
                            <p class="text-[15px] leading-relaxed text-gray-600 m-0">{{ notification.message }}</p>
                        </div>

                        <!-- Details Section -->
                        <div class="bg-white border border-gray-200 rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow duration-200">
                            <h3 class="text-xs font-bold text-gray-600 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <span class="w-0.5 h-3.5 bg-gradient-to-b from-lime-500 to-lime-700 rounded-full"></span>
                                Details
                            </h3>
                            <div class="grid grid-cols-2 gap-4">
                                <div class="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                    <span class="text-[11px] text-gray-500 uppercase tracking-wider font-bold">Priority</span>
                                    <span class="text-[15px] text-slate-900 font-medium">{{ notification.priority.toUpperCase() }}</span>
                                </div>
                                <div class="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                    <span class="text-[11px] text-gray-500 uppercase tracking-wider font-bold">Type</span>
                                    <span class="text-[15px] text-slate-900 font-medium">{{ getTypeLabel(notification.type) }}</span>
                                </div>
                                <div class="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                    <span class="text-[11px] text-gray-500 uppercase tracking-wider font-bold">Status</span>
                                    <span class="text-[15px] text-slate-900 font-medium">{{ notification.isRead ? 'Read' : 'Unread' }}</span>
                                </div>
                                <div class="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                    <span class="text-[11px] text-gray-500 uppercase tracking-wider font-bold">Received</span>
                                    <span class="text-[15px] text-slate-900 font-medium">{{ getTimeAgo(notification.createdAt) }}</span>
                                </div>
                                @if (notification.readAt) {
                                    <div class="flex flex-col gap-2 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                        <span class="text-[11px] text-gray-500 uppercase tracking-wider font-bold">Read At</span>
                                        <span class="text-[15px] text-slate-900 font-medium">{{ getFullTimestamp(notification.readAt) }}</span>
                                    </div>
                                }
                                @if (notification.actionUrl) {
                                    <div class="col-span-2 flex flex-col gap-2">
                                        <span class="text-[11px] text-gray-500 uppercase tracking-wider font-bold">Action URL</span>
                                        <a 
                                            [routerLink]="notification.actionUrl" 
                                            class="flex items-center gap-2 font-mono text-xs text-green-700 bg-gradient-to-br from-green-50 to-green-100 px-4 py-3 rounded-lg border border-green-200 no-underline cursor-pointer hover:from-green-100 hover:to-green-200 hover:border-green-300 hover:translate-x-1 hover:shadow-lg hover:shadow-green-700/20 transition-all duration-200 font-semibold"
                                            (click)="navigateToAction()"
                                            title="Navigate to {{ notification.actionUrl }}"
                                        >
                                            <i class="pi pi-external-link text-green-700 flex-shrink-0"></i>
                                                        <span class="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{{ notification.actionUrl }}</span>
                                            <i class="pi pi-arrow-right opacity-70"></i>
                                        </a>
                                    </div>
                                }
                            </div>
                        </div>
                    </div>

                    <!-- Footer Actions -->
                    <div class="px-7 py-6 bg-white border-t border-gray-200 shadow-[0_-2px_8px_rgba(0,0,0,0.02)]">
                        <div class="flex gap-3 flex-wrap">
                            <button 
                                class="flex-1 min-w-[140px] flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg border border-red-200 bg-white text-red-600 text-[15px] font-semibold cursor-pointer hover:bg-red-50 hover:border-red-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-red-600/15 transition-all duration-200"
                                (click)="deleteNotification()"
                            >
                                <i class="pi pi-trash text-sm"></i>
                                <span>Delete</span>
                            </button>
                        </div>
                    </div>
                }
            </div>
        </div>
    `,
})
export class NotificationDetailComponent {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);

    @Input() notification: Notification | null = null;
    @Input() isVisible = false;
    @Output() close = new EventEmitter<void>();
    @Output() notificationUpdated = new EventEmitter<void>();

    closeDetail(): void {
        this.close.emit();
    }

    markAsRead(): void {
        if (this.notification && !this.notification.isRead) {
            this.notificationsService.markAsRead(this.notification.id).subscribe(() => {
                this.notificationUpdated.emit();
            });
        }
    }

    deleteNotification(): void {
        if (this.notification) {
            this.notificationsService.deleteNotification(this.notification.id).subscribe(() => {
                this.notificationUpdated.emit();
                this.closeDetail();
            });
        }
    }

    navigateToAction(): void {
        if (this.notification?.actionUrl) {
            this.router.navigate([this.notification.actionUrl]);
            this.closeDetail();
        }
    }

    getNotificationIcon(type: NotificationType): string {
        return NotificationHelpers.getNotificationIcon(type);
    }

    getIconClasses(notification: Notification): string {
        const iconClass = this.getNotificationIcon(notification.type);
        const colorClass = {
            urgent: 'text-red-600',
            high: 'text-orange-600',
            normal: 'text-lime-600',
            low: 'text-gray-600',
        }[notification.priority] || 'text-gray-600';
        
        return `${iconClass} text-2xl ${colorClass}`;
    }

    getPriorityLabel(priority: string): string {
        return NotificationHelpers.getPriorityLabel(priority);
    }

    getPrioritySeverity(priority: string): 'success' | 'info' | 'warn' | 'danger' {
        // Map to PrimeNG's badge severity values
        const severity = NotificationHelpers.getPrioritySeverity(priority);
        const severityMap: Record<string, 'success' | 'info' | 'warn' | 'danger'> = {
            danger: 'danger',
            warning: 'warn',
            info: 'info',
            success: 'success',
            secondary: 'info',
        };
        return severityMap[severity] || 'info';
    }

    getTypeLabel(type: NotificationType): string {
        return NotificationHelpers.getTypeLabel(type);
    }

    getTimeAgo(date: Date): string {
        return NotificationHelpers.getTimeAgo(date);
    }

    getFullTimestamp(date: Date): string {
        return new Date(date).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }
}
