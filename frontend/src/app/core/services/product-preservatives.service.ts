import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export interface ProductPreservativesResponseDto {
    id: string;
    productId: string;
    name: string;
    concentration?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateProductPreservativeDto {
    name: string;
    concentration?: string;
}

@Injectable({
    providedIn: 'root',
})
export class ProductPreservativesService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<ProductPreservativesResponseDto[]> {
        return this.http.get<any>(`${this.apiUrl}/${productId}/preservatives`).pipe(map((response) => response.data || response));
    }

    create(productId: string, data: CreateProductPreservativeDto): Observable<ProductPreservativesResponseDto> {
        return this.http
            .post<any>(`${this.apiUrl}/${productId}/preservatives`, data)
            .pipe(map((response) => response.data || response));
    }

    update(
        productId: string,
        preservativeId: string,
        data: Partial<CreateProductPreservativeDto>,
    ): Observable<ProductPreservativesResponseDto> {
        return this.http
            .patch<any>(`${this.apiUrl}/${productId}/preservatives/${preservativeId}`, data)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, preservativeId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/preservatives/${preservativeId}`);
    }
}
