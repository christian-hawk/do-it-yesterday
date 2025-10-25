import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@/environments/environment';
import {
    Notification,
    NotificationStats,
    NotificationPreferences,
    NotificationQueryParams,
    UpdatePreferencesDto,
    SecurityEvent,
    NotificationCategory,
} from '@/app/shared/interfaces/notification.interface';
import { ResponsePaginatedWrapper, ResponseSingleWrapper } from '@/app/shared/dto';

/**
 * Service for making HTTP calls to the backend notifications API
 * Matches backend NotificationsController endpoints
 */
@Injectable({ providedIn: 'root' })
export class NotificationApiService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/notifications`;

    /**
     * Get all notifications for current user with pagination and filters
     * GET /notifications
     */
    getNotifications(params?: NotificationQueryParams): Observable<ResponsePaginatedWrapper<Notification>> {
        let httpParams = new HttpParams();

        if (params) {
            if (params.page !== undefined) {
                httpParams = httpParams.set('page', params.page.toString());
            }
            if (params.limit !== undefined) {
                httpParams = httpParams.set('limit', params.limit.toString());
            }
            if (params.isRead !== undefined) {
                httpParams = httpParams.set('isRead', params.isRead.toString());
            }
            if (params.category) {
                httpParams = httpParams.set('category', params.category);
            }
            if (params.priority) {
                httpParams = httpParams.set('priority', params.priority);
            }
            if (params.startDate) {
                httpParams = httpParams.set('startDate', params.startDate);
            }
            if (params.endDate) {
                httpParams = httpParams.set('endDate', params.endDate);
            }
        }

        return this.http.get<ResponsePaginatedWrapper<Notification>>(this.apiUrl, { params: httpParams });
    }

    /**
     * Get notification statistics
     * GET /notifications/stats
     */
    getStats(): Observable<NotificationStats> {
        return this.http
            .get<any>(`${this.apiUrl}/stats`)
            .pipe(map((response) => response.data || response));
    }

    /**
     * Get notification preferences
     * GET /notifications/preferences
     */
    getPreferences(): Observable<NotificationPreferences> {
        return this.http
            .get<any>(`${this.apiUrl}/preferences`)
            .pipe(map((response) => response.data || response));
    }

    /**
     * Update notification preferences
     * PATCH /notifications/preferences
     */
    updatePreferences(preferences: UpdatePreferencesDto): Observable<NotificationPreferences> {
        return this.http
            .patch<any>(`${this.apiUrl}/preferences`, preferences)
            .pipe(map((response) => response.data || response));
    }

    /**
     * Search notifications
     * POST /notifications/search
     */
    searchNotifications(query: string): Observable<Notification[]> {
        return this.http
            .post<any>(`${this.apiUrl}/search`, { query })
            .pipe(map((response) => response.data || response));
    }

    /**
     * Get security events (last 24 hours)
     * GET /notifications/security
     */
    getSecurityEvents(): Observable<SecurityEvent[]> {
        return this.http
            .get<any>(`${this.apiUrl}/security`)
            .pipe(map((response) => response.data || response));
    }

    /**
     * Get notifications by category
     * GET /notifications/category/:category
     */
    getByCategory(category: NotificationCategory): Observable<Notification[]> {
        return this.http
            .get<any>(`${this.apiUrl}/category/${category}`)
            .pipe(map((response) => response.data || response));
    }

    /**
     * Get a specific notification by ID
     * GET /notifications/:id
     */
    getNotification(id: string): Observable<Notification> {
        return this.http
            .get<any>(`${this.apiUrl}/${id}`)
            .pipe(map((response) => response.data || response));
    }

    /**
     * Mark notification as read
     * PATCH /notifications/:id/read
     */
    markAsRead(id: string): Observable<Notification> {
        return this.http
            .patch<any>(`${this.apiUrl}/${id}/read`, {})
            .pipe(map((response) => response.data || response));
    }

    /**
     * Mark all notifications as read
     * PATCH /notifications/mark-all-read
     */
    markAllAsRead(): Observable<void> {
        return this.http.patch<void>(`${this.apiUrl}/mark-all-read`, {});
    }

    /**
     * Delete a notification
     * DELETE /notifications/:id
     */
    deleteNotification(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }
}
