import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { APP_CONFIG } from '@environments/environment';

export interface BatchRecordsResponseDto {
    id: string;
    productId: string;
    batchNumber: string;
    lotNumber: string;
    manufacturingDate: Date;
    expiryDate: Date;
    batchSize: number;
    manufacturingLocation: string;
    manufacturingEquipment: string;
    qualityControlResults: string;
    releaseStatus: string;
    releaseDate: Date;
    releasedBy: string;
    quarantineStatus: string;
    quarantineReason: string;
    quarantineDate: Date;
    storageConditions: string;
    packagingDetails: string;
    labelingInformation: string;
    distributionRecords: string;
    additionalNotes: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateBatchRecordsRequestDto {
    productId: string;
    batchNumber?: string;
    lotNumber?: string;
    manufacturingDate?: Date;
    expiryDate?: Date;
    batchSize?: number;
    manufacturingLocation?: string;
    manufacturingEquipment?: string;
    qualityControlResults?: string;
    releaseStatus?: string;
    releaseDate?: Date;
    releasedBy?: string;
    quarantineStatus?: string;
    quarantineReason?: string;
    quarantineDate?: Date;
    storageConditions?: string;
    packagingDetails?: string;
    labelingInformation?: string;
    distributionRecords?: string;
    additionalNotes?: string;
}

export interface UpdateBatchRecordsRequestDto {
    batchNumber?: string;
    lotNumber?: string;
    manufacturingDate?: Date;
    expiryDate?: Date;
    batchSize?: number;
    manufacturingLocation?: string;
    manufacturingEquipment?: string;
    qualityControlResults?: string;
    releaseStatus?: string;
    releaseDate?: Date;
    releasedBy?: string;
    quarantineStatus?: string;
    quarantineReason?: string;
    quarantineDate?: Date;
    storageConditions?: string;
    packagingDetails?: string;
    labelingInformation?: string;
    distributionRecords?: string;
    additionalNotes?: string;
}

@Injectable({
    providedIn: 'root',
})
export class BatchRecordsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<BatchRecordsResponseDto[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/batch-records`)
            .pipe(map((response) => response.data || response));
    }

    create(data: CreateBatchRecordsRequestDto): Observable<BatchRecordsResponseDto> {
        return this.http
            .post<any>(`${this.apiUrl}/${data.productId}/batch-records`, data)
            .pipe(map((response) => response.data || response));
    }

    update(productId: string, id: string, data: UpdateBatchRecordsRequestDto): Observable<BatchRecordsResponseDto> {
        return this.http
            .patch<any>(`${this.apiUrl}/${productId}/batch-records/${id}`, data)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/batch-records/${id}`);
    }

    getAll(): Observable<BatchRecordsResponseDto[]> {
        return this.http
            .get<any>(`${APP_CONFIG.apiUrl}/batch-records`)
            .pipe(map((response) => response.data || response));
    }

    getById(id: string): Observable<BatchRecordsResponseDto> {
        return this.http
            .get<any>(`${APP_CONFIG.apiUrl}/batch-records/${id}`)
            .pipe(map((response) => response.data || response));
    }
}
