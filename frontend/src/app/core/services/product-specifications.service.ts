import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export interface ProductSpecification {
    id: string;
    productId: string;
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
    regulatoryReviewRequired: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateSpecificationRequest {
    productId: string;
    specificationType: string;
    documentNumber: string;
    revision?: string;
    revisionDate?: string;
    effectiveDate?: string;
    description?: string;
    relatedSpecQty?: string;
    isMaster?: boolean;
    filePathOrReference?: string;
    isCurrentVersion?: boolean;
    sourceOrganizationId?: string;
    regulatoryReviewRequired?: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class ProductSpecificationsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;
    private specificationsApiUrl = `${APP_CONFIG.apiUrl}/specifications`;

    getByProductId(productId: string): Observable<ProductSpecification[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/specifications`)
            .pipe(map((response) => response.data || response));
    }

    create(specification: CreateSpecificationRequest): Observable<ProductSpecification> {
        return this.http
            .post<any>(`${this.apiUrl}/${specification.productId}/specifications`, specification)
            .pipe(map((response) => response.data || response));
    }

    update(id: string, specification: Partial<CreateSpecificationRequest>): Observable<ProductSpecification> {
        return this.http
            .patch<any>(`${this.apiUrl}/${specification.productId}/specifications/${id}`, specification)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/specifications/${id}`);
    }

    getDownloadUrl(specificationId: string): Observable<{ url: string; filename: string; expiresIn: number }> {
        type DownloadUrlResponse = { url: string; filename: string; expiresIn: number };
        return this.http
            .get<DownloadUrlResponse | { data: DownloadUrlResponse }>(`${this.specificationsApiUrl}/${specificationId}/download-url`)
            .pipe(map((response) => ('data' in response ? response.data : response)));
    }
}
