import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProductService } from './product.service';
import { environment } from '../../../environments/environment';

describe('ProductService - FPS Review Feature', () => {
    let service: ProductService;
    let httpMock: HttpTestingController;
    const apiUrl = environment.apiUrl;

    const mockFPSDocument = {
        id: 'fps-1',
        productId: 'prod-1',
        documentTitle: 'Finished Product Specification',
        documentVersion: 'Rev 2.0',
        documentNumber: 'FPS-001-2025',
        status: 'COMPLETED',
        createdAt: new Date('2025-01-15T10:00:00Z'),
        updatedAt: new Date('2025-01-15T10:00:00Z'),
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [HttpClientTestingModule],
            providers: [ProductService],
        });

        service = TestBed.inject(ProductService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('getLatestFPSDocument', () => {
        it('should fetch latest FPS document for a product', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document).toEqual(mockFPSDocument);
                expect(document.documentTitle).toBe('Finished Product Specification');
                expect(document.documentVersion).toBe('Rev 2.0');
                expect(document.documentNumber).toBe('FPS-001-2025');
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            expect(req.request.method).toBe('GET');
            req.flush({ data: mockFPSDocument });
        });

        it('should return null when no FPS document exists', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document).toBeNull();
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: null });
        });

        it('should handle response without data wrapper', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document).toEqual(mockFPSDocument);
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            // Simulating response without 'data' wrapper
            req.flush(mockFPSDocument);
        });

        it('should handle missing response data', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document).toBeNull();
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush(null as any);
        });

        it('should handle HTTP 404 error when product not found', () => {
            const productId = 'non-existent';

            service.getLatestFPSDocument(productId).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(404);
                },
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush('Product not found', { status: 404, statusText: 'Not Found' });
        });

        it('should handle HTTP 401 error when unauthorized', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(401);
                },
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
        });

        it('should return document with COMPLETED status', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document.status).toBe('COMPLETED');
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: mockFPSDocument });
        });

        it('should return document with FAILED status (stuck document)', () => {
            const productId = 'prod-1';
            const failedDocument = { ...mockFPSDocument, status: 'FAILED' };

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document.status).toBe('FAILED');
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: failedDocument });
        });

        it('should return document with RUNNING status', () => {
            const productId = 'prod-1';
            const runningDocument = { ...mockFPSDocument, status: 'RUNNING' };

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document.status).toBe('RUNNING');
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: runningDocument });
        });

        it('should handle document without metadata fields', () => {
            const productId = 'prod-1';
            const minimalDocument = {
                id: 'fps-1',
                productId: 'prod-1',
                status: 'COMPLETED',
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document.id).toBe('fps-1');
                expect(document.documentTitle).toBeUndefined();
                expect(document.documentVersion).toBeUndefined();
                expect(document.documentNumber).toBeUndefined();
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: minimalDocument });
        });

        it('should handle document with all metadata fields populated', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document.documentTitle).toBeTruthy();
                expect(document.documentVersion).toBeTruthy();
                expect(document.documentNumber).toBeTruthy();
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: mockFPSDocument });
        });

        it('should handle network timeout', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(0);
                },
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.error(new ProgressEvent('timeout'), { status: 0, statusText: 'Unknown Error' });
        });

        it('should handle malformed JSON response', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                // Should return null for malformed response
                expect(document).toBeNull();
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({} as any);
        });

        it('should handle multiple sequential requests for same product', () => {
            const productId = 'prod-1';

            // First request
            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document).toEqual(mockFPSDocument);
            });

            let req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: mockFPSDocument });

            // Second request (should make new HTTP call, not cached)
            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document).toEqual(mockFPSDocument);
            });

            req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: mockFPSDocument });
        });

        it('should handle requests for different products independently', () => {
            const productId1 = 'prod-1';
            const productId2 = 'prod-2';

            const doc1 = { ...mockFPSDocument, id: 'fps-1', productId: 'prod-1' };
            const doc2 = { ...mockFPSDocument, id: 'fps-2', productId: 'prod-2' };

            service.getLatestFPSDocument(productId1).subscribe((document) => {
                expect(document.productId).toBe('prod-1');
            });

            service.getLatestFPSDocument(productId2).subscribe((document) => {
                expect(document.productId).toBe('prod-2');
            });

            const req1 = httpMock.expectOne(
                `${apiUrl}/products/${productId1}/finished-product-specification-document`,
            );
            req1.flush({ data: doc1 });

            const req2 = httpMock.expectOne(
                `${apiUrl}/products/${productId2}/finished-product-specification-document`,
            );
            req2.flush({ data: doc2 });
        });

        it('should preserve date fields in response', () => {
            const productId = 'prod-1';

            service.getLatestFPSDocument(productId).subscribe((document) => {
                expect(document.createdAt).toBeTruthy();
                expect(document.updatedAt).toBeTruthy();
            });

            const req = httpMock.expectOne(
                `${apiUrl}/products/${productId}/finished-product-specification-document`,
            );
            req.flush({ data: mockFPSDocument });
        });
    });
});
