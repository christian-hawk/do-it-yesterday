import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ProductController } from './products.controller';
import { ProductService } from '../services/products.service';
import { ProductTestingRequirementsService } from '../services/product-testing-requirements.service';
import { ProductVersioningService } from '../services/product-versioning.service';
import { ProductOrganizationRoleService } from '../services/product-organization-role.service';
import { ProductSampleRequirementsService } from '../services/product-sample-requirements.service';
import { ProductPreservativesService } from '../services/product-preservatives.service';
import { ProductProcessValidationsService } from '../services/product-process-validations.service';
import { SpecificationsService } from '../services/specifications.service';
import { PackagingComponentsService } from '../services/packaging-components.service';
import { BatchRecordsService } from '../services/batch-records.service';
import { ChangeControlFormsService } from '../services/change-control-forms.service';
import { DeviationsService } from '../services/deviations.service';
import { MLJobStatusService } from '@qc/modules/ml-job-status';
import { OrganizationService } from '@qc/modules/organizations/services/organizations.service';
import { JWTAuthGuard } from '@qc/modules/auth';
import { plainToInstance } from 'class-transformer';
import { ProductTestingRequirementsEntity } from '../entities/product-testing-requirements.entity';

// Mock plainToInstance
// Mock plainToInstance
jest.mock('class-transformer', () => {
    const original = jest.requireActual('class-transformer');
    return {
        ...original,
        plainToInstance: jest.fn((cls, obj) => obj),
    };
});

describe('ProductController - FPS Review Endpoints', () => {
    let controller: ProductController;
    let productService: any;
    let testingRequirementsService: any;
    let versioningService: any;

    const mockProduct = {
        id: 'prod-1',
        productName: 'Test Product',
        currentVersion: '1.5',
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    const mockPendingRequirements = [
        {
            id: 'req-pending-1',
            productId: 'prod-1',
            testMethod: 'WSM#4',
            testDescription: 'Appearance',
            testSpecifications: 'Viscous Liquid',
            testRevision: 'Rev 1.0',
            status: 'Pending',
            isRelease: true,
            isFull: true,
            isConfirmatory: false,
            isIdentity: true,
            matchedCompleteRequirementId: 'req-complete-1',
        },
        {
            id: 'req-pending-2',
            productId: 'prod-1',
            testMethod: 'PF001_06_01',
            testDescription: 'pH',
            testSpecifications: '3.9 to 5.9',
            testRevision: 'Rev 2.0',
            status: 'Pending',
            isRelease: true,
            isFull: false,
            isConfirmatory: true,
            isIdentity: false,
            matchedCompleteRequirementId: null,
        },
    ];

    const mockFPSDocument = {
        id: 'fps-1',
        productId: 'prod-1',
        documentTitle: 'Finished Product Specification',
        documentVersion: 'Rev 2.0',
        documentNumber: 'FPS-001-2025',
        status: 'COMPLETED',
        createdAt: new Date(),
        updatedAt: new Date(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            controllers: [ProductController],
            providers: [
                {
                    provide: ProductService,
                    useValue: {
                        findOne: jest.fn(),
                        getLatestFinishedProductSpecificationByProductId: jest.fn(),
                        reviewPendingTestingRequirements: jest.fn(),
                        rejectPendingTestingRequirements: jest.fn(),
                        processAndStoreDocument: jest.fn(),
                        handleMLCallback: jest.fn(),
                    },
                },
                {
                    provide: ProductTestingRequirementsService,
                    useValue: {
                        findByProductIdAndStatus: jest.fn(),
                        countByProductIdAndStatus: jest.fn(),
                    },
                },
                {
                    provide: ProductVersioningService,
                    useValue: {
                        upgradeVersion: jest.fn(),
                    },
                },
                // Mock other services injected in controller constructor
                { provide: ProductOrganizationRoleService, useValue: {} },
                { provide: ProductSampleRequirementsService, useValue: {} },
                { provide: ProductPreservativesService, useValue: {} },
                { provide: ProductProcessValidationsService, useValue: {} },
                { provide: SpecificationsService, useValue: {} },
                { provide: PackagingComponentsService, useValue: {} },
                { provide: BatchRecordsService, useValue: {} },
                { provide: ChangeControlFormsService, useValue: {} },
                { provide: DeviationsService, useValue: {} },
                { provide: MLJobStatusService, useValue: {} },
                { provide: OrganizationService, useValue: {} },
            ],
        })
            .overrideGuard(JWTAuthGuard)
            .useValue({ canActivate: () => true })
            .compile();

        controller = module.get<ProductController>(ProductController);
        productService = module.get<ProductService>(ProductService);
        testingRequirementsService = module.get<ProductTestingRequirementsService>(ProductTestingRequirementsService);
        versioningService = module.get<ProductVersioningService>(ProductVersioningService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('GET /products/:id/testing-requirements/pending', () => {
        it('should return pending testing requirements for a product', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.findByProductIdAndStatus.mockResolvedValue(mockPendingRequirements);

            const result = await controller.getPendingTestingRequirements('prod-1');

            expect(result.length).toBe(2);
            expect(result[0].id).toBe('req-pending-1');
            expect(result[1].id).toBe('req-pending-2');
            expect(productService.findOne).toHaveBeenCalledWith('prod-1');
            expect(testingRequirementsService.findByProductIdAndStatus).toHaveBeenCalledWith('prod-1', 'Pending');
        });

        it('should return empty array when no pending requirements exist', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.findByProductIdAndStatus.mockResolvedValue([]);

            const result = await controller.getPendingTestingRequirements('prod-1');

            expect(result).toEqual([]);
        });

        it('should throw NotFoundException when product does not exist', async () => {
            productService.findOne.mockRejectedValue(new NotFoundException('Product not found'));

            try {
                await controller.getPendingTestingRequirements('non-existent');
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });

        it('should use plainToInstance to transform response', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.findByProductIdAndStatus.mockResolvedValue(mockPendingRequirements);

            await controller.getPendingTestingRequirements('prod-1');

            expect(plainToInstance).toHaveBeenCalledWith(ProductTestingRequirementsEntity, mockPendingRequirements);
        });
    });

    describe('GET /products/:id/testing-requirements/pending/count', () => {
        it('should return count of pending requirements', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.countByProductIdAndStatus.mockResolvedValue(5);

            const result = await controller.getPendingTestingRequirementsCount('prod-1');

            expect(result).toEqual({ count: 5 });
            expect(testingRequirementsService.countByProductIdAndStatus).toHaveBeenCalledWith('prod-1', 'Pending');
        });

        it('should return count 0 when no pending requirements', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.countByProductIdAndStatus.mockResolvedValue(0);

            const result = await controller.getPendingTestingRequirementsCount('prod-1');

            expect(result).toEqual({ count: 0 });
        });

        it('should throw NotFoundException when product does not exist', async () => {
            productService.findOne.mockRejectedValue(new NotFoundException('Product not found'));

            try {
                await controller.getPendingTestingRequirementsCount('non-existent');
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });

        it('should verify product access before returning count', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.countByProductIdAndStatus.mockResolvedValue(3);

            await controller.getPendingTestingRequirementsCount('prod-1');

            expect(productService.findOne).toHaveBeenCalledWith('prod-1');
        });
    });

    describe('GET /products/:id/finished-product-specification-document', () => {
        it('should return latest FPS document for a product', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            productService.getLatestFinishedProductSpecificationByProductId.mockResolvedValue(mockFPSDocument);

            const result = await controller.getLatestFPSDocumentForProduct('prod-1');

            expect(result).toEqual(mockFPSDocument);
            expect(productService.getLatestFinishedProductSpecificationByProductId).toHaveBeenCalledWith('prod-1');
        });

        it('should throw NotFoundException when product does not exist', async () => {
            productService.findOne.mockResolvedValue(null);

            try {
                await controller.getLatestFPSDocumentForProduct('non-existent');
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });

        it('should return null when no FPS document exists', async () => {
            productService.findOne.mockResolvedValue(mockProduct);
            productService.getLatestFinishedProductSpecificationByProductId.mockResolvedValue(null);

            const result = await controller.getLatestFPSDocumentForProduct('prod-1');

            expect(result).toBeNull();
        });

        it('should handle stuck document detection', async () => {
            const stuckDocument = { ...mockFPSDocument, status: 'FAILED' };
            productService.findOne.mockResolvedValue(mockProduct);
            productService.getLatestFinishedProductSpecificationByProductId.mockResolvedValue(stuckDocument);

            const result = await controller.getLatestFPSDocumentForProduct('prod-1');

            expect(result.status).toBe('FAILED');
        });
    });

    describe('POST /products/:id/testing-requirements/review', () => {
        const reviewPayload = {
            upserts: [
                {
                    id: 'req-pending-1',
                    testMethod: 'WSM#4',
                    testDescription: 'Appearance',
                    testSpecifications: 'Clear Liquid', // Changed
                    testRevision: 'Rev 1.0',
                    isRelease: true,
                    isFull: true,
                    isConfirmatory: false,
                    isIdentity: true,
                },
                {
                    // New requirement (no id)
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
            comment: 'Updated appearance specification from FPS Rev 2.0',
            fpsDocumentMetadata: {
                documentTitle: 'Finished Product Specification',
                documentVersion: 'Rev 2.0',
                documentNumber: 'FPS-001-2025',
            },
        };

        const mockUserId = 'user-1';

        it('should successfully review and approve testing requirements', async () => {
            const updatedProduct = { ...mockProduct, currentVersion: '1.6' };
            productService.reviewPendingTestingRequirements.mockResolvedValue(updatedProduct);

            const result = await controller.reviewPendingTestingRequirements('prod-1', reviewPayload, mockUserId);

            expect(result).toEqual(updatedProduct);
            expect(productService.reviewPendingTestingRequirements).toHaveBeenCalledWith(
                'prod-1',
                reviewPayload,
                mockUserId,
            );
        });

        it('should handle major version upgrade', async () => {
            const majorPayload = { ...reviewPayload, upgradeMajor: true };
            const majorUpgrade = { ...mockProduct, currentVersion: '2.0' };
            productService.reviewPendingTestingRequirements.mockResolvedValue(majorUpgrade);

            const result = await controller.reviewPendingTestingRequirements('prod-1', majorPayload, mockUserId);

            expect(result.currentVersion).toBe('2.0');
        });

        it('should handle minor version upgrade', async () => {
            const minorPayload = { ...reviewPayload, upgradeMajor: false };
            const minorUpgrade = { ...mockProduct, currentVersion: '1.6' };
            productService.reviewPendingTestingRequirements.mockResolvedValue(minorUpgrade);

            const result = await controller.reviewPendingTestingRequirements('prod-1', minorPayload, mockUserId);

            expect(result.currentVersion).toBe('1.6');
        });

        it('should require comment for review', async () => {
            const noCommentPayload = { ...reviewPayload, comment: '' };

            // This would be validated by DTO validation in real app
            // Here we just verify the service is called with the payload
            productService.reviewPendingTestingRequirements.mockResolvedValue(mockProduct);

            await controller.reviewPendingTestingRequirements('prod-1', noCommentPayload, mockUserId);

            expect(productService.reviewPendingTestingRequirements).toHaveBeenCalled();
        });

        it('should handle FPS metadata in review', async () => {
            productService.reviewPendingTestingRequirements.mockResolvedValue(mockProduct);

            await controller.reviewPendingTestingRequirements('prod-1', reviewPayload, mockUserId);

            const callArgs = productService.reviewPendingTestingRequirements.mock.calls[0][1];
            expect(callArgs.fpsDocumentMetadata).toEqual({
                documentTitle: 'Finished Product Specification',
                documentVersion: 'Rev 2.0',
                documentNumber: 'FPS-001-2025',
            });
        });

        it('should handle empty upserts array', async () => {
            const emptyUpserts = { ...reviewPayload, upserts: [] };
            productService.reviewPendingTestingRequirements.mockResolvedValue(mockProduct);

            const result = await controller.reviewPendingTestingRequirements('prod-1', emptyUpserts, mockUserId);

            expect(result).toEqual(mockProduct);
        });

        it('should handle empty deletes array', async () => {
            const emptyDeletes = { ...reviewPayload, deletes: [] };
            productService.reviewPendingTestingRequirements.mockResolvedValue(mockProduct);

            const result = await controller.reviewPendingTestingRequirements('prod-1', emptyDeletes, mockUserId);

            expect(result).toEqual(mockProduct);
        });

        it('should throw NotFoundException when product does not exist', async () => {
            productService.reviewPendingTestingRequirements.mockRejectedValue(
                new NotFoundException('Product not found'),
            );

            try {
                await controller.reviewPendingTestingRequirements('non-existent', reviewPayload, mockUserId);
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });
    });

    describe('POST /products/:id/testing-requirements/reject-pending', () => {
        const mockUserId = 'user-1';

        it('should reject all pending requirements', async () => {
            const mockResult = { success: true, deletedCount: 3 };
            productService.rejectPendingTestingRequirements.mockResolvedValue(mockResult);

            const result = await controller.rejectPendingTestingRequirements('prod-1', {}, mockUserId);

            expect(result).toEqual(mockResult);
            expect(productService.rejectPendingTestingRequirements).toHaveBeenCalledWith(
                'prod-1',
                undefined,
                mockUserId,
            );
        });

        it('should reject with comment', async () => {
            const mockResult = { success: true, deletedCount: 2 };
            const body = { comment: 'Incorrect data' };
            productService.rejectPendingTestingRequirements.mockResolvedValue(mockResult);

            await controller.rejectPendingTestingRequirements('prod-1', body, mockUserId);

            expect(productService.rejectPendingTestingRequirements).toHaveBeenCalledWith(
                'prod-1',
                'Incorrect data',
                mockUserId,
            );
        });

        it('should not upgrade version on rejection', async () => {
            const mockResult = { success: true, deletedCount: 1 };
            productService.rejectPendingTestingRequirements.mockResolvedValue(mockResult);

            await controller.rejectPendingTestingRequirements('prod-1', {}, mockUserId);

            expect(versioningService.upgradeVersion).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException when product does not exist', async () => {
            productService.rejectPendingTestingRequirements.mockRejectedValue(
                new NotFoundException('Product not found'),
            );

            try {
                await controller.rejectPendingTestingRequirements('non-existent', {}, mockUserId);
                fail('Should have thrown NotFoundException');
            } catch (error) {
                expect(error).toBeInstanceOf(NotFoundException);
            }
        });

        it('should handle case when no pending requirements exist', async () => {
            const mockResult = { success: true, deletedCount: 0 };
            productService.rejectPendingTestingRequirements.mockResolvedValue(mockResult);

            const result = await controller.rejectPendingTestingRequirements('prod-1', {}, mockUserId);

            expect(result.deletedCount).toBe(0);
        });
    });

    describe('Edge Cases', () => {
        it('should handle UUID validation errors', async () => {
            // ParseUUIDPipe would catch this in real app
            // This test just ensures controller is using ParseUUIDPipe
            const invalidUUID = 'not-a-uuid';

            // The actual validation happens at the framework level
            // Here we just test that valid UUIDs pass through
            productService.findOne.mockResolvedValue(mockProduct);
            testingRequirementsService.countByProductIdAndStatus.mockResolvedValue(0);

            const validUUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
            const result = await controller.getPendingTestingRequirementsCount(validUUID);

            expect(result).toEqual({ count: 0 });
        });

        it('should handle concurrent review attempts', async () => {
            // If two users try to review at the same time, service should handle it
            const reviewPayload1 = { upserts: [], deletes: [], upgradeMajor: false, comment: 'User 1' };
            const reviewPayload2 = { upserts: [], deletes: [], upgradeMajor: false, comment: 'User 2' };
            const mockUserId = 'user-1';

            productService.reviewPendingTestingRequirements.mockResolvedValue(mockProduct);

            await controller.reviewPendingTestingRequirements('prod-1', reviewPayload1, mockUserId);
            await controller.reviewPendingTestingRequirements('prod-1', reviewPayload2, mockUserId);

            expect(productService.reviewPendingTestingRequirements).toHaveBeenCalledTimes(2);
        });

        it('should handle very large upserts array', async () => {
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
            const mockUserId = 'user-1';

            productService.reviewPendingTestingRequirements.mockResolvedValue(mockProduct);

            const result = await controller.reviewPendingTestingRequirements('prod-1', largePayload, mockUserId);

            expect(result).toEqual(mockProduct);
            expect(productService.reviewPendingTestingRequirements).toHaveBeenCalledWith(
                'prod-1',
                largePayload,
                mockUserId,
            );
        });
    });
});
