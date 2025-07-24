import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_CONFIG } from '@environments/environment';

export interface DeviationsResponseDto {
    id: string;
    productId: string;
    deviationNumber: string;
    deviationDescription: string;
    deviationType: string;
    deviationCategory: string;
    reportedBy: string;
    reportedDate: Date;
    affectedBatchLots: string;
    investigationRequired: boolean;
    investigationAssignedTo: string;
    investigationDueDate: Date;
    investigationStatus: string;
    investigationSummary: string;
    rootCauseAnalysis: string;
    correctiveActions: string;
    preventiveActions: string;
    approvalStatus: string;
    approvedBy: string;
    approvalDate: Date;
    closureDate: Date;
    additionalNotes: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateDeviationsRequestDto {
    productId: string;
    deviationNumber?: string;
    deviationDescription?: string;
    deviationType?: string;
    deviationCategory?: string;
    reportedBy?: string;
    reportedDate?: Date;
    affectedBatchLots?: string;
    investigationRequired?: boolean;
    investigationAssignedTo?: string;
    investigationDueDate?: Date;
    investigationStatus?: string;
    investigationSummary?: string;
    rootCauseAnalysis?: string;
    correctiveActions?: string;
    preventiveActions?: string;
    approvalStatus?: string;
    approvedBy?: string;
    approvalDate?: Date;
    closureDate?: Date;
    additionalNotes?: string;
}

export interface UpdateDeviationsRequestDto {
    deviationNumber?: string;
    deviationDescription?: string;
    deviationType?: string;
    deviationCategory?: string;
    reportedBy?: string;
    reportedDate?: Date;
    affectedBatchLots?: string;
    investigationRequired?: boolean;
    investigationAssignedTo?: string;
    investigationDueDate?: Date;
    investigationStatus?: string;
    investigationSummary?: string;
    rootCauseAnalysis?: string;
    correctiveActions?: string;
    preventiveActions?: string;
    approvalStatus?: string;
    approvedBy?: string;
    approvalDate?: Date;
    closureDate?: Date;
    additionalNotes?: string;
}

@Injectable({
    providedIn: 'root',
})
export class DeviationsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<DeviationsResponseDto[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/deviations`)
            .pipe(map((response) => response.data || response));
    }

    create(data: CreateDeviationsRequestDto): Observable<DeviationsResponseDto> {
        return this.http
            .post<any>(`${this.apiUrl}/${data.productId}/deviations`, data)
            .pipe(map((response) => response.data || response));
    }

    update(productId: string, id: string, data: UpdateDeviationsRequestDto): Observable<DeviationsResponseDto> {
        return this.http
            .patch<any>(`${this.apiUrl}/${productId}/deviations/${id}`, data)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/deviations/${id}`);
    }

    getAll(): Observable<DeviationsResponseDto[]> {
        return this.http.get<any>(`${APP_CONFIG.apiUrl}/deviations`).pipe(map((response) => response.data || response));
    }

    getById(id: string): Observable<DeviationsResponseDto> {
        return this.http
            .get<any>(`${APP_CONFIG.apiUrl}/deviations/${id}`)
            .pipe(map((response) => response.data || response));
    }
}
