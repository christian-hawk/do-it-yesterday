import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { Notification, NotificationType } from '@/app/shared/interfaces/notification.interface';
import { NotificationHelpers } from '@/app/shared/utils';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { HeaderComponent } from '@/app/shared/components';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { BadgeModule } from 'primeng/badge';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { MessageModule } from 'primeng/message';

@Component({
    selector: 'qc-notification-detail-page',
    standalone: true,
    imports: [
        CommonModule,
        RouterLink,
        HeaderComponent,
        ButtonModule,
        RippleModule,
        BadgeModule,
        ProgressSpinnerModule,
        MessageModule,
    ],
    template: `
        <qc-header [title]="notification() ? 'Notification Details' : 'Loading...'">
            <div class="flex gap-3">
                <p-button
                    label="Back to Notifications"
                    icon="pi pi-arrow-left"
                    severity="secondary"
                    [outlined]="true"
                    routerLink="/notifications"
                />
            </div>
        </qc-header>

        <div class="p-10">
            @if (isLoading()) {
                <div class="flex justify-center items-center py-20">
                    <p-progressSpinner styleClass="w-16 h-16" />
                </div>
            } @else if (error()) {
                <p-message severity="error" [text]="error()!" styleClass="w-full" />
            } @else if (notification()) {
                <div class="max-w-5xl mx-auto">
                    <!-- Header Card -->
                    <div class="bg-white border border-gray-200 rounded-xl p-8 mb-6 shadow-lg">
                        <div class="flex gap-6 items-start">
                            <!-- Icon -->
                            <div 
                                class="w-16 h-16 rounded-xl flex items-center justify-center text-4xl flex-shrink-0 transition-transform duration-300"
                                [ngClass]="{
                                    'bg-gradient-to-br from-red-100 to-red-200 text-red-600 shadow-red-200/50 shadow-lg': notification()!.priority === 'urgent',
                                    'bg-gradient-to-br from-orange-100 to-orange-200 text-orange-600 shadow-orange-200/50 shadow-lg': notification()!.priority === 'high',
                                    'bg-gradient-to-br from-lime-100 to-lime-200 text-lime-600 shadow-lime-200/50 shadow-lg': notification()!.priority === 'normal',
                                    'bg-gradient-to-br from-indigo-100 to-indigo-200 text-indigo-600 shadow-indigo-200/50 shadow-lg': notification()!.priority === 'low'
                                }"
                            >
                                <i [ngClass]="['pi', getNotificationIcon(notification()!.type).split(' ')[1]]"></i>
                            </div>
                            
                            <!-- Info -->
                            <div class="flex-1 min-w-0">
                                <h1 class="text-3xl font-bold text-slate-900 mb-4 leading-tight">{{ notification()!.title }}</h1>
                                <div class="flex items-center gap-3 flex-wrap text-sm">
                                    <span 
                                        class="px-4 py-2 rounded-lg font-bold uppercase tracking-wide text-xs"
                                        [ngClass]="{
                                            'bg-red-100 text-red-600': notification()!.priority === 'urgent',
                                            'bg-orange-100 text-orange-600': notification()!.priority === 'high',
                                            'bg-lime-100 text-lime-600': notification()!.priority === 'normal',
                                            'bg-indigo-100 text-indigo-600': notification()!.priority === 'low'
                                        }"
                                    >
                                        {{ getPriorityLabel(notification()!.priority) }}
                                    </span>
                                    <span class="text-gray-300">•</span>
                                    <span class="text-gray-600 flex items-center gap-2">
                                        <i class="pi pi-clock"></i>
                                        {{ getFullTimestamp(notification()!.createdAt) }}
                                    </span>
                                    @if (!notification()!.isRead) {
                                        <span class="text-gray-300">•</span>
                                        <span class="px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg font-semibold text-xs">Unread</span>
                                    }
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Message Section -->
                    <div class="bg-white border border-gray-200 rounded-xl p-8 mb-6 shadow-lg">
                        <h2 class="text-xs font-bold text-gray-600 uppercase tracking-wider mb-4 flex items-center gap-2">
                            <span class="w-1 h-4 bg-gradient-to-b from-lime-500 to-lime-700 rounded-full"></span>
                            Message
                        </h2>
                        <p class="text-base leading-relaxed text-gray-700 m-0">{{ notification()!.message }}</p>
                    </div>

                    <!-- Details Section -->
                    <div class="bg-white border border-gray-200 rounded-xl p-8 mb-6 shadow-lg">
                        <h2 class="text-xs font-bold text-gray-600 uppercase tracking-wider mb-6 flex items-center gap-2">
                            <span class="w-1 h-4 bg-gradient-to-b from-lime-500 to-lime-700 rounded-full"></span>
                            Details
                        </h2>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div class="flex flex-col gap-2 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                <span class="text-xs text-gray-500 uppercase tracking-wider font-bold">Priority</span>
                                <span class="text-base text-slate-900 font-semibold">{{ notification()!.priority.toUpperCase() }}</span>
                            </div>
                            <div class="flex flex-col gap-2 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                <span class="text-xs text-gray-500 uppercase tracking-wider font-bold">Type</span>
                                <span class="text-base text-slate-900 font-semibold">{{ getTypeLabel(notification()!.type) }}</span>
                            </div>
                            <div class="flex flex-col gap-2 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                <span class="text-xs text-gray-500 uppercase tracking-wider font-bold">Status</span>
                                <span class="text-base text-slate-900 font-semibold">{{ notification()!.isRead ? 'Read' : 'Unread' }}</span>
                            </div>
                            <div class="flex flex-col gap-2 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                <span class="text-xs text-gray-500 uppercase tracking-wider font-bold">Received</span>
                                <span class="text-base text-slate-900 font-semibold">{{ getTimeAgo(notification()!.createdAt) }}</span>
                            </div>
                            @if (notification()!.readAt) {
                                <div class="flex flex-col gap-2 p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors duration-200">
                                    <span class="text-xs text-gray-500 uppercase tracking-wider font-bold">Read At</span>
                                    <span class="text-base text-slate-900 font-semibold">{{ getFullTimestamp(notification()!.readAt) }}</span>
                                </div>
                            }
                            @if (notification()!.actionUrl) {
                                <div class="col-span-full flex flex-col gap-3">
                                    <span class="text-xs text-gray-500 uppercase tracking-wider font-bold">Action URL</span>
                                    <a 
                                        [routerLink]="notification()!.actionUrl" 
                                        class="flex items-center gap-3 font-mono text-sm text-green-700 bg-gradient-to-br from-green-50 to-green-100 px-5 py-4 rounded-lg border border-green-200 no-underline cursor-pointer hover:from-green-100 hover:to-green-200 hover:border-green-300 hover:translate-x-1 hover:shadow-lg hover:shadow-green-700/20 transition-all duration-200 font-semibold"
                                        title="Navigate to {{ notification()!.actionUrl }}"
                                    >
                                        <i class="pi pi-external-link text-green-700 flex-shrink-0 text-lg"></i>
                                        <span class="flex-1 overflow-hidden text-ellipsis whitespace-nowrap">{{ notification()!.actionUrl }}</span>
                                        <i class="pi pi-arrow-right opacity-70"></i>
                                    </a>
                                </div>
                            }
                        </div>
                    </div>

                    <!-- Actions -->
                    <div class="bg-white border border-gray-200 rounded-xl p-6 shadow-lg">
                        <div class="flex gap-4 flex-wrap">
                            @if (!notification()!.isRead) {
                                <p-button
                                    label="Mark as Read"
                                    icon="pi pi-check"
                                    severity="success"
                                    (onClick)="markAsRead()"
                                />
                            }
                            <p-button 
                                label="Delete Notification"
                                icon="pi pi-trash"
                                severity="danger"
                                [outlined]="true"
                                (onClick)="deleteNotification()"
                            />
                            <p-button 
                                label="Back to Notifications"
                                icon="pi pi-arrow-left"
                                severity="secondary"
                                [outlined]="true"
                                routerLink="/notifications"
                            />
                        </div>
                    </div>
                </div>
            }
        </div>
    `,
})
export class NotificationDetailPageComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    notification = signal<Notification | null>(null);
    isLoading = signal(true);
    error = signal<string | null>(null);

    ngOnInit(): void {
        const notificationId = this.route.snapshot.paramMap.get('id');
        if (notificationId) {
            this.loadNotification(notificationId);
        } else {
            this.error.set('Invalid notification ID');
            this.isLoading.set(false);
        }
    }

    private loadNotification(id: string): void {
        this.isLoading.set(true);
        this.error.set(null);

        this.notificationsService.getNotification(id).subscribe({
            next: (notification) => {
                this.notification.set(notification);
                this.isLoading.set(false);
                
                // Auto-mark as read
                if (!notification.isRead) {
                    this.notificationsService.markAsRead(id).subscribe();
                }
            },
            error: (err) => {
                this.error.set('Failed to load notification. It may have been deleted or you don\'t have access.');
                this.isLoading.set(false);
                console.error('Error loading notification:', err);
            },
        });
    }

    markAsRead(): void {
        const notif = this.notification();
        if (notif && !notif.isRead) {
            this.notificationsService.markAsRead(notif.id).subscribe(() => {
                this.notification.set({ ...notif, isRead: true, readAt: new Date() });
            });
        }
    }

    deleteNotification(): void {
        const notif = this.notification();
        if (notif) {
            this.notificationsService.deleteNotification(notif.id).subscribe(() => {
                this.router.navigate(['/notifications']);
            });
        }
    }

    getNotificationIcon(type: NotificationType): string {
        return NotificationHelpers.getNotificationIcon(type);
    }

    getPriorityLabel(priority: string): string {
        return NotificationHelpers.getPriorityLabel(priority);
    }

    getTypeLabel(type: NotificationType): string {
        return NotificationHelpers.getTypeLabel(type);
    }

    getTimeAgo(date: Date): string {
        return NotificationHelpers.getTimeAgo(date);
    }

    getFullTimestamp(date: Date | null): string {
        return NotificationHelpers.getFullTimestamp(date);
    }
}

