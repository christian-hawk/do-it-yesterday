import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export interface ProductSampleRequirementsResponseDto {
    id: string;
    productId: string;
    packageSize: string;
    soldBy?: string;
    comments?: string;
    qtyForFullTesting: string;
    qtyForIdTesting?: string;
    qtyForPackagingId?: string;
    qtyForLabTesting?: string;
    qtyForRetainsFull: string;
    qtyForRetainsId?: string;
    qtyForRetainsLab?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateProductSampleRequirementDto {
    packageSize: string;
    soldBy?: string;
    comments?: string;
    qtyForFullTesting: string;
    qtyForIdTesting?: string;
    qtyForPackagingId?: string;
    qtyForLabTesting?: string;
    qtyForRetainsFull: string;
    qtyForRetainsId?: string;
    qtyForRetainsLab?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ProductSampleRequirementsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<ProductSampleRequirementsResponseDto[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/sample-requirements`)
            .pipe(map((response) => response.data || response));
    }

    create(
        productId: string,
        data: CreateProductSampleRequirementDto,
    ): Observable<ProductSampleRequirementsResponseDto> {
        return this.http
            .post<any>(`${this.apiUrl}/${productId}/sample-requirements`, data)
            .pipe(map((response) => response.data || response));
    }

    update(
        productId: string,
        requirementId: string,
        data: Partial<CreateProductSampleRequirementDto>,
    ): Observable<ProductSampleRequirementsResponseDto> {
        return this.http
            .patch<any>(`${this.apiUrl}/${productId}/sample-requirements/${requirementId}`, data)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, requirementId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/sample-requirements/${requirementId}`);
    }

    getSampleRequestFormData(productIds: string[]): Observable<any> {
        return this.http.post(`${this.apiUrl}/sample-request-form/data`, { productIds });
    }

    generateSampleRequestPDF(productIds: string[]): Observable<Blob> {
        return this.http.post(`${this.apiUrl}/sample-request-form/generate-pdf`, { productIds }, {
            responseType: 'blob',
        });
    }
}
