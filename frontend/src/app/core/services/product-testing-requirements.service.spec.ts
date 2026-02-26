import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { ProductTestingRequirementsService, ProductTestingRequirementsResponseDto } from './product-testing-requirements.service';
import { APP_CONFIG } from '../../../environments/environment';

describe('ProductTestingRequirementsService - FPS Review Feature', () => {
    let service: ProductTestingRequirementsService;
    let httpMock: HttpTestingController;
    const apiUrl = APP_CONFIG.apiUrl;

    const mockRequirement: ProductTestingRequirementsResponseDto = {
        id: 'req-1',
        productId: 'prod-1',
        testMethod: 'WSM#4',
        testDescription: 'Appearance',
        testSpecifications: 'Viscous Liquid',
        testRevision: 'Rev 1.0',
        isRequired: true,
        uicRequired: false,
        status: 'Complete',
        isRelease: true,
        isFull: true,
        isConfirmatory: false,
        isIdentity: true,
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    const mockPendingRequirements: ProductTestingRequirementsResponseDto[] = [
        {
            ...mockRequirement,
            id: 'req-pending-1',
            status: 'Pending',
            matchedCompleteRequirementId: 'req-complete-1',
        },
        {
            ...mockRequirement,
            id: 'req-pending-2',
            testMethod: 'PF001_06_01',
            testDescription: 'pH',
            testSpecifications: '3.9 to 5.9',
            status: 'Pending',
            matchedCompleteRequirementId: undefined,
        },
    ];

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [HttpClientTestingModule],
            providers: [ProductTestingRequirementsService],
        });

        service = TestBed.inject(ProductTestingRequirementsService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('getPendingByProductId', () => {
        it('should fetch pending testing requirements for a product', () => {
            const productId = 'prod-1';

            service.getPendingByProductId(productId).subscribe((requirements) => {
                expect(requirements).toEqual(mockPendingRequirements);
                expect(requirements.length).toBe(2);
                expect(requirements[0].status).toBe('Pending');
                expect(requirements[1].status).toBe('Pending');
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending`);
            expect(req.request.method).toBe('GET');
            req.flush({ data: mockPendingRequirements, meta: {} });
        });

        it('should return empty array when no pending requirements exist', () => {
            const productId = 'prod-1';

            service.getPendingByProductId(productId).subscribe((requirements) => {
                expect(requirements).toEqual([]);
                expect(requirements.length).toBe(0);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending`);
            expect(req.request.method).toBe('GET');
            req.flush({ data: [], meta: {} });
        });

        it('should handle missing data property in response', () => {
            const productId = 'prod-1';

            service.getPendingByProductId(productId).subscribe((requirements) => {
                expect(requirements).toEqual([]);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending`);
            req.flush({ meta: {} } as any);
        });

        it('should handle HTTP error gracefully', () => {
            const productId = 'prod-1';

            service.getPendingByProductId(productId).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(404);
                },
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending`);
            req.flush('Product not found', { status: 404, statusText: 'Not Found' });
        });

        it('should include matched complete requirement IDs', () => {
            const productId = 'prod-1';

            service.getPendingByProductId(productId).subscribe((requirements) => {
                expect(requirements[0].matchedCompleteRequirementId).toBe('req-complete-1');
                expect(requirements[1].matchedCompleteRequirementId).toBeUndefined();
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending`);
            req.flush({ data: mockPendingRequirements, meta: {} });
        });
    });

    describe('getPendingCount', () => {
        it('should fetch count of pending requirements', () => {
            const productId = 'prod-1';

            service.getPendingCount(productId).subscribe((count) => {
                expect(count).toBe(5);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending/count`);
            expect(req.request.method).toBe('GET');
            req.flush({ data: { count: 5 } });
        });

        it('should return 0 when no pending requirements exist', () => {
            const productId = 'prod-1';

            service.getPendingCount(productId).subscribe((count) => {
                expect(count).toBe(0);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending/count`);
            req.flush({ data: { count: 0 } });
        });

        it('should handle missing count property', () => {
            const productId = 'prod-1';

            service.getPendingCount(productId).subscribe((count) => {
                expect(count).toBe(0);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending/count`);
            req.flush({ data: {} } as any);
        });

        it('should handle missing data property', () => {
            const productId = 'prod-1';

            service.getPendingCount(productId).subscribe((count) => {
                expect(count).toBe(0);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending/count`);
            req.flush({} as any);
        });

        it('should handle HTTP error', () => {
            const productId = 'prod-1';

            service.getPendingCount(productId).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(401);
                },
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending/count`);
            req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });
        });
    });

    describe('reviewPending', () => {
        const reviewPayload = {
            upserts: [
                {
                    id: 'req-pending-1',
                    testMethod: 'WSM#4',
                    testDescription: 'Appearance',
                    testSpecifications: 'Clear Liquid',
                    testRevision: 'Rev 1.0',
                    isRelease: true,
                    isFull: true,
                    isConfirmatory: false,
                    isIdentity: true,
                },
                {
                    testMethod: 'WSM#5',
                    testDescription: 'Color',
                    testSpecifications: 'Colorless',
                    testRevision: 'Rev 1.0',
                    isRelease: false,
                    isFull: true,
                    isConfirmatory: true,
                    isIdentity: false,
                },
            ],
            deletes: ['req-pending-2'],
            upgradeMajor: false,
            comment: 'Updated from FPS Rev 2.0',
        };

        it('should submit review with upserts and deletes', () => {
            const productId = 'prod-1';
            const mockResponse = { currentVersion: '1.6', success: true };

            service.reviewPending(productId, reviewPayload).subscribe((response) => {
                expect(response).toEqual(mockResponse);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual(reviewPayload);
            req.flush(mockResponse);
        });

        it('should handle major version upgrade', () => {
            const productId = 'prod-1';
            const majorPayload = { ...reviewPayload, upgradeMajor: true };
            const mockResponse = { currentVersion: '2.0', success: true };

            service.reviewPending(productId, majorPayload).subscribe((response) => {
                expect(response.currentVersion).toBe('2.0');
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.body.upgradeMajor).toBe(true);
            req.flush(mockResponse);
        });

        it('should handle minor version upgrade', () => {
            const productId = 'prod-1';
            const minorPayload = { ...reviewPayload, upgradeMajor: false };
            const mockResponse = { currentVersion: '1.6', success: true };

            service.reviewPending(productId, minorPayload).subscribe((response) => {
                expect(response.currentVersion).toBe('1.6');
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.body.upgradeMajor).toBe(false);
            req.flush(mockResponse);
        });

        it('should send comment in payload', () => {
            const productId = 'prod-1';

            service.reviewPending(productId, reviewPayload).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.body.comment).toBe('Updated from FPS Rev 2.0');
            req.flush({ success: true });
        });

        it('should handle empty upserts array', () => {
            const productId = 'prod-1';
            const emptyUpserts = { ...reviewPayload, upserts: [] };

            service.reviewPending(productId, emptyUpserts).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.body.upserts).toEqual([]);
            req.flush({ success: true });
        });

        it('should handle empty deletes array', () => {
            const productId = 'prod-1';
            const emptyDeletes = { ...reviewPayload, deletes: [] };

            service.reviewPending(productId, emptyDeletes).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.body.deletes).toEqual([]);
            req.flush({ success: true });
        });

        it('should handle HTTP error on review', () => {
            const productId = 'prod-1';

            service.reviewPending(productId, reviewPayload).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(400);
                },
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            req.flush('Validation failed', { status: 400, statusText: 'Bad Request' });
        });

        it('should include all flag values in upserts', () => {
            const productId = 'prod-1';

            service.reviewPending(productId, reviewPayload).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            const firstUpsert = req.request.body.upserts[0];

            expect(firstUpsert.isRelease).toBe(true);
            expect(firstUpsert.isFull).toBe(true);
            expect(firstUpsert.isConfirmatory).toBe(false);
            expect(firstUpsert.isIdentity).toBe(true);

            req.flush({ success: true });
        });
    });

    describe('rejectPending', () => {
        it('should reject all pending requirements', () => {
            const productId = 'prod-1';
            const payload = { comment: 'Incorrect data' };
            const mockResponse = { success: true, deletedCount: 3 };

            service.rejectPending(productId, payload).subscribe((response) => {
                expect(response.success).toBe(true);
                expect(response.deletedCount).toBe(3);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/reject-pending`);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual(payload);
            req.flush(mockResponse);
        });

        it('should handle rejection without comment', () => {
            const productId = 'prod-1';
            const payload = {};
            const mockResponse = { success: true, deletedCount: 2 };

            service.rejectPending(productId, payload).subscribe((response) => {
                expect(response.success).toBe(true);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/reject-pending`);
            expect(req.request.body).toEqual({});
            req.flush(mockResponse);
        });

        it('should handle case when no pending requirements to reject', () => {
            const productId = 'prod-1';
            const payload = {};
            const mockResponse = { success: true, deletedCount: 0 };

            service.rejectPending(productId, payload).subscribe((response) => {
                expect(response.deletedCount).toBe(0);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/reject-pending`);
            req.flush(mockResponse);
        });

        it('should handle HTTP error on rejection', () => {
            const productId = 'prod-1';
            const payload = {};

            service.rejectPending(productId, payload).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(404);
                },
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/reject-pending`);
            req.flush('Product not found', { status: 404, statusText: 'Not Found' });
        });
    });

    describe('Edge Cases', () => {
        it('should handle network timeout', () => {
            const productId = 'prod-1';

            service.getPendingCount(productId).subscribe({
                next: () => fail('should have failed'),
                error: (error) => {
                    expect(error.status).toBe(0);
                },
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending/count`);
            req.error(new ProgressEvent('timeout'), { status: 0, statusText: 'Unknown Error' });
        });

        it('should handle malformed response data', () => {
            const productId = 'prod-1';

            service.getPendingByProductId(productId).subscribe((requirements) => {
                // Should return empty array on malformed data
                expect(requirements).toEqual([]);
            });

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/pending`);
            req.flush(null as any);
        });

        it('should handle very large upserts payload', () => {
            const productId = 'prod-1';
            const largeUpserts = Array.from({ length: 50 }, (_, i) => ({
                testMethod: `WSM#${i}`,
                testDescription: `Test ${i}`,
                testSpecifications: `Spec ${i}`,
                testRevision: 'Rev 1.0',
                isRelease: true,
                isFull: true,
                isConfirmatory: false,
                isIdentity: false,
            }));

            const largePayload = {
                upserts: largeUpserts,
                deletes: [],
                upgradeMajor: false,
                comment: 'Bulk import',
            };

            service.reviewPending(productId, largePayload).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            expect(req.request.body.upserts.length).toBe(50);
            req.flush({ success: true });
        });

        it('should handle special characters in test methods', () => {
            const productId = 'prod-1';
            const specialCharPayload = {
                upserts: [
                    {
                        testMethod: 'WSM#4 (≥10µm)',
                        testDescription: 'Particulate Matter, Injections',
                        testSpecifications: '3.9 - 5.9 pH @ 25°C',
                        testRevision: 'Rev 1.0',
                        isRelease: true,
                        isFull: true,
                        isConfirmatory: false,
                        isIdentity: true,
                    },
                ],
                deletes: [],
                upgradeMajor: false,
                comment: 'Special chars test',
            };

            service.reviewPending(productId, specialCharPayload).subscribe();

            const req = httpMock.expectOne(`${apiUrl}/products/${productId}/testing-requirements/review`);
            const upsert = req.request.body.upserts[0];
            expect(upsert.testMethod).toContain('≥');
            expect(upsert.testMethod).toContain('µm');
            expect(upsert.testSpecifications).toContain('°C');
            req.flush({ success: true });
        });
    });
});
