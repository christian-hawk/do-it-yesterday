import { Injectable, inject } from '@angular/core';
import { Observable, BehaviorSubject, of } from 'rxjs';
import { map, tap, catchError, finalize, share } from 'rxjs/operators';
import { ClientRecordsService } from './client-records.service';
import { OrganizationService } from './organization.service';
import { ProductService } from './product.service';
import { ContactResponseDto, OrganizationResponseDto, ProductResponseDto } from '@qc/shared';

interface ContactsCacheEntry {
    data: { items: ContactResponseDto[]; meta: any };
    searchTerm: string;
    timestamp: number;
    page: number;
    limit: number;
}

interface OrganizationsCacheEntry {
    data: {
        items: OrganizationResponseDto[];
        meta: {
            totalCount: number;
            totalPages: number;
            currentPage: number;
            limit: number;
        };
    };
    searchTerm: string;
    timestamp: number;
    page: number;
    limit: number;
}

interface ProductsCacheEntry {
    data: {
        items: ProductResponseDto[];
        meta: {
            totalCount: number;
            totalPages: number;
            currentPage: number;
            limit: number;
        };
    };
    searchTerm: string;
    timestamp: number;
    page: number;
    limit: number;
}

// Type aliases for API response types
type ContactsSearchResult = { items: ContactResponseDto[]; meta: any };
type OrganizationsSearchResult = {
    items: OrganizationResponseDto[];
    meta: {
        totalCount: number;
        totalPages: number;
        currentPage: number;
        limit: number;
    };
};
type ProductsSearchResult = {
    items: ProductResponseDto[];
    meta: {
        totalCount: number;
        totalPages: number;
        currentPage: number;
        limit: number;
    };
};

@Injectable({
    providedIn: 'root',
})
export class EntityCacheService {
    private clientRecordsService = inject(ClientRecordsService);
    private organizationService = inject(OrganizationService);
    private productService = inject(ProductService);

    // Cache TTL in milliseconds (5 minutes)
    private readonly CACHE_TTL = 5 * 60 * 1000;

    // Cache storage
    private contactsCache = new Map<string, ContactsCacheEntry>();
    private organizationsCache = new Map<string, OrganizationsCacheEntry>();
    private productsCache = new Map<string, ProductsCacheEntry>();

    // Loading states to prevent duplicate requests
    private loadingContacts = new Map<string, Observable<ContactsSearchResult>>();
    private loadingOrganizations = new Map<string, Observable<OrganizationsSearchResult>>();
    private loadingProducts = new Map<string, Observable<ProductsSearchResult>>();

    // Generic ongoing requests tracker for any API call
    private ongoingRequests = new Map<string, Observable<any>>();

    // Generic cache for any data with TTL
    private genericCache = new Map<string, { data: any; timestamp: number; ttl: number }>();

    // Context tracking for cache invalidation
    private currentContext: string = '';

    /**
     * Set the current context (e.g., CIR record ID, edit mode)
     * Cache will be cleared when context changes
     */
    setContext(context: string): void {
        if (this.currentContext !== context) {
            this.clearAllCache();
            this.currentContext = context;
        }
    }

    /**
     * Generic method to handle request deduplication
     * Prevents multiple concurrent requests with the same key
     */
    getOrCreateRequest<T>(key: string, requestFactory: () => Observable<T>): Observable<T> {
        // Check if we're already loading this request
        if (this.ongoingRequests.has(key)) {
            console.log(`[EntityCache] Returning ongoing request for key "${key}"`);
            return this.ongoingRequests.get(key)!;
        }

        // Create the request
        console.log(`[EntityCache] Creating new request for key "${key}"`);
        const request$ = requestFactory().pipe(
            finalize(() => {
                // Remove from ongoing requests when done (success or error)
                this.ongoingRequests.delete(key);
            }),
            share(), // Share the observable to prevent multiple executions
        );

        // Store ongoing request to prevent duplicates
        this.ongoingRequests.set(key, request$);
        return request$;
    }

    /**
     * Generic cached request method with automatic deduplication
     * Combines caching and request deduplication
     */
    getCachedRequest<T>(key: string, requestFactory: () => Observable<T>, ttl: number = this.CACHE_TTL): Observable<T> {
        // Check cache first
        const cached = this.genericCache.get(key);
        if (cached && Date.now() - cached.timestamp < cached.ttl) {
            console.log(`[EntityCache] Returning cached data for key "${key}"`);
            return of(cached.data);
        }

        // Use request deduplication for API call
        return this.getOrCreateRequest(key, requestFactory).pipe(
            tap((result) => {
                // Cache the result
                this.genericCache.set(key, {
                    data: result,
                    timestamp: Date.now(),
                    ttl,
                });
                console.log(`[EntityCache] Cached data for key "${key}"`);
            }),
        );
    }

    /**
     * Get contacts with caching
     */
    getContacts(searchTerm: string = '', page: number = 1, limit: number = 100): Observable<ContactsSearchResult> {
        const cacheKey = this.getCacheKey(searchTerm, page, limit);

        // Check if we're already loading this request
        if (this.loadingContacts.has(cacheKey)) {
            console.log(`[EntityCache] Returning ongoing request for contacts "${searchTerm}"`);
            return this.loadingContacts.get(cacheKey)!;
        }

        // Check cache first
        const cached = this.contactsCache.get(cacheKey);
        if (cached && this.isCacheValidContacts(cached)) {
            console.log(`[EntityCache] Returning cached contacts for "${searchTerm}"`);
            return of(cached.data);
        }

        // Make API request
        console.log(`[EntityCache] Fetching contacts from API for "${searchTerm}"`);
        const request$ = this.clientRecordsService.searchContacts(searchTerm, page, limit).pipe(
            tap((result) => {
                // Cache the result
                this.contactsCache.set(cacheKey, {
                    data: result,
                    searchTerm,
                    timestamp: Date.now(),
                    page,
                    limit,
                });
                console.log(`[EntityCache] Cached ${result.items.length} contacts for "${searchTerm}"`);
            }),
            catchError((error) => {
                console.error('[EntityCache] Error fetching contacts:', error);
                throw error;
            }),
            finalize(() => {
                // Remove from loading map when done (success or error)
                this.loadingContacts.delete(cacheKey);
            }),
            share(), // Share the observable to prevent multiple executions
        );

        // Store loading observable to prevent duplicates
        this.loadingContacts.set(cacheKey, request$);
        return request$;
    }

    /**
     * Get organizations with caching
     */
    getOrganizations(
        searchTerm: string = '',
        page: number = 1,
        limit: number = 100,
    ): Observable<OrganizationsSearchResult> {
        const cacheKey = this.getCacheKey(searchTerm, page, limit);

        // Check if we're already loading this request
        if (this.loadingOrganizations.has(cacheKey)) {
            console.log(`[EntityCache] Returning ongoing request for organizations "${searchTerm}"`);
            return this.loadingOrganizations.get(cacheKey)!;
        }

        // Check cache first
        const cached = this.organizationsCache.get(cacheKey);
        if (cached && this.isCacheValidOrganizations(cached)) {
            console.log(`[EntityCache] Returning cached organizations for "${searchTerm}"`);
            return of(cached.data);
        }

        // Make API request
        console.log(`[EntityCache] Fetching organizations from API for "${searchTerm}"`);
        const request$ = this.organizationService.searchOrganizations(searchTerm, page, limit).pipe(
            tap((result) => {
                // Cache the result
                this.organizationsCache.set(cacheKey, {
                    data: result,
                    searchTerm,
                    timestamp: Date.now(),
                    page,
                    limit,
                });
                console.log(`[EntityCache] Cached ${result.items.length} organizations for "${searchTerm}"`);
            }),
            catchError((error) => {
                console.error('[EntityCache] Error fetching organizations:', error);
                throw error;
            }),
            finalize(() => {
                // Remove from loading map when done (success or error)
                this.loadingOrganizations.delete(cacheKey);
            }),
            share(), // Share the observable to prevent multiple executions
        );

        // Store loading observable to prevent duplicates
        this.loadingOrganizations.set(cacheKey, request$);
        return request$;
    }

    /**
     * Get products with caching
     */
    getProducts(searchTerm: string = '', page: number = 1, limit: number = 100): Observable<ProductsSearchResult> {
        const cacheKey = this.getCacheKey(searchTerm, page, limit);

        // Check if we're already loading this request
        if (this.loadingProducts.has(cacheKey)) {
            console.log(`[EntityCache] Returning ongoing request for products "${searchTerm}"`);
            return this.loadingProducts.get(cacheKey)!;
        }

        // Check cache first
        const cached = this.productsCache.get(cacheKey);
        if (cached && this.isCacheValidProducts(cached)) {
            console.log(`[EntityCache] Returning cached products for "${searchTerm}"`);
            return of(cached.data);
        }

        // Make API request
        console.log(`[EntityCache] Fetching products from API for "${searchTerm}"`);
        const request$ = this.productService.searchProducts(searchTerm, page, limit).pipe(
            tap((result) => {
                // Cache the result
                this.productsCache.set(cacheKey, {
                    data: result,
                    searchTerm,
                    timestamp: Date.now(),
                    page,
                    limit,
                });
                console.log(`[EntityCache] Cached ${result.items.length} products for "${searchTerm}"`);
            }),
            catchError((error) => {
                console.error('[EntityCache] Error fetching products:', error);
                throw error;
            }),
            finalize(() => {
                // Remove from loading map when done (success or error)
                this.loadingProducts.delete(cacheKey);
            }),
            share(), // Share the observable to prevent multiple executions
        );

        // Store loading observable to prevent duplicates
        this.loadingProducts.set(cacheKey, request$);
        return request$;
    }

    /**
     * Clear all cache
     */
    clearAllCache(): void {
        console.log('[EntityCache] Clearing all cache');
        this.contactsCache.clear();
        this.organizationsCache.clear();
        this.productsCache.clear();
        this.loadingContacts.clear();
        this.loadingOrganizations.clear();
        this.loadingProducts.clear();
        this.ongoingRequests.clear();
        this.genericCache.clear();
    }

    /**
     * Clear specific entity cache
     */
    clearContactsCache(): void {
        console.log('[EntityCache] Clearing contacts cache');
        this.contactsCache.clear();
        this.loadingContacts.clear();
    }

    clearOrganizationsCache(): void {
        console.log('[EntityCache] Clearing organizations cache');
        this.organizationsCache.clear();
        this.loadingOrganizations.clear();
    }

    /**
     * Invalidate cache when new entities are created/updated
     */
    invalidateContactsCache(): void {
        this.clearContactsCache();
    }

    invalidateOrganizationsCache(): void {
        this.clearOrganizationsCache();
    }

    clearProductsCache(): void {
        console.log('[EntityCache] Clearing products cache');
        this.productsCache.clear();
        this.loadingProducts.clear();
    }

    invalidateProductsCache(): void {
        this.clearProductsCache();
    }

    /**
     * Clear all ongoing requests
     */
    clearOngoingRequests(): void {
        console.log('[EntityCache] Clearing ongoing requests');
        this.ongoingRequests.clear();
    }

    /**
     * Clear generic cache
     */
    clearGenericCache(): void {
        console.log('[EntityCache] Clearing generic cache');
        this.genericCache.clear();
    }

    /**
     * Invalidate specific cache entry
     */
    invalidateCacheEntry(key: string): void {
        console.log(`[EntityCache] Invalidating cache entry for key "${key}"`);
        this.genericCache.delete(key);
    }

    private getCacheKey(searchTerm: string, page: number, limit: number): string {
        return `${searchTerm}|${page}|${limit}`;
    }

    /**
     * Generate cache key for entity by ID
     */
    getEntityCacheKey(entityType: string, id: string): string {
        return `${entityType}:${id}`;
    }

    /**
     * Generate cache key for search operations
     */
    getSearchCacheKey(entityType: string, searchTerm: string = '', page: number = 1, limit: number = 100): string {
        return `${entityType}:search:${searchTerm}|${page}|${limit}`;
    }

    /**
     * Generate cache key for relation operations
     */
    getRelationCacheKey(parentType: string, parentId: string, relationType: string): string {
        return `${parentType}:${parentId}:${relationType}`;
    }

    private isCacheValidContacts(cacheEntry: ContactsCacheEntry): boolean {
        return Date.now() - cacheEntry.timestamp < this.CACHE_TTL;
    }

    private isCacheValidOrganizations(cacheEntry: OrganizationsCacheEntry): boolean {
        return Date.now() - cacheEntry.timestamp < this.CACHE_TTL;
    }

    private isCacheValidProducts(cacheEntry: ProductsCacheEntry): boolean {
        return Date.now() - cacheEntry.timestamp < this.CACHE_TTL;
    }
}
