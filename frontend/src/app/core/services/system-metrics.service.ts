import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '@/environments/environment';

export interface SystemHealthMetric {
    status: 'healthy' | 'degraded' | 'critical';
    responseTime?: number;
    percentage: number;
    activeJobs?: number;
    failedJobs?: number;
    used?: number;
    total?: number;
    unit?: string;
}

export interface SystemHealth {
    database: SystemHealthMetric;
    api: SystemHealthMetric;
    documentProcessing: SystemHealthMetric;
    storage: SystemHealthMetric;
}

export interface ActivityDataset {
    label: string;
    data: number[];
}

export interface ActivityData {
    labels: string[];
    datasets: ActivityDataset[];
}

export interface ResourceData {
    labels: string[];
    datasets: Array<{
        data: number[];
    }>;
}

@Injectable({
    providedIn: 'root',
})
export class SystemMetricsService {
    private http = inject(HttpClient);
    private apiUrl = `${environment.apiUrl}/system`;

    /**
     * Get system health metrics
     */
    getSystemHealth(): Observable<SystemHealth> {
        return this.http.get<SystemHealth>(`${this.apiUrl}/health`, { withCredentials: true });
    }

    /**
     * Get system activity data for charts
     */
    getSystemActivity(): Observable<ActivityData> {
        return this.http.get<ActivityData>(`${this.apiUrl}/activity`, { withCredentials: true });
    }

    /**
     * Get resource distribution data
     */
    getResourceDistribution(): Observable<ResourceData> {
        return this.http.get<ResourceData>(`${this.apiUrl}/resources`, { withCredentials: true });
    }
}
