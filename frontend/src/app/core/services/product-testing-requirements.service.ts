import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { ApiService } from './api.service';

export interface ProductTestingRequirementsResponseDto {
    id: string;
    productId: string;
    testMethod: string;
    testDescription?: string;
    testSpecifications?: string;
    isRequired: boolean;
    frequency?: string;
    testingOrganizationId?: string;
    uicRequired: boolean;
    uicExemptReason?: string;
    uiCertExpiryDate?: Date;
    certificateValidationDate?: Date;
    testRevision?: string;
    testValidation?: string;
    testValidationApprovalDate?: Date;
    exemptionNotes?: string;
    comments?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateProductTestingRequirementsRequestDto {
    productId: string;
    testMethod: string; // REQUIRED field from backend entity
    testDescription?: string;
    testSpecifications?: string;
    isRequired?: boolean;
    frequency?: string;
    testingOrganizationId?: string;
    uicRequired?: boolean;
    uicExemptReason?: string;
    uiCertExpiryDate?: Date;
    certificateValidationDate?: Date;
    testRevision?: string;
    testValidation?: string;
    testValidationApprovalDate?: Date;
    exemptionNotes?: string;
    comments?: string;
}

export interface UpdateProductTestingRequirementsRequestDto {
    testMethod?: string;
    testDescription?: string;
    testSpecifications?: string;
    isRequired?: boolean;
    frequency?: string;
    testingOrganizationId?: string;
    uicRequired?: boolean;
    uicExemptReason?: string;
    uiCertExpiryDate?: Date;
    certificateValidationDate?: Date;
    testRevision?: string;
    testValidation?: string;
    testValidationApprovalDate?: Date;
    exemptionNotes?: string;
    comments?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ProductTestingRequirementsService extends ApiService {
    protected get basePath(): string {
        return '/product-testing-requirements';
    }

    getByProductId(productId: string): Observable<ProductTestingRequirementsResponseDto[]> {
        const url = `${this.apiUrl}/products/${productId}/testing-requirements`;
        return this.http
            .get<{
                data: ProductTestingRequirementsResponseDto[];
                meta: any;
            }>(url)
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
