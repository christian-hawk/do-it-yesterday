import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export interface ProductProcessValidationsResponseDto {
    id: string;
    productId: string;
    protocolNumber?: string;
    reportNumber?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateProductProcessValidationDto {
    protocolNumber?: string;
    reportNumber?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ProductProcessValidationsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<ProductProcessValidationsResponseDto[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/process-validations`)
            .pipe(map((response) => response.data || response));
    }

    create(productId: string, data: CreateProductProcessValidationDto): Observable<ProductProcessValidationsResponseDto> {
        return this.http
            .post<any>(`${this.apiUrl}/${productId}/process-validations`, data)
            .pipe(map((response) => response.data || response));
    }

    update(
        productId: string,
        processValidationId: string,
        data: Partial<CreateProductProcessValidationDto>,
    ): Observable<ProductProcessValidationsResponseDto> {
        return this.http
            .patch<any>(`${this.apiUrl}/${productId}/process-validations/${processValidationId}`, data)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, processValidationId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/process-validations/${processValidationId}`);
    }
}
