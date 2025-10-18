import { Component, inject, OnInit, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NotificationsService } from '@/app/core/services/notifications.service';
import { Notification } from '@/app/shared/interfaces/notification.interface';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';

@Component({
    selector: 'qc-notification-bell',
    standalone: true,
    imports: [CommonModule, RouterLink, OverlayPanelModule, ButtonModule, RippleModule],
    template: `
        <div class="notification-bell-wrapper">
            <button
                type="button"
                class="notification-bell-button"
                [class.has-notifications]="unreadCount() > 0"
                [class.has-urgent]="hasUrgentNotifications()"
                (click)="op.toggle($event)"
                [attr.aria-label]="'Notifications - ' + (unreadCount() > 0 ? unreadCount() + ' unread' : 'No unread messages')"
                role="button"
                tabindex="0"
            >
                <div class="bell-icon-container">
                    <i class="pi pi-bell"></i>
                    @if (unreadCount() > 0) {
                        <span class="notification-badge" [class.has-many]="unreadCount() > 9">
                            {{ unreadCount() > 99 ? '99+' : unreadCount() }}
                        </span>
                        <span class="notification-pulse"></span>
                    }
                </div>
            </button>

            <p-overlayPanel 
                #op 
                [style]="{ width: '440px', maxHeight: '640px' }" 
                [dismissable]="true" 
                styleClass="notification-panel"
                [showTransitionOptions]="'0.15s cubic-bezier(0, 0, 0.2, 1)'"
                [hideTransitionOptions]="'0.1s cubic-bezier(0.4, 0, 1, 1)'"
            >
                <ng-template pTemplate="content">
                    <div class="notification-header">
                        <div class="header-left">
                            <h3 class="notification-title">Notifications</h3>
                            @if (unreadCount() > 0) {
                                <span class="unread-count-badge">{{ unreadCount() }} new</span>
                            }
                        </div>
                        <div class="notification-actions">
                            <a
                                routerLink="/notifications"
                                class="action-button"
                                (click)="op.hide()"
                                title="View all notifications"
                                aria-label="View all notifications in full page"
                            >
                                <i class="pi pi-window-maximize"></i>
                            </a>
                        </div>
                    </div>

                    @if (recentNotifications.length === 0) {
                        <div class="empty-state">
                            <div class="empty-illustration">
                                <div class="empty-icon-bg">
                                    <i class="pi pi-bell"></i>
                                </div>
                                <div class="empty-sparkles">
                                    <span class="sparkle sparkle-1">✨</span>
                                    <span class="sparkle sparkle-2">✨</span>
                                    <span class="sparkle sparkle-3">✨</span>
                                </div>
                            </div>
                            <p class="empty-text">All caught up!</p>
                            <p class="empty-subtext">No new notifications. You're doing great! 🎉</p>
                        </div>
                    } @else {
                        <div class="notifications-list">
                            @for (notification of recentNotifications; track notification.id; let i = $index) {
                                <div
                                    class="notification-card"
                                    [class.unread]="!notification.isRead"
                                    [attr.data-priority]="notification.priority"
                                    [style.animation-delay]="(i * 0.05) + 's'"
                                    (click)="handleNotificationClick(notification, op)"
                                    role="button"
                                    tabindex="0"
                                    [attr.aria-label]="notification.title + '. ' + notification.message"
                                >
                                    <div class="notification-glow" [attr.data-priority]="notification.priority"></div>
                                    <div class="notification-icon-wrapper" [attr.data-priority]="notification.priority">
                                        <i [ngClass]="getNotificationIcon(notification.type)"></i>
                                    </div>
                                    <div class="notification-content">
                                        <div class="notification-header-row">
                                            <h4 class="notification-card-title">
                                                {{ notification.title }}
                                                @if (!notification.isRead) {
                                                    <span class="unread-indicator" aria-label="Unread"></span>
                                                }
                                            </h4>
                                        </div>
                                        <p class="notification-message">{{ notification.message }}</p>
                                        <div class="notification-meta">
                                            <span class="notification-time">
                                                <i class="pi pi-clock"></i>
                                                {{ getTimeAgo(notification.createdAt) }}
                                            </span>
                                            @if (notification.priority === 'urgent' || notification.priority === 'high') {
                                                <span class="priority-pill" [attr.data-priority]="notification.priority">
                                                    {{ notification.priority }}
                                                </span>
                                            }
                                        </div>
                                    </div>
                                    <div class="notification-chevron">
                                        <i class="pi pi-chevron-right"></i>
                                    </div>
                                </div>
                            }
                        </div>
                        <div class="notification-footer">
                            <a routerLink="/notifications" (click)="op.hide()" class="view-all-link">
                                <span>View all {{ recentNotifications.length > 5 ? recentNotifications.length : '' }} notifications</span>
                                <i class="pi pi-arrow-right"></i>
                            </a>
                        </div>
                    }
                </ng-template>
            </p-overlayPanel>
        </div>
    `,
    styles: [
        `
            :host {
                display: block;
            }

            .notification-bell-wrapper {
                position: relative;
            }

            /* Bell Button with Advanced Interactions - Professional Design */
            .notification-bell-button {
                position: relative;
                width: 48px;
                height: 48px;
                border-radius: 14px;
                border: 1.5px solid transparent;
                background: linear-gradient(145deg, #ffffff, #f8fafc);
                color: #64748b;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.9);
            }

            .notification-bell-button::before {
                content: '';
                position: absolute;
                inset: 0;
                border-radius: 14px;
                padding: 1.5px;
                background: linear-gradient(145deg, rgba(226, 232, 240, 0.6), rgba(241, 245, 249, 0.4));
                -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
                -webkit-mask-composite: xor;
                mask-composite: exclude;
                opacity: 0;
                transition: opacity 0.35s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .notification-bell-button:hover {
                background: linear-gradient(145deg, #ffffff, #f0fdf4);
                color: #84cc16;
                transform: translateY(-2px) scale(1.05);
                box-shadow: 0 8px 20px rgba(132, 204, 22, 0.2), 0 4px 12px rgba(132, 204, 22, 0.12), inset 0 1px 0 rgba(255, 255, 255, 1);
                border-color: rgba(132, 204, 22, 0.2);
            }

            .notification-bell-button:hover::before {
                opacity: 1;
            }

            .notification-bell-button:active {
                transform: translateY(-1px) scale(1.02);
                box-shadow: 0 4px 12px rgba(132, 204, 22, 0.15);
            }

            .notification-bell-button.has-notifications {
                color: #84cc16;
                background: linear-gradient(145deg, #fefffe, #f7fee7);
                border-color: rgba(132, 204, 22, 0.15);
                box-shadow: 0 2px 8px rgba(132, 204, 22, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.9);
            }

            .notification-bell-button.has-notifications::before {
                background: linear-gradient(145deg, rgba(132, 204, 22, 0.3), rgba(132, 204, 22, 0.15));
                opacity: 0.5;
            }

            .notification-bell-button.has-urgent {
                animation: ring 3s ease-in-out infinite;
            }

            @keyframes ring {
                0%, 100% { 
                    transform: rotate(0deg) translateY(0);
                }
                2%, 8% { 
                    transform: rotate(-15deg) translateY(-2px);
                }
                4%, 10% { 
                    transform: rotate(15deg) translateY(-2px);
                }
                6%, 12% { 
                    transform: rotate(-10deg) translateY(-1px);
                }
                14% { 
                    transform: rotate(0deg) translateY(0);
                }
            }

            .notification-bell-button.has-urgent:hover {
                animation: none;
            }

            .bell-icon-container {
                position: relative;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .notification-bell-button i {
                font-size: 24px;
                transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
                filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.05));
            }

            .notification-bell-button:hover i {
                transform: translateY(-3px) scale(1.08);
                filter: drop-shadow(0 4px 8px rgba(132, 204, 22, 0.3));
            }

            .notification-bell-button.has-notifications i {
                animation: bellSwing 0.5s ease-in-out;
            }

            @keyframes bellSwing {
                0%, 100% { transform: rotate(0deg); }
                25% { transform: rotate(-10deg); }
                75% { transform: rotate(10deg); }
            }

            /* Enhanced Badge with Professional Design */
            .notification-badge {
                position: absolute;
                top: -6px;
                right: -6px;
                background: linear-gradient(145deg, #ef4444 0%, #dc2626 100%);
                color: white;
                border-radius: 16px;
                padding: 3px 7px;
                font-size: 11px;
                font-weight: 800;
                min-width: 22px;
                height: 22px;
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 
                    0 4px 16px rgba(239, 68, 68, 0.6),
                    0 2px 8px rgba(239, 68, 68, 0.4),
                    inset 0 1px 0 rgba(255, 255, 255, 0.3),
                    0 0 0 0 rgba(239, 68, 68, 0.4);
                border: 2.5px solid white;
                animation: badgePulse 2.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
                letter-spacing: -0.02em;
                z-index: 10;
                backdrop-filter: blur(4px);
            }

            .notification-badge.has-many {
                padding: 3px 6px;
                font-size: 10px;
                min-width: 24px;
            }

            @keyframes badgePulse {
                0%, 100% {
                    box-shadow: 
                        0 4px 16px rgba(239, 68, 68, 0.6),
                        0 2px 8px rgba(239, 68, 68, 0.4),
                        inset 0 1px 0 rgba(255, 255, 255, 0.3),
                        0 0 0 0 rgba(239, 68, 68, 0.5);
                    transform: scale(1);
                }
                50% {
                    box-shadow: 
                        0 4px 16px rgba(239, 68, 68, 0.6),
                        0 2px 8px rgba(239, 68, 68, 0.4),
                        inset 0 1px 0 rgba(255, 255, 255, 0.3),
                        0 0 0 8px rgba(239, 68, 68, 0);
                    transform: scale(1.05);
                }
            }

            /* Pulse Ring Effect - Enhanced */
            .notification-pulse {
                position: absolute;
                top: -6px;
                right: -6px;
                width: 22px;
                height: 22px;
                border-radius: 50%;
                background: radial-gradient(circle, rgba(239, 68, 68, 0.8) 0%, rgba(239, 68, 68, 0.4) 50%, transparent 70%);
                opacity: 0;
                animation: pulse 2.5s cubic-bezier(0.4, 0, 0.6, 1) infinite;
                z-index: 9;
            }

            @keyframes pulse {
                0% {
                    transform: scale(1);
                    opacity: 1;
                }
                100% {
                    transform: scale(3);
                    opacity: 0;
                }
            }

            .notification-bell-button:hover .notification-badge {
                transform: scale(1.1);
                box-shadow: 
                    0 6px 20px rgba(239, 68, 68, 0.7),
                    0 3px 10px rgba(239, 68, 68, 0.5),
                    inset 0 1px 0 rgba(255, 255, 255, 0.4);
            }

            /* Enhanced Panel Styles - Professional Design */
            ::ng-deep .notification-panel {
                border-radius: 18px !important;
                box-shadow: 
                    0 25px 50px -12px rgba(0, 0, 0, 0.15),
                    0 12px 24px -8px rgba(0, 0, 0, 0.08),
                    0 0 0 1px rgba(226, 232, 240, 0.5),
                    inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;
                border: 1.5px solid rgba(226, 232, 240, 0.9) !important;
                overflow: hidden !important;
                backdrop-filter: blur(20px) !important;
            }

            ::ng-deep .notification-panel .p-overlaypanel-content {
                padding: 0 !important;
                background: linear-gradient(180deg, #ffffff 0%, #fafafa 100%);
            }

            ::ng-deep .notification-panel::before {
                content: '';
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                height: 4px;
                background: linear-gradient(90deg, #84cc16 0%, #65a30d 100%);
                opacity: 0.8;
            }

            /* Header with Glassmorphism */
            .notification-header {
                padding: 20px 24px;
                border-bottom: 1px solid #f1f5f9;
                display: flex;
                align-items: center;
                justify-content: space-between;
                background: linear-gradient(135deg, rgba(248, 250, 252, 0.9) 0%, rgba(241, 245, 249, 0.9) 100%);
                backdrop-filter: blur(10px);
            }

            .header-left {
                display: flex;
                align-items: center;
                gap: 12px;
            }

            .notification-title {
                margin: 0;
                font-size: 18px;
                font-weight: 700;
                color: #1e293b;
                letter-spacing: -0.02em;
            }

            .unread-count-badge {
                padding: 4px 10px;
                background: linear-gradient(135deg, #ecfccb 0%, #d9f99d 100%);
                color: #65a30d;
                border-radius: 12px;
                font-size: 12px;
                font-weight: 600;
                animation: fadeInScale 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            @keyframes fadeInScale {
                from {
                    opacity: 0;
                    transform: scale(0.8);
                }
                to {
                    opacity: 1;
                    transform: scale(1);
                }
            }

            .notification-actions {
                display: flex;
                gap: 8px;
            }

            .action-button {
                width: 36px;
                height: 36px;
                border-radius: 10px;
                border: none;
                background: white;
                color: #64748b;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
                text-decoration: none;
            }

            .action-button:hover {
                background: #f8fafc;
                color: #84cc16;
                transform: translateY(-2px) scale(1.05);
                box-shadow: 0 8px 16px rgba(132, 204, 22, 0.2);
            }

            .action-button-primary:hover {
                background: linear-gradient(135deg, #84cc16 0%, #65a30d 100%);
                color: white;
            }

            .action-button:active {
                transform: translateY(0) scale(0.98);
            }

            .notifications-list {
                max-height: 480px;
                overflow-y: auto;
                overflow-x: hidden;
                scrollbar-width: thin;
                scrollbar-color: #e2e8f0 transparent;
            }

            .notifications-list::-webkit-scrollbar {
                width: 6px;
            }

            .notifications-list::-webkit-scrollbar-track {
                background: transparent;
            }

            .notifications-list::-webkit-scrollbar-thumb {
                background: #e2e8f0;
                border-radius: 3px;
            }

            .notifications-list::-webkit-scrollbar-thumb:hover {
                background: #cbd5e1;
            }

            /* Enhanced Notification Cards with Glow & Stagger */
            .notification-card {
                display: flex;
                gap: 14px;
                padding: 18px 20px;
                cursor: pointer;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                position: relative;
                border-bottom: 1px solid #f1f5f9;
                animation: slideInUp 0.4s cubic-bezier(0.4, 0, 0.2, 1) both;
                overflow: hidden;
            }

            @keyframes slideInUp {
                from {
                    opacity: 0;
                    transform: translateY(10px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            .notification-card:last-child {
                border-bottom: none;
            }

            .notification-card:hover {
                background: linear-gradient(90deg, #f8fafc 0%, #ffffff 100%);
                transform: translateX(4px);
                box-shadow: inset 4px 0 0 0 #84cc16;
            }

            .notification-card.unread {
                background: linear-gradient(90deg, rgba(240, 253, 244, 0.6) 0%, rgba(255, 255, 255, 0.3) 100%);
            }

            .notification-card.unread:hover {
                background: linear-gradient(90deg, #f0fdf4 0%, #ffffff 100%);
            }

            /* Glow Effect */
            .notification-glow {
                position: absolute;
                left: 0;
                top: 50%;
                transform: translateY(-50%);
                width: 3px;
                height: 80%;
                border-radius: 0 3px 3px 0;
                opacity: 0;
                transition: opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .notification-card:hover .notification-glow {
                opacity: 1;
            }

            .notification-glow[data-priority="urgent"] {
                background: linear-gradient(180deg, #ef4444 0%, #dc2626 100%);
                box-shadow: 0 0 20px rgba(239, 68, 68, 0.5);
            }

            .notification-glow[data-priority="high"] {
                background: linear-gradient(180deg, #f59e0b 0%, #d97706 100%);
                box-shadow: 0 0 20px rgba(245, 158, 11, 0.5);
            }

            .notification-glow[data-priority="normal"] {
                background: linear-gradient(180deg, #84cc16 0%, #65a30d 100%);
                box-shadow: 0 0 20px rgba(132, 204, 22, 0.5);
            }

            .notification-icon-wrapper {
                width: 44px;
                height: 44px;
                border-radius: 12px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                font-size: 20px;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .notification-card:hover .notification-icon-wrapper {
                transform: scale(1.1) rotate(5deg);
            }

            .notification-icon-wrapper[data-priority="urgent"] {
                background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
                color: #ef4444;
                box-shadow: 0 4px 12px rgba(239, 68, 68, 0.2);
            }

            .notification-icon-wrapper[data-priority="high"] {
                background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
                color: #f59e0b;
                box-shadow: 0 4px 12px rgba(245, 158, 11, 0.2);
            }

            .notification-icon-wrapper[data-priority="normal"] {
                background: linear-gradient(135deg, #ecfccb 0%, #d9f99d 100%);
                color: #84cc16;
                box-shadow: 0 4px 12px rgba(132, 204, 22, 0.2);
            }

            .notification-icon-wrapper[data-priority="low"] {
                background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
                color: #64748b;
                box-shadow: 0 4px 12px rgba(100, 116, 139, 0.1);
            }

            .notification-content {
                flex: 1;
                min-width: 0;
            }

            .notification-header-row {
                display: flex;
                align-items: flex-start;
                gap: 8px;
                margin-bottom: 6px;
            }

            .notification-card-title {
                margin: 0;
                font-size: 14px;
                font-weight: 600;
                color: #1e293b;
                flex: 1;
                line-height: 1.4;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }

            .unread-indicator {
                display: inline-block;
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: #84cc16;
                flex-shrink: 0;
                animation: pulse-dot 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
                box-shadow: 0 0 0 0 rgba(132, 204, 22, 0.7);
            }

            @keyframes pulse-dot {
                0%, 100% {
                    box-shadow: 0 0 0 0 rgba(132, 204, 22, 0.7);
                }
                50% {
                    box-shadow: 0 0 0 4px rgba(132, 204, 22, 0);
                }
            }

            .notification-message {
                margin: 0 0 8px 0;
                font-size: 13px;
                color: #64748b;
                line-height: 1.6;
                display: -webkit-box;
                -webkit-line-clamp: 2;
                -webkit-box-orient: vertical;
                overflow: hidden;
            }

            .notification-meta {
                display: flex;
                align-items: center;
                gap: 12px;
                flex-wrap: wrap;
            }

            .notification-time {
                display: flex;
                align-items: center;
                gap: 4px;
                font-size: 12px;
                color: #94a3b8;
            }

            .priority-pill {
                padding: 2px 8px;
                border-radius: 8px;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.05em;
            }

            .priority-pill[data-priority="urgent"] {
                background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
                color: #dc2626;
            }

            .priority-pill[data-priority="high"] {
                background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
                color: #d97706;
            }

            /* Chevron Animation */
            .notification-chevron {
                display: flex;
                align-items: center;
                color: #cbd5e1;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                opacity: 0;
            }

            .notification-card:hover .notification-chevron {
                opacity: 1;
                color: #84cc16;
                transform: translateX(4px);
            }

            /* Footer with Hover Effect */
            .notification-footer {
                padding: 14px 24px;
                border-top: 1px solid #f1f5f9;
                background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
            }

            .view-all-link {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 10px;
                color: #84cc16;
                text-decoration: none;
                font-size: 14px;
                font-weight: 600;
                padding: 8px 16px;
                border-radius: 10px;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .view-all-link:hover {
                background: linear-gradient(135deg, #ecfccb 0%, #d9f99d 100%);
                color: #65a30d;
                gap: 14px;
                transform: translateY(-1px);
                box-shadow: 0 4px 12px rgba(132, 204, 22, 0.2);
            }

            .view-all-link i {
                transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }

            .view-all-link:hover i {
                transform: translateX(2px);
            }

            /* Enhanced Empty State with Sparkles */
            .empty-state {
                padding: 64px 32px;
                text-align: center;
                position: relative;
            }

            .empty-illustration {
                position: relative;
                display: inline-block;
                margin-bottom: 24px;
            }

            .empty-icon-bg {
                width: 80px;
                height: 80px;
                margin: 0 auto;
                border-radius: 50%;
                background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 36px;
                color: #cbd5e1;
                animation: float 3s ease-in-out infinite;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
            }

            @keyframes float {
                0%, 100% {
                    transform: translateY(0px);
                }
                50% {
                    transform: translateY(-10px);
                }
            }

            .empty-sparkles {
                position: absolute;
                inset: 0;
            }

            .sparkle {
                position: absolute;
                font-size: 16px;
                animation: sparkle 2s ease-in-out infinite;
            }

            .sparkle-1 {
                top: 0;
                right: 10px;
                animation-delay: 0s;
            }

            .sparkle-2 {
                bottom: 10px;
                left: 5px;
                animation-delay: 0.7s;
            }

            .sparkle-3 {
                top: 10px;
                left: -10px;
                animation-delay: 1.4s;
            }

            @keyframes sparkle {
                0%, 100% {
                    opacity: 0;
                    transform: scale(0) rotate(0deg);
                }
                50% {
                    opacity: 1;
                    transform: scale(1) rotate(180deg);
                }
            }

            .empty-text {
                margin: 0 0 6px 0;
                font-size: 18px;
                font-weight: 700;
                color: #1e293b;
                animation: fadeInUp 0.6s cubic-bezier(0.4, 0, 0.2, 1) 0.2s both;
            }

            .empty-subtext {
                margin: 0;
                font-size: 14px;
                color: #94a3b8;
                line-height: 1.6;
                animation: fadeInUp 0.6s cubic-bezier(0.4, 0, 0.2, 1) 0.3s both;
            }

            @keyframes fadeInUp {
                from {
                    opacity: 0;
                    transform: translateY(10px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            /* Accessibility - Focus States */
            .notification-bell-button:focus-visible,
            .action-button:focus-visible,
            .notification-card:focus-visible {
                outline: 3px solid #84cc16;
                outline-offset: 2px;
            }

            /* Smooth Scrolling */
            .notifications-list {
                scroll-behavior: smooth;
            }
        `,
    ],
})
export class NotificationBellComponent implements OnInit {
    private notificationsService = inject(NotificationsService);
    private router = inject(Router);
    private destroyRef = inject(DestroyRef);

    unreadCount = this.notificationsService.unreadCount;
    recentNotifications: Notification[] = [];

    ngOnInit(): void {
        // Load recent notifications (last 5 unread or all if less than 5)
        this.notificationsService
            .getNotifications()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe((notifications: Notification[]) => {
                this.recentNotifications = notifications.slice(0, 5);
            });
    }

    hasUrgentNotifications(): boolean {
        return this.recentNotifications.some((n) => n.priority === 'urgent' && !n.isRead);
    }

    handleNotificationClick(notification: Notification, overlay: any): void {
        // Mark as read
        if (!notification.isRead) {
            this.notificationsService.markAsRead(notification.id).subscribe();
        }

        // Navigate if action URL exists
        if (notification.actionUrl) {
            this.router.navigate([notification.actionUrl]);
        }

        overlay.hide();
    }

    getNotificationIcon(type: string): string {
        const iconMap: Record<string, string> = {
            DOCUMENT_UPLOAD: 'pi pi-file-upload text-blue-500',
            DOCUMENT_APPROVED: 'pi pi-check-circle text-green-500',
            DOCUMENT_REJECTED: 'pi pi-times-circle text-red-500',
            CLIENT_ACCESS_GRANTED: 'pi pi-key text-purple-500',
            CONSULTANT_ASSIGNED: 'pi pi-user-plus text-indigo-500',
            DISPOSITION_CREATED: 'pi pi-exclamation-triangle text-orange-500',
            DISPOSITION_FINISHED: 'pi pi-check-square text-green-500',
            DISPOSITION_UPDATED: 'pi pi-pencil text-yellow-500',
            TEMPLATE_INGESTED: 'pi pi-file-import text-cyan-500',
            TEMPLATE_UPDATED: 'pi pi-file-edit text-cyan-500',
            WAREHOUSE_ALERT: 'pi pi-warehouse text-red-500',
            LAB_ALERT: 'pi pi-shield text-red-500',
            BATCH_RELEASED: 'pi pi-check text-green-500',
            BATCH_REJECTED: 'pi pi-ban text-red-500',
            PRODUCT_UPDATED: 'pi pi-box text-blue-500',
            DEVIATION_CREATED: 'pi pi-flag text-red-500',
            CHANGE_CONTROL_CREATED: 'pi pi-cog text-gray-500',
            SYSTEM_ANNOUNCEMENT: 'pi pi-megaphone text-purple-500',
            TASK_ASSIGNED: 'pi pi-clipboard text-blue-500',
            MENTION: 'pi pi-at text-indigo-500',
        };

        return iconMap[type] || 'pi pi-bell text-gray-500';
    }

    getTimeAgo(date: Date): string {
        const now = new Date();
        const seconds = Math.floor((now.getTime() - new Date(date).getTime()) / 1000);

        if (seconds < 60) return 'Just now';
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
        return new Date(date).toLocaleDateString();
    }
}

