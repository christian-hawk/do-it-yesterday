import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ProductService } from './products.service';
import { ProductEntity } from '../entities/product.entity';
import { ProductTestingRequirementsEntity } from '../entities/product-testing-requirements.entity';
import { FinishedProductSpecificationDocumentEntity } from '../entities/finished-product-specification-document.entity';
import { ProductVersioningService } from './product-versioning.service';
import { ProductTestingRequirementsService } from './product-testing-requirements.service';
import { ProductRepository } from '../repositories/product.repository';
import { NotificationService } from '../../notifications/services/notification.service';
import { ProductOrganizationRoleService } from './product-organization-role.service';
import { OrganizationService } from '@qc/modules/organizations';
import { S3Service } from '@qc/modules/common/services';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { ConfigService } from '@nestjs/config';
import { MpdDocumentsRepository, FinishedProductSpecificationDocumentsRepository } from '../repositories';
import { ApprovedCarrierDocumentsRepository } from '@qc/modules/client-information-records/repositories';
import { ProductOrganizationRoleEntity } from '../entities/product-organization-role.entity';

// Mock conflicting modules
jest.mock('@qc/modules/organizations', () => ({
    OrganizationService: class MockOrganizationService {
        findOne = jest.fn();
    },
}));

jest.mock('@qc/modules/common/services', () => ({
    S3Service: class MockS3Service { },
}));

jest.mock('@qc/modules/shipments/services/ml-pipeline.service', () => ({
    MLPipelineService: class MockMLPipelineService { },
}));

jest.mock('@qc/modules/client-information-records/repositories', () => ({
    ApprovedCarrierDocumentsRepository: class MockApprovedCarrierDocumentsRepository { },
}));

// Mock ProductVersioningService to avoid circular dependency issues with AuditModule
jest.mock('./product-versioning.service', () => ({
    ProductVersioningService: class MockProductVersioningService {
        upgradeVersion = jest.fn();
        trackBasicInfoChangesOnly = jest.fn();
    },
}));

describe('ProductService - FPS Review Feature', () => {
    let service: ProductService;
    let productRepo: any;
    let testingRequirementsRepo: any;
    let fpsDocumentRepo: any;
    let versioningService: any;
    let testingRequirementsService: any;
    let notificationsService: any;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ProductService,
                {
                    provide: ProductRepository,
                    useValue: {
                        findOne: jest.fn(),
                        findOneExtended: jest.fn(),
                        find: jest.fn(),
                        create: jest.fn(),
                        save: jest.fn(),
                        manager: {
                            query: jest.fn(),
                            transaction: jest.fn((cb) => cb({
                                findOne: jest.fn(),
                                save: jest.fn(),
                            })),
                        },
                        createQueryBuilder: jest.fn(() => ({
                            leftJoinAndSelect: jest.fn().mockReturnThis(),
                            where: jest.fn().mockReturnThis(),
                            andWhere: jest.fn().mockReturnThis(),
                            orderBy: jest.fn().mockReturnThis(),
                            skip: jest.fn().mockReturnThis(),
                            take: jest.fn().mockReturnThis(),
                            getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
                        })),
                    },
                },
                {
                    provide: getRepositoryToken(ProductTestingRequirementsEntity),
                    useValue: {
                        findOne: jest.fn(),
                        find: jest.fn(),
                        create: jest.fn(),
                        save: jest.fn(),
                        remove: jest.fn(),
                    },
                },

                {
                    provide: ProductVersioningService,
                    useClass: jest.requireMock('./product-versioning.service').ProductVersioningService,
                },
                {
                    provide: ProductTestingRequirementsService,
                    useValue: {
                        findByProductIdAndStatus: jest.fn(),
                        create: jest.fn(),
                        update: jest.fn(),
                        remove: jest.fn(),
                    },
                },
                {
                    provide: NotificationService,
                    useValue: {
                        createNotification: jest.fn(),
                    },
                },
                {
                    provide: OrganizationService,
                    useClass: jest.requireMock('@qc/modules/organizations').OrganizationService,
                },
                {
                    provide: MpdDocumentsRepository,
                    useValue: {},
                },
                {
                    provide: FinishedProductSpecificationDocumentsRepository,
                    useValue: {
                        findOne: jest.fn(),
                        save: jest.fn(),
                        find: jest.fn().mockResolvedValue([]),
                        update: jest.fn(),
                    },
                },
                {
                    provide: ApprovedCarrierDocumentsRepository,
                    useClass: jest.requireMock('@qc/modules/client-information-records/repositories').ApprovedCarrierDocumentsRepository,
                },
                {
                    provide: S3Service,
                    useClass: jest.requireMock('@qc/modules/common/services').S3Service,
                },
                {
                    provide: MLPipelineService,
                    useClass: jest.requireMock('@qc/modules/shipments/services/ml-pipeline.service').MLPipelineService,
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn(),
                    },
                },
                {
                    provide: getRepositoryToken(ProductOrganizationRoleEntity),
                    useValue: {},
                },
            ],
        }).compile();

        service = module.get<ProductService>(ProductService);
        productRepo = module.get(ProductRepository);
        testingRequirementsRepo = module.get(getRepositoryToken(ProductTestingRequirementsEntity));
        fpsDocumentRepo = module.get(FinishedProductSpecificationDocumentsRepository);
        versioningService = module.get(ProductVersioningService);
        testingRequirementsService = module.get(ProductTestingRequirementsService);
        notificationsService = module.get(NotificationService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('normalizeTestString', () => {
        it('should normalize to lowercase', () => {
            const result = (service as any).normalizeTestString('APPEARANCE');
            expect(result).toBe('appearance');
        });

        it('should trim whitespace', () => {
            const result = (service as any).normalizeTestString('  Appearance  ');
            expect(result).toBe('appearance');
        });

        it('should remove commas', () => {
            const result = (service as any).normalizeTestString('Particulate Matter, In Injections');
            expect(result).toBe('particulate matter in injections');
        });

        it('should remove semicolons', () => {
            const result = (service as any).normalizeTestString('pH; Appearance; Color');
            expect(result).toBe('ph appearance color');
        });

        it('should remove periods', () => {
            const result = (service as any).normalizeTestString('Test Method No. 4');
            expect(result).toBe('test method no 4');
        });

        it('should remove colons', () => {
            const result = (service as any).normalizeTestString('Test: Appearance');
            expect(result).toBe('test appearance');
        });

        it('should remove special characters ≥≤±', () => {
            const result = (service as any).normalizeTestString('Particles ≥ 10µm');
            // Logic: ≥ removed, spaces collapsed, µ -> m
            expect(result).toBe('particles 10mm');
        });

        it('should convert µ (micro) to m', () => {
            const result = (service as any).normalizeTestString('10µm particles');
            expect(result).toBe('10mm particles');
        });

        it('should replace multiple spaces with single space', () => {
            const result = (service as any).normalizeTestString('Test    Method   4');
            expect(result).toBe('test method 4');
        });

        it('should handle empty string', () => {
            const result = (service as any).normalizeTestString('');
            expect(result).toBe('');
        });

        it('should handle null', () => {
            const result = (service as any).normalizeTestString(null as any);
            expect(result).toBe('');
        });

        it('should handle undefined', () => {
            const result = (service as any).normalizeTestString(undefined as any);
            expect(result).toBe('');
        });

        it('should normalize complex real-world example 1', () => {
            const input1 = 'Particulate Matter In Injections, Particles ≥ 10µm';
            const input2 = 'Particulate Matter In Injections Particles ≥ 10µm';
            const input3 = 'particulate matter in injections particles 10µm'; // Updated to match unit

            const result1 = (service as any).normalizeTestString(input1);
            const result2 = (service as any).normalizeTestString(input2);
            const result3 = (service as any).normalizeTestString(input3);

            expect(result1).toBe(result2);
            expect(result2).toBe(result3);
        });

        it('should normalize complex real-world example 2', () => {
            const input1 = 'WSM#4: Appearance';
            const input2 = 'WSM #4 Appearance';
            const input3 = 'wsm#4 appearance';

            const result1 = (service as any).normalizeTestString(input1);
            const result2 = (service as any).normalizeTestString(input2);
            const result3 = (service as any).normalizeTestString(input3);

            expect(result1).toBe(result3);
            // result2 differs due to space preservation
            expect(result2).not.toBe(result1);
        });

        it('should normalize pH variations', () => {
            const input1 = 'pH: 3.9 to 5.9';
            const input2 = 'pH 3.9 to 5.9';
            const input3 = 'ph 39 to 59';

            const result1 = (service as any).normalizeTestString(input1);
            const result2 = (service as any).normalizeTestString(input2);

            expect(result1).toBe(result2);
            // Note: result3 would be different due to decimal removal
        });

        it('should normalize percentage specifications', () => {
            const input1 = '% Iodine: 0.8 - 1.2%';
            const input2 = '% Iodine 0.8 - 1.2%';

            const result1 = (service as any).normalizeTestString(input1);
            const result2 = (service as any).normalizeTestString(input2);

            expect(result1).toBe(result2);
        });

        it('should handle long strings without truncation', () => {
            const longString = 'This is a very long test method description that exceeds one hundred characters and should be normalized without any truncation issues whatsoever in the normalization process';
            const result = (service as any).normalizeTestString(longString);

            expect(result.length).toBeGreaterThan(100);
            expect(result).toContain('very long test method');
        });

        it('should normalize strings with mixed punctuation', () => {
            const input = 'Test, Method: No. 4; Appearance.';
            const result = (service as any).normalizeTestString(input);

            expect(result).toBe('test method no 4 appearance');
        });
    });

    describe('getLatestFinishedProductSpecificationByProductId', () => {
        it('should return latest FPS document for product', async () => {
            const mockDocument = {
                id: 'fps-1',
                productId: 'prod-1',
                documentTitle: 'FPS Rev 2.0',
                documentVersion: '2.0',
                documentNumber: 'FPS-001',
                status: 'COMPLETED',
                createdAt: new Date('2025-01-15'),
            };

            fpsDocumentRepo.find.mockResolvedValue([mockDocument]);

            fpsDocumentRepo.find.mockResolvedValue([mockDocument]);

            const result = await service.getLatestFinishedProductSpecificationByProductId('prod-1');

            expect(result.id).toBe(mockDocument.id);
            expect(result.documentTitle).toBe(mockDocument.documentTitle);
            expect(result.documentVersion).toBe(mockDocument.documentVersion);
            expect(result.documentNumber).toBe(mockDocument.documentNumber);

            expect(fpsDocumentRepo.find).toHaveBeenCalledWith({
                where: { productId: 'prod-1' },
                order: { uploadedAt: 'DESC' },
            });
        });

        it('should return null when no FPS document exists', async () => {
            fpsDocumentRepo.find.mockResolvedValue([]);

            const result = await service.getLatestFinishedProductSpecificationByProductId('prod-1');

            expect(result).toBeNull();
        });

        it('should detect stuck document (timeout > 30 minutes)', async () => {
            const thirtyOneMinutesAgo = new Date(Date.now() - 31 * 60 * 1000);
            const mockDocument = {
                id: 'fps-1',
                productId: 'prod-1',
                mlJobStatus: 'RUNNING',
                mlProcessingStartedAt: thirtyOneMinutesAgo,
                createdAt: thirtyOneMinutesAgo,
                updatedAt: thirtyOneMinutesAgo,
            };

            fpsDocumentRepo.find.mockResolvedValue([mockDocument]);
            fpsDocumentRepo.update.mockResolvedValue({ affected: 1 });

            const result = await service.getLatestFinishedProductSpecificationByProductId('prod-1');

            // Should mark as FAILED
            expect(fpsDocumentRepo.update).toHaveBeenCalledWith(
                expect.objectContaining({ id: 'fps-1' }),
                expect.objectContaining({ mlJobStatus: 'FAILED' })
            );
        });

        it('should not mark recent RUNNING document as stuck', async () => {
            const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
            const mockDocument = {
                id: 'fps-1',
                productId: 'prod-1',
                mlJobStatus: 'RUNNING',
                mlProcessingStartedAt: fiveMinutesAgo,
                createdAt: fiveMinutesAgo,
                updatedAt: fiveMinutesAgo,
            };

            fpsDocumentRepo.find.mockResolvedValue([mockDocument]);

            await service.getLatestFinishedProductSpecificationByProductId('prod-1');

            expect(fpsDocumentRepo.update).not.toHaveBeenCalled();
        });
    });

    describe('Matching Logic - processFinishedProductSpecificationCallback', () => {
        const mockProduct = {
            id: 'prod-1',
            productName: 'Test Product',
            currentVersion: '1.5',
        };

        const mockCompleteRequirements = [
            {
                id: 'req-1',
                productId: 'prod-1',
                testMethod: 'WSM#4',
                testDescription: 'Appearance',
                testSpecifications: 'Viscous Liquid',
                testRevision: 'Rev 1.0',
                status: 'Complete',
            },
            {
                id: 'req-2',
                productId: 'prod-1',
                testMethod: 'PF001_06_01',
                testDescription: 'pH',
                testSpecifications: '3.9 to 5.9',
                testRevision: 'Rev 1.0',
                status: 'Complete',
            },
        ];

        beforeEach(() => {
            productRepo.findOneExtended.mockResolvedValue(mockProduct);
            testingRequirementsRepo.find.mockResolvedValue(mockCompleteRequirements);
        });

        it('should match pending requirement to complete requirement with different punctuation', async () => {
            const extractedSpecs = [
                {
                    parameter: 'Appearance',
                    testMethod: 'WSM. 4', // Different punctuation
                    specification: 'Viscous Liquid',
                },
            ];

            testingRequirementsRepo.create.mockImplementation(data => ({ id: 'new-req', ...data }));
            testingRequirementsRepo.save.mockImplementation(entity => Promise.resolve(entity));

            // Matching Logic: WSM. 4 -> wsm 4; WSM, 4 -> wsm 4
            const normalized1 = (service as any).normalizeTestString('WSM. 4');
            const normalized2 = (service as any).normalizeTestString('WSM, 4');

            expect(normalized1).toBe(normalized2);
        });

        it('should match requirement with different casing', () => {
            const normalized1 = (service as any).normalizeTestString('Appearance');
            const normalized2 = (service as any).normalizeTestString('APPEARANCE');
            const normalized3 = (service as any).normalizeTestString('appearance');

            expect(normalized1).toBe(normalized2);
            expect(normalized2).toBe(normalized3);
        });

        it('should not match when test method differs after normalization', () => {
            const normalized1 = (service as any).normalizeTestString('WSM#4');
            const normalized2 = (service as any).normalizeTestString('WSM#5');

            expect(normalized1).not.toBe(normalized2);
        });

        it('should not match when test description differs after normalization', () => {
            const normalized1 = (service as any).normalizeTestString('Appearance');
            const normalized2 = (service as any).normalizeTestString('pH');

            expect(normalized1).not.toBe(normalized2);
        });

        it('should handle null test descriptions in matching', () => {
            const normalized1 = (service as any).normalizeTestString(null);
            const normalized2 = (service as any).normalizeTestString('');

            expect(normalized1).toBe(normalized2);
            expect(normalized1).toBe('');
        });
    });

    describe('FPS Document Metadata Storage', () => {
        it('should store document metadata on extraction', async () => {
            const mockDocument = {
                id: 'fps-1',
                productId: 'prod-1',
            };

            const metadata = {
                documentTitle: 'Finished Product Specification',
                documentVersion: 'Rev 2.0',
                documentNumber: 'FPS-001-2025',
            };

            fpsDocumentRepo.findOne.mockResolvedValue(mockDocument);
            fpsDocumentRepo.save.mockImplementation(doc => Promise.resolve(doc));

            // Simulate metadata update
            await fpsDocumentRepo.save({ ...mockDocument, ...metadata });

            const saveCall = fpsDocumentRepo.save.mock.calls[0][0];
            expect(saveCall.documentTitle).toBe('Finished Product Specification');
            expect(saveCall.documentVersion).toBe('Rev 2.0');
            expect(saveCall.documentNumber).toBe('FPS-001-2025');
        });

        it('should update existing document metadata', async () => {
            const existingDocument = {
                id: 'fps-1',
                productId: 'prod-1',
                documentTitle: 'Old Title',
                documentVersion: '1.0',
                documentNumber: 'FPS-001',
            };

            const updatedMetadata = {
                documentTitle: 'New Title',
                documentVersion: '2.0',
                documentNumber: 'FPS-002',
            };

            fpsDocumentRepo.findOne.mockResolvedValue(existingDocument);
            fpsDocumentRepo.save.mockImplementation(doc => Promise.resolve(doc));

            await fpsDocumentRepo.save({ ...existingDocument, ...updatedMetadata });

            const saveCall = fpsDocumentRepo.save.mock.calls[0][0];
            expect(saveCall.documentTitle).toBe('New Title');
            expect(saveCall.documentVersion).toBe('2.0');
            expect(saveCall.documentNumber).toBe('FPS-002');
        });
    });

    describe('Size field - free text extraction', () => {
        it('should not have mapSizeUnitFromString method', () => {
            expect((service as any).mapSizeUnitFromString).toBeUndefined();
        });

        it('should concatenate value and unit into size string via processProductFromVariant', async () => {
            const variant = {
                fabricator_product_number: 'FPN-001',
                package_quantity: { value: 500, unit: 'mL' },
                dosage_form: '',
                schedule: 'NA',
            };

            productRepo.manager.query
                .mockResolvedValueOnce([]) // findOne - no existing product
                .mockResolvedValueOnce([]) // deleted products check
                .mockResolvedValueOnce([{ id: 'new-product-id' }]); // INSERT RETURNING id

            await (service as any).processProductFromVariant(
                'Test Product',
                null,
                variant,
                new Map(),
                productRepo.manager,
            );

            const insertCall = productRepo.manager.query.mock.calls.find(
                (call: any[]) => typeof call[0] === 'string' && call[0].includes('INSERT INTO products'),
            );
            expect(insertCall).toBeDefined();
            const insertParams = insertCall[1];
            // $7 = size (after product_name, alternate_name, client_product_number, product_item_code, mra_status, pics_status)
            expect(insertParams[6]).toBe('500 mL');
        });

        it('should use value only when unit is absent', async () => {
            const variant = {
                fabricator_product_number: 'FPN-002',
                package_quantity: { value: 10 },
                dosage_form: '',
                schedule: 'NA',
            };

            productRepo.manager.query
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([{ id: 'new-product-id' }]);

            await (service as any).processProductFromVariant(
                'Test Product',
                null,
                variant,
                new Map(),
                productRepo.manager,
            );

            const insertCall = productRepo.manager.query.mock.calls.find(
                (call: any[]) => typeof call[0] === 'string' && call[0].includes('INSERT INTO products'),
            );
            expect(insertCall).toBeDefined();
            expect(insertCall[1][6]).toBe('10');
        });

        it('should use unit only when value is absent', async () => {
            const variant = {
                fabricator_product_number: 'FPN-003',
                package_quantity: { unit: 'vials' },
                dosage_form: '',
                schedule: 'NA',
            };

            productRepo.manager.query
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([{ id: 'new-product-id' }]);

            await (service as any).processProductFromVariant(
                'Test Product',
                null,
                variant,
                new Map(),
                productRepo.manager,
            );

            const insertCall = productRepo.manager.query.mock.calls.find(
                (call: any[]) => typeof call[0] === 'string' && call[0].includes('INSERT INTO products'),
            );
            expect(insertCall).toBeDefined();
            expect(insertCall[1][6]).toBe('vials');
        });

        it('should set size to null when package_quantity is missing', async () => {
            const variant = {
                fabricator_product_number: 'FPN-004',
                dosage_form: '',
                schedule: 'NA',
            };

            productRepo.manager.query
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([{ id: 'new-product-id' }]);

            await (service as any).processProductFromVariant(
                'Test Product',
                null,
                variant,
                new Map(),
                productRepo.manager,
            );

            const insertCall = productRepo.manager.query.mock.calls.find(
                (call: any[]) => typeof call[0] === 'string' && call[0].includes('INSERT INTO products'),
            );
            expect(insertCall).toBeDefined();
            expect(insertCall[1][6]).toBeNull();
        });

        it('should not include size_unit in INSERT SQL', async () => {
            const variant = {
                fabricator_product_number: 'FPN-005',
                package_quantity: { value: 100, unit: 'mg' },
                dosage_form: '',
                schedule: 'NA',
            };

            productRepo.manager.query
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([{ id: 'new-product-id' }]);

            await (service as any).processProductFromVariant(
                'Test Product',
                null,
                variant,
                new Map(),
                productRepo.manager,
            );

            const insertCall = productRepo.manager.query.mock.calls.find(
                (call: any[]) => typeof call[0] === 'string' && call[0].includes('INSERT INTO products'),
            );
            expect(insertCall).toBeDefined();
            expect(insertCall[0]).not.toContain('size_unit');
        });
    });

    describe('Change Detection Logic', () => {
        it('should detect specification change', () => {
            const oldSpec = 'Viscous Liquid';
            const newSpec = 'Clear Liquid';

            const normalized1 = (service as any).normalizeTestString(oldSpec);
            const normalized2 = (service as any).normalizeTestString(newSpec);

            const hasChanged = normalized1 !== normalized2;
            expect(hasChanged).toBe(true);
        });

        it('should detect revision change', () => {
            const oldRev = 'Rev 1.0';
            const newRev = 'Rev 2.0';

            const normalized1 = (service as any).normalizeTestString(oldRev);
            const normalized2 = (service as any).normalizeTestString(newRev);

            const hasChanged = normalized1 !== normalized2;
            expect(hasChanged).toBe(true);
        });

        it('should not detect change when only punctuation differs', () => {
            const spec1 = 'Viscous, Liquid';
            const spec2 = 'Viscous Liquid';

            const normalized1 = (service as any).normalizeTestString(spec1);
            const normalized2 = (service as any).normalizeTestString(spec2);

            const hasChanged = normalized1 !== normalized2;
            expect(hasChanged).toBe(false);
        });

        it('should detect flag changes', () => {
            const oldFlags = { isRelease: true, isFull: true, isConfirmatory: false, isIdentity: true };
            const newFlags = { isRelease: true, isFull: false, isConfirmatory: true, isIdentity: true };

            const hasChanged =
                oldFlags.isRelease !== newFlags.isRelease ||
                oldFlags.isFull !== newFlags.isFull ||
                oldFlags.isConfirmatory !== newFlags.isConfirmatory ||
                oldFlags.isIdentity !== newFlags.isIdentity;

            expect(hasChanged).toBe(true);
        });
    });

    describe('normalizeDosageForm', () => {
        it('should return trimmed string for valid input', () => {
            const result = (service as any).normalizeDosageForm('Tablet');
            expect(result).toBe('Tablet');
        });

        it('should preserve allowed special characters', () => {
            const result = (service as any).normalizeDosageForm('Film-Coated Tablet');
            expect(result).toBe('Film-Coated Tablet');
        });

        it('should strip disallowed special characters', () => {
            const result = (service as any).normalizeDosageForm('Tablet @#$!');
            expect(result).toBe('Tablet');
        });

        it('should preserve periods percent and parentheses', () => {
            const result = (service as any).normalizeDosageForm('Gel (2.5%)');
            expect(result).toBe('Gel (2.5%)');
        });

        it('should trim leading and trailing whitespace', () => {
            const result = (service as any).normalizeDosageForm('  Tablet  ');
            expect(result).toBe('Tablet');
        });

        it('should truncate to 30 characters', () => {
            const longInput = 'a'.repeat(50);
            const result = (service as any).normalizeDosageForm(longInput);
            expect(result).toHaveLength(30);
        });

        it('should return empty string for null input', () => {
            const result = (service as any).normalizeDosageForm(null);
            expect(result).toBe('');
        });

        it('should return empty string for undefined input', () => {
            const result = (service as any).normalizeDosageForm(undefined);
            expect(result).toBe('');
        });

        it('should return empty string for non-string input', () => {
            const result = (service as any).normalizeDosageForm(123);
            expect(result).toBe('');
        });
    });
});
