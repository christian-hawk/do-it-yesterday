import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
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
    testingOrganizationDraft?: any;
    uicRequired: boolean;
    uicExemptReason?: string;
    uiCertExpiryDate?: Date;
    certificateValidationDate?: Date;
    testRevision?: string;
    isIdentity?: boolean;
    isConfirmatory?: boolean;
    isRelease?: boolean;
    isFull?: boolean;
    testValidation?: string;
    testValidationApprovalDate?: Date;
    exemptionNotes?: string;
    comments?: string;
    status?: string;
    extractionConfidence?: number;
    extractionNotes?: string;
    lastExtractedAt?: Date;
    extractedFromDocumentId?: string;
    matchedCompleteRequirementId?: string;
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
    isIdentity?: boolean;
    isConfirmatory?: boolean;
    isRelease?: boolean;
    isFull?: boolean;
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
    isIdentity?: boolean;
    isConfirmatory?: boolean;
    isRelease?: boolean;
    isFull?: boolean;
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
            .pipe(map((response) => response?.data || []));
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

    getPendingByProductId(productId: string): Observable<ProductTestingRequirementsResponseDto[]> {
        return this.http
            .get<{ data: ProductTestingRequirementsResponseDto[]; meta: any }>(
                `${this.apiUrl}/products/${productId}/testing-requirements/pending`,
            )
            .pipe(map((response) => response?.data || []));
    }

    getPendingCount(productId: string): Observable<number> {
        return this.http
            .get<{ data: { count: number } }>(
                `${this.apiUrl}/products/${productId}/testing-requirements/pending/count`,
            )
            .pipe(map((response) => response.data?.count || 0));
    }

    reviewPending(
        productId: string,
        payload: {
            upserts: Array<{
                id?: string;
                testMethod?: string;
                testDescription?: string;
                testSpecifications?: string;
                testRevision?: string;
                isIdentity?: boolean;
                isConfirmatory?: boolean;
                isRelease?: boolean;
                isFull?: boolean;
            }>;
            deletes: string[];
            upgradeMajor: boolean;
            comment: string;
        },
    ): Observable<any> {
        return this.http.post(`${this.apiUrl}/products/${productId}/testing-requirements/review`, payload);
    }

    rejectPending(
        productId: string,
        payload: { comment?: string },
    ): Observable<{ success: boolean; deletedCount: number }> {
        return this.http.post<{ success: boolean; deletedCount: number }>(
            `${this.apiUrl}/products/${productId}/testing-requirements/reject-pending`,
            payload,
        );
    }
}
