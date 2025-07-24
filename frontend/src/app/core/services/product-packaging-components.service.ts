import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export interface ProductPackagingComponent {
    id: string;
    productId: string;
    componentType: string;
    componentNumberCode: string;
    revision?: string;
    revisionDate?: Date;
    qaReviewDate?: Date;
    description?: string;
    upcGtin?: string;
    specificationId?: string;
    isCurrentVersion: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreatePackagingComponentRequest {
    productId: string;
    componentType: string;
    componentNumberCode: string;
    revision?: string;
    revisionDate?: string;
    qaReviewDate?: string;
    description?: string;
    upcGtin?: string;
    specificationId?: string;
    isCurrentVersion?: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class ProductPackagingComponentsService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/products`;

    getByProductId(productId: string): Observable<ProductPackagingComponent[]> {
        return this.http
            .get<any>(`${this.apiUrl}/${productId}/packaging-components`)
            .pipe(map((response) => response.data || response));
    }

    create(component: CreatePackagingComponentRequest): Observable<ProductPackagingComponent> {
        return this.http
            .post<any>(`${this.apiUrl}/${component.productId}/packaging-components`, component)
            .pipe(map((response) => response.data || response));
    }

    update(id: string, component: Partial<CreatePackagingComponentRequest>): Observable<ProductPackagingComponent> {
        return this.http
            .patch<any>(`${this.apiUrl}/${component.productId}/packaging-components/${id}`, component)
            .pipe(map((response) => response.data || response));
    }

    delete(productId: string, id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${productId}/packaging-components/${id}`);
    }
}
