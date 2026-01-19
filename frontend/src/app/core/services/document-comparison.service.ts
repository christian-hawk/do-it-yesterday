import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiService } from './api.service';

export interface DocumentComparisonQueryDto {
    page?: number;
    limit?: number;
    ids?: string[];
    specificationType?: string;
    productId?: string;
    organizationId?: string;
    search?: string;
    hasFilePath?: boolean;
}

export interface DocumentComparisonResponseDto {
    id: string;
    productId: string;
    productName: string;
    clientProductNumber?: string;
    specificationType: string;
    documentNumber: string;
    revision?: string;
    revisionDate?: Date;
    effectiveDate?: Date;
    description?: string;
    relatedSpecQty?: string;
    isMaster?: boolean;
    filePathOrReference?: string;
    isCurrentVersion: boolean;
    sourceOrganizationId?: string;
    sourceOrganizationName?: string;
    regulatoryReviewRequired: boolean;
    organizationNames: string[];
    createdAt: Date;
    updatedAt: Date;
}

export interface PaginatedDocumentComparisonResponse {
    items: DocumentComparisonResponseDto[];
    meta: {
        totalCount: number;
        totalPages: number;
        currentPage: number;
        limit: number;
    };
}

export interface FieldComparison {
    field: string;
    doc1Value: any;
    doc2Value: any;
    status: 'identical' | 'different' | 'missing_in_doc1' | 'missing_in_doc2';
    difference?: string;
}

export interface ComparisonResult {
    fieldComparisons: FieldComparison[];
    aiSummary: string;
    keyDifferences: string[];
    recommendations: string[];
}

@Injectable({
    providedIn: 'root',
})
export class DocumentComparisonService extends ApiService {
    protected get basePath(): string {
        return '/documents';
    }

    getDocuments(query: DocumentComparisonQueryDto): Observable<PaginatedDocumentComparisonResponse> {
        const params: Record<string, any> = {};

        if (query.page !== undefined) params['page'] = query.page.toString();
        if (query.limit !== undefined) params['limit'] = query.limit.toString();
        if (query.ids && query.ids.length > 0) params['ids'] = query.ids.join(',');
        if (query.specificationType) params['specificationType'] = query.specificationType;
        if (query.productId) params['productId'] = query.productId;
        if (query.organizationId) params['organizationId'] = query.organizationId;
        if (query.search) params['search'] = query.search;
        if (query.hasFilePath !== undefined && query.hasFilePath !== null) params['hasFilePath'] = query.hasFilePath.toString();

        return this.getPaginated<DocumentComparisonResponseDto>('comparison', params).pipe(
            map((response) => ({
                items: response.data,
                meta: response.meta,
            })),
        );
    }

    compareDocuments(documentIds: string[]): Observable<ComparisonResult> {
        return this.post<ComparisonResult>('compare', { documentIds }).pipe(
            map((response) => response.data)
        );
    }
}

