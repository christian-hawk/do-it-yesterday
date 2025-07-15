import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

export interface SpecificationsResponseDto {
    id: string;
    productId: string;
    specificationId: string;
    specificationVersion: string;
    specificationTitle: string;
    specificationDescription: string;
    specificationCategory: string;
    specificationOwner: string;
    approvalStatus: string;
    effectiveDate: Date;
    expirationDate: Date;
    reviewDate: Date;
    additionalNotes: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateSpecificationsRequestDto {
    productId: string;
    specificationId?: string;
    specificationVersion?: string;
    specificationTitle?: string;
    specificationDescription?: string;
    specificationCategory?: string;
    specificationOwner?: string;
    approvalStatus?: string;
    effectiveDate?: Date;
    expirationDate?: Date;
    reviewDate?: Date;
    additionalNotes?: string;
}

export interface UpdateSpecificationsRequestDto {
    specificationId?: string;
    specificationVersion?: string;
    specificationTitle?: string;
    specificationDescription?: string;
    specificationCategory?: string;
    specificationOwner?: string;
    approvalStatus?: string;
    effectiveDate?: Date;
    expirationDate?: Date;
    reviewDate?: Date;
    additionalNotes?: string;
}

@Injectable({
    providedIn: 'root',
})
export class SpecificationsService extends ApiService {
    protected get basePath(): string {
        return '/products/specifications';
    }

    getByProductId(productId: string): Observable<SpecificationsResponseDto[]> {
        return this.getPaginated<SpecificationsResponseDto>(`/products/${productId}/specifications`).pipe(
            map((response) => response.data)
        );
    }

    create(data: CreateSpecificationsRequestDto): Observable<SpecificationsResponseDto> {
        return this.post<SpecificationsResponseDto>('', data).pipe(
            map((response) => response.data)
        );
    }

    update(id: string, data: UpdateSpecificationsRequestDto): Observable<SpecificationsResponseDto> {
        return this.put<SpecificationsResponseDto>(`${id}`, data).pipe(
            map((response) => response.data)
        );
    }

    deleteById(id: string): Observable<void> {
        return this.deleteVoid(id);
    }

    getAll(): Observable<SpecificationsResponseDto[]> {
        return this.getPaginated<SpecificationsResponseDto>('').pipe(
            map((response) => response.data)
        );
    }

    getById(id: string): Observable<SpecificationsResponseDto> {
        return this.get<SpecificationsResponseDto>(id).pipe(
            map((response) => response.data)
        );
    }
} 