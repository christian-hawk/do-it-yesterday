import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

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
export class DeviationsService extends ApiService {
    protected get basePath(): string {
        return '/products/deviations';
    }

    getByProductId(productId: string): Observable<DeviationsResponseDto[]> {
        return this.getPaginated<DeviationsResponseDto>(`/products/${productId}/deviations`).pipe(
            map((response) => response.data)
        );
    }

    create(data: CreateDeviationsRequestDto): Observable<DeviationsResponseDto> {
        return this.post<DeviationsResponseDto>('', data).pipe(
            map((response) => response.data)
        );
    }

    update(id: string, data: UpdateDeviationsRequestDto): Observable<DeviationsResponseDto> {
        return this.put<DeviationsResponseDto>(`${id}`, data).pipe(
            map((response) => response.data)
        );
    }

    deleteById(id: string): Observable<void> {
        return this.deleteVoid(id);
    }

    getAll(): Observable<DeviationsResponseDto[]> {
        return this.getPaginated<DeviationsResponseDto>('').pipe(
            map((response) => response.data)
        );
    }

    getById(id: string): Observable<DeviationsResponseDto> {
        return this.get<DeviationsResponseDto>(id).pipe(
            map((response) => response.data)
        );
    }
} 