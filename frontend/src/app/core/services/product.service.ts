import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, EMPTY } from 'rxjs';
import { map, shareReplay, switchMap, expand, reduce, delay } from 'rxjs/operators';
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
    private productsCache = new Map<string, Observable<Product>>()

    // Mock products for demo purposes
    private mockProducts: Product[] = [
        {
            id: 'prod-1',
            clientProductNumber: '100487',
            productName: 'Zepzelca Lurbinectedin for injection, 4mg per vial',
            din: '02520834',
            npn: undefined,
            fabricator: 'Fabricator and Primary Packager; Baxter Oncology, Germany',
            size: '30ml vial',
            dosageForm: 'Powder (Sterile) For IV injection, by infusion.',
            qtyForFullTest: '60 vials',
        } as Product,
        {
            id: 'prod-2',
            clientProductNumber: '100670',
            productName: 'Rylaze Asparaginase Erwinia chrysanthemi, Recombinant, 20mg/mL (10mg/0.5mL vial)',
            din: '02530406',
            npn: undefined,
            fabricator: 'Jazz Pharmaceuticals',
            size: '0.5mL vial',
            dosageForm: 'Solution for injection',
            qtyForFullTest: '10 vials',
        } as Product,
        {
            id: 'prod-3',
            clientProductNumber: '100123',
            productName: 'Deftlelio (defibrotide sodium) 200mg/2.5mL vial',
            din: '02485621',
            npn: undefined,
            fabricator: 'Gentium S.p.A., Italy',
            size: '2.5mL vial',
            dosageForm: 'Solution for infusion',
            qtyForFullTest: '20 vials',
        } as Product,
    ];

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
        // Return mock data for demo purposes
        const lowerSearch = searchTerm.toLowerCase();
        const filtered = this.mockProducts.filter(
            (product) =>
                product.productName.toLowerCase().includes(lowerSearch) ||
                product.clientProductNumber?.toLowerCase().includes(lowerSearch) ||
                product.din?.toLowerCase().includes(lowerSearch) ||
                product.npn?.toLowerCase().includes(lowerSearch),
        );

        return of({
            items: filtered,
            meta: {
                totalCount: filtered.length,
                totalPages: 1,
                currentPage: 1,
                limit: limit,
            },
        }).pipe(delay(300));
    }

    getProduct(id: string): Observable<Product> {
        // Return mock data for demo purposes
        const product = this.mockProducts.find((p) => p.id === id);
        if (product) {
            return of(product).pipe(delay(300));
        }
        
        // If not found in mock data, return empty
        return of({} as Product);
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

    private get productsApiUrl(): string {
        return `${this.apiUrl}/products`;
    }
}
