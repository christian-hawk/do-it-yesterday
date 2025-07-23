import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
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
        return '/product-testing-requirements';
    }

    getByProductId(productId: string): Observable<ProductTestingRequirementsResponseDto[]> {
        return this.http
            .get<{
                data: ProductTestingRequirementsResponseDto[];
                meta: any;
            }>(`${this.apiUrl}/products/${productId}/testing-requirements`)
            .pipe(map((response) => response.data || []));
    }

    create(
        productId: string,
        data: CreateProductTestingRequirementsRequestDto,
    ): Observable<ProductTestingRequirementsResponseDto> {
        return this.http.post<ProductTestingRequirementsResponseDto>(
            `${this.apiUrl}/products/${productId}/testing-requirements`,
            data,
        );
    }

    update(
        productId: string,
        requirementId: string,
        data: UpdateProductTestingRequirementsRequestDto,
    ): Observable<ProductTestingRequirementsResponseDto> {
        return this.http.patch<ProductTestingRequirementsResponseDto>(
            `${this.apiUrl}/products/${productId}/testing-requirements/${requirementId}`,
            data,
        );
    }

    deleteById(productId: string, requirementId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/products/${productId}/testing-requirements/${requirementId}`);
    }
}
