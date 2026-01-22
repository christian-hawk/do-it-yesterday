import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, shareReplay, catchError, tap } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';
import { ValidationSummary, CanAcceptResponse, CanExportResponse } from '../interfaces/validation.interface';

@Injectable({
    providedIn: 'root',
})
export class ValidationService {
    private http = inject(HttpClient);
    private apiUrl = `${APP_CONFIG.apiUrl}/shipments`;

    // Cache to store validation summaries with timestamps
    private cache = new Map<string, { data: ValidationSummary; timestamp: number }>();
    private readonly CACHE_TTL_MS = 30 * 1000; // 30 seconds cache

    // In-flight request tracking to prevent duplicate simultaneous requests
    private inFlightRequests = new Map<string, Observable<ValidationSummary>>();

    /**
     * Get validation summary for a specific document (with caching and deduplication)
     */
    getDocumentValidationSummary(shipmentId: string, documentId: string): Observable<ValidationSummary> {
        const cacheKey = `doc-${shipmentId}-${documentId}`;

        // Check cache first
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
            console.log(`[ValidationService] Using cached validation summary for document ${documentId}`);
            return of(cached.data);
        }

        // Check if request is already in-flight
        const inFlight = this.inFlightRequests.get(cacheKey);
        if (inFlight) {
            console.log(`[ValidationService] Reusing in-flight request for document ${documentId}`);
            return inFlight;
        }

        // Make new request
        console.log(`[ValidationService] Fetching validation summary for document ${documentId}`);
        const request$ = this.http.get<{ data: ValidationSummary }>(`${this.apiUrl}/${shipmentId}/documents/${documentId}/validation-summary`)
            .pipe(
                map(response => response.data),
                tap(data => {
                    // Store in cache
                    this.cache.set(cacheKey, { data, timestamp: Date.now() });
                    // Remove from in-flight
                    this.inFlightRequests.delete(cacheKey);
                }),
                catchError(error => {
                    // Remove from in-flight on error
                    this.inFlightRequests.delete(cacheKey);

                    // If 429 rate limit, return cached data if available (even if expired)
                    if (error.status === 429 && cached) {
                        console.warn(`[ValidationService] Rate limited, using stale cache for document ${documentId}`);
                        return of(cached.data);
                    }

                    throw error;
                }),
                shareReplay(1) // Share the response with all subscribers
            );

        // Store in-flight request
        this.inFlightRequests.set(cacheKey, request$);

        return request$;
    }

    /**
     * Get validation summary for entire shipment (all documents) (with caching and deduplication)
     */
    getShipmentValidationSummary(shipmentId: string): Observable<ValidationSummary> {
        const cacheKey = `shipment-${shipmentId}`;

        // Check cache first
        const cached = this.cache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
            console.log(`[ValidationService] Using cached validation summary for shipment ${shipmentId}`);
            return of(cached.data);
        }

        // Check if request is already in-flight
        const inFlight = this.inFlightRequests.get(cacheKey);
        if (inFlight) {
            console.log(`[ValidationService] Reusing in-flight request for shipment ${shipmentId}`);
            return inFlight;
        }

        // Make new request
        console.log(`[ValidationService] Fetching validation summary for shipment ${shipmentId}`);
        const request$ = this.http.get<{ data: ValidationSummary }>(`${this.apiUrl}/${shipmentId}/validation-summary`)
            .pipe(
                map(response => response.data),
                tap(data => {
                    // Store in cache
                    this.cache.set(cacheKey, { data, timestamp: Date.now() });
                    // Remove from in-flight
                    this.inFlightRequests.delete(cacheKey);
                }),
                catchError(error => {
                    // Remove from in-flight on error
                    this.inFlightRequests.delete(cacheKey);

                    // If 429 rate limit, return cached data if available (even if expired)
                    if (error.status === 429 && cached) {
                        console.warn(`[ValidationService] Rate limited, using stale cache for shipment ${shipmentId}`);
                        return of(cached.data);
                    }

                    throw error;
                }),
                shareReplay(1)
            );

        // Store in-flight request
        this.inFlightRequests.set(cacheKey, request$);

        return request$;
    }

    /**
     * Clear cache for a specific document (call after validation changes)
     */
    clearDocumentCache(shipmentId: string, documentId: string): void {
        const cacheKey = `doc-${shipmentId}-${documentId}`;
        this.cache.delete(cacheKey);
        this.inFlightRequests.delete(cacheKey); // Also clear in-flight request to force fresh fetch
        console.log(`[ValidationService] Cleared cache and in-flight request for document ${documentId}`);
    }

    /**
     * Clear cache for entire shipment (call after bulk changes)
     */
    clearShipmentCache(shipmentId: string): void {
        const cacheKey = `shipment-${shipmentId}`;
        this.cache.delete(cacheKey);
        this.inFlightRequests.delete(cacheKey); // Also clear in-flight request to force fresh fetch
        console.log(`[ValidationService] Cleared cache and in-flight request for shipment ${shipmentId}`);
    }

    /**
     * Clear all cached validation data
     */
    clearAllCache(): void {
        this.cache.clear();
        this.inFlightRequests.clear(); // Also clear all in-flight requests
        console.log(`[ValidationService] Cleared all validation cache and in-flight requests`);
    }

    /**
     * Manually trigger validation for a document
     */
    validateDocument(shipmentId: string, documentId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/${shipmentId}/documents/${documentId}/validate`, {});
    }

    validateShipment(shipmentId: string): Observable<any> {
        return this.http.post(`${this.apiUrl}/${shipmentId}/validate`, {});
    }

    /**
     * Check if document can be accepted (no blocking validation errors)
     */
    canAcceptDocument(shipmentId: string, documentId: string): Observable<CanAcceptResponse> {
        return this.http.get<{ data: CanAcceptResponse }>(`${this.apiUrl}/${shipmentId}/documents/${documentId}/can-accept`)
            .pipe(map(response => response.data));
    }

    /**
     * Check if shipment can be exported (no blocking validation errors)
     */
    canExportShipment(shipmentId: string): Observable<CanExportResponse> {
        return this.http.get<{ data: CanExportResponse }>(`${this.apiUrl}/${shipmentId}/can-export`)
            .pipe(map(response => response.data));
    }
}
