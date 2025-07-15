import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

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
export class BatchRecordsService extends ApiService {
    protected get basePath(): string {
        return '/products/batch-records';
    }

    getByProductId(productId: string): Observable<BatchRecordsResponseDto[]> {
        return this.getPaginated<BatchRecordsResponseDto>(`/products/${productId}/batch-records`).pipe(
            map((response) => response.data)
        );
    }

    create(data: CreateBatchRecordsRequestDto): Observable<BatchRecordsResponseDto> {
        return this.post<BatchRecordsResponseDto>('', data).pipe(
            map((response) => response.data)
        );
    }

    update(id: string, data: UpdateBatchRecordsRequestDto): Observable<BatchRecordsResponseDto> {
        return this.put<BatchRecordsResponseDto>(`${id}`, data).pipe(
            map((response) => response.data)
        );
    }

    deleteById(id: string): Observable<void> {
        return this.deleteVoid(id);
    }

    getAll(): Observable<BatchRecordsResponseDto[]> {
        return this.getPaginated<BatchRecordsResponseDto>('').pipe(
            map((response) => response.data)
        );
    }

    getById(id: string): Observable<BatchRecordsResponseDto> {
        return this.get<BatchRecordsResponseDto>(id).pipe(
            map((response) => response.data)
        );
    }
} 