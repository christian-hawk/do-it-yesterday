import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, EMPTY } from 'rxjs';
import { map, shareReplay, switchMap, expand, reduce } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';
import { ApiService } from './api.service';
import { ProductResponseDto, CreateProductRequestDto, UpdateProductRequestDto } from '@qc/shared';
import { ResponsePaginatedWrapper } from '@/app/shared/dto';

type Product = ProductResponseDto;

@Injectable({
    providedIn: 'root',
})
export class ProductService extends ApiService {
    protected get basePath(): string {
        return '/products';
    }

    // Cache for individual products
    private productsCache = new Map<string, Observable<Product>>();

    private fetchAllPages<T>(url: string): Observable<T[]> {
        const getPage = (pageNumber: number): Observable<ResponsePaginatedWrapper<T>> => {
            const params = new HttpParams().set('page', pageNumber.toString()).set('limit', '100');
            return this.http.get<ResponsePaginatedWrapper<T>>(url, { params });
        };

        return getPage(1).pipe(
            expand((response) => {
                if (response.meta.currentPage < response.meta.totalPages) {
                    return getPage(response.meta.currentPage + 1);
                }
                return EMPTY;
            }),
            map((response) => response.data),
            reduce((acc, data) => acc.concat(data), [] as T[]),
        );
    }

    getAllProducts(): Observable<Product[]> {
        return this.fetchAllPages<Product>(this.productsApiUrl);
    }

    searchProducts(
        searchTerm: string = '',
        page: number = 1,
        limit: number = 50,
    ): Observable<{ items: Product[]; meta: any }> {
        const params = new HttpParams()
            .set('page', page.toString())
            .set('limit', limit.toString())
            .set('search', searchTerm);

        return this.http.get<ResponsePaginatedWrapper<Product>>(this.productsApiUrl, { params }).pipe(
            map((response) => ({
                items: response.data,
                meta: response.meta,
            })),
        );
    }

    getProduct(id: string): Observable<Product> {
        // Check if already cached
        if (this.productsCache.has(id)) {
            return this.productsCache.get(id)!;
        }

        const request$ = this.http.get<any>(`${this.productsApiUrl}/${id}`).pipe(
            map((response) => response.data || response),
            shareReplay(1),
        );

        // Cache the observable
        this.productsCache.set(id, request$);
        return request$;
    }

    createProduct(productData: CreateProductRequestDto): Observable<Product> {
        return this.http.post<any>(this.productsApiUrl, productData).pipe(map((response) => response.data));
    }

    updateProduct(id: string, productData: UpdateProductRequestDto): Observable<Product> {
        return this.http.patch<any>(`${this.productsApiUrl}/${id}`, productData).pipe(
            map((response) => response.data),
            switchMap((updatedProduct) => {
                // Clear cache for this product after update
                this.clearProductCache(id);
                return of(updatedProduct);
            }),
        );
    }

    deleteProduct(id: string): Observable<void> {
        return this.http.delete<void>(`${this.productsApiUrl}/${id}`).pipe(
            switchMap((result) => {
                // Clear cache for this product after deletion
                this.clearProductCache(id);
                return of(result);
            }),
        );
    }

    clearProductCache(id: string): void {
        this.productsCache.delete(id);
    }

    clearAllProductsCache(): void {
        this.productsCache.clear();
    }

    /**
     * Get all TESTER organizations for a specific product
     */
    async getTesterOrganizationsForProduct(productId: string): Promise<any[]> {
        const response = await this.http.get<any>(`${this.productsApiUrl}/${productId}/tester-organizations`).toPromise();
        return response.data || response;
    }

    private get productsApiUrl(): string {
        return `${this.apiUrl}/products`;
    }
}
