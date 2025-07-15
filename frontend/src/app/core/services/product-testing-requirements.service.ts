import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from './api.service';

export interface ProductTestingRequirementsResponseDto {
    id: string;
    productId: string;
    testingRequirements: string;
    testingMethod: string;
    testingFrequency: string;
    acceptanceCriteria: string;
    testingLocation: string;
    testingContactId: string;
    retestingRequirements: string;
    stabilityStudyRequirements: string;
    additionalTestingNotes: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateProductTestingRequirementsRequestDto {
    productId: string;
    testingRequirements?: string;
    testingMethod?: string;
    testingFrequency?: string;
    acceptanceCriteria?: string;
    testingLocation?: string;
    testingContactId?: string;
    retestingRequirements?: string;
    stabilityStudyRequirements?: string;
    additionalTestingNotes?: string;
}

export interface UpdateProductTestingRequirementsRequestDto {
    testingRequirements?: string;
    testingMethod?: string;
    testingFrequency?: string;
    acceptanceCriteria?: string;
    testingLocation?: string;
    testingContactId?: string;
    retestingRequirements?: string;
    stabilityStudyRequirements?: string;
    additionalTestingNotes?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ProductTestingRequirementsService extends ApiService {
    protected get basePath(): string {
        return '/products/testing-requirements';
    }

    getByProductId(productId: string): Observable<ProductTestingRequirementsResponseDto[]> {
        return this.getPaginated<ProductTestingRequirementsResponseDto>(`/products/${productId}/testing-requirements`).pipe(
            map((response) => response.data)
        );
    }

    create(data: CreateProductTestingRequirementsRequestDto): Observable<ProductTestingRequirementsResponseDto> {
        return this.post<ProductTestingRequirementsResponseDto>('', data).pipe(
            map((response) => response.data)
        );
    }

    update(id: string, data: UpdateProductTestingRequirementsRequestDto): Observable<ProductTestingRequirementsResponseDto> {
        return this.put<ProductTestingRequirementsResponseDto>(`${id}`, data).pipe(
            map((response) => response.data)
        );
    }

    deleteById(id: string): Observable<void> {
        return this.deleteVoid(id);
    }

    getAll(): Observable<ProductTestingRequirementsResponseDto[]> {
        return this.getPaginated<ProductTestingRequirementsResponseDto>('').pipe(
            map((response) => response.data)
        );
    }

    getById(id: string): Observable<ProductTestingRequirementsResponseDto> {
        return this.get<ProductTestingRequirementsResponseDto>(id).pipe(
            map((response) => response.data)
        );
    }
} 