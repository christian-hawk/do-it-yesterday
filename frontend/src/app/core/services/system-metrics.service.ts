import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/environments/environment';

export interface EndpointHealth {
    status: 'healthy' | 'degraded' | 'critical';
    responseTimeMs: number;
}

export interface SystemHealth {
    database: EndpointHealth;
    shipmentsApi: EndpointHealth;
    productsApi: EndpointHealth;
    organizationsApi: EndpointHealth;
    reportsApi: EndpointHealth;
    auditLogsApi: EndpointHealth;
    documentsApi: EndpointHealth;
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
    private apiUrl = `${APP_CONFIG.apiUrl}/system`;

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
