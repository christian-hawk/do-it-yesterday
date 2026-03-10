import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ShipmentsService, CreateShipmentRequestDto } from './shipments.service';
import { ShipmentsRepository } from './repositories/shipments.repository';
import { LotsRepository } from './repositories/lots.repository';
import { ShipmentDocumentsRepository } from './repositories/shipment-documents.repository';
import { AuditLogService } from '@qc/modules/audit/services/audit-log.service';
import { DocumentProcessingService } from './services/document-processing.service';
import { MLPipelineService } from './services/ml-pipeline.service';
import { PdfGeneratorService } from './services/pdf-generator.service';
import { DocumentParsedFieldEntity } from './entities/document-parsed-field.entity';
import { DocumentTableEntity } from './entities/document-table.entity';
import { QualityReviewEntity } from './entities/quality-review.entity';
import { FinalDispositionEntity } from './entities/final-disposition.entity';
import { S3Service } from '@qc/modules/common/services';
import { FieldValidationService } from './services/field-validation.service';
import { TestRequestPdfService } from './services/test-request-pdf.service';
import { PdfTemplateService } from './services/pdf-template.service';
import { DynamicTestRequestPdfService } from './services/dynamic-test-request-pdf.service';
import { PackagingInspectionPdfService } from './services/packaging-inspection-pdf.service';
import { ProductService } from '@qc/modules/products/services/products.service';
import { ProductSampleRequirementsService } from '@qc/modules/products/services/product-sample-requirements.service';
import { SchemaConverterService } from './services/schema-converter.service';
import { UserSignatureService } from '@qc/modules/users/services/user-signature.service';
import { DocumentComparisonService } from './services/document-comparison.service';
import { DeviationDetectionService } from './services/deviation-detection.service';
import { DeviationsService } from '@qc/modules/products/services/deviations.service';
import { ContactEntity, EntityContactEntity } from '@qc/modules/contacts/entities';
import { LoopsService } from '@qc/modules/notifications';
import { NotificationService } from '@qc/modules/notifications/services/notification.service';

// Mock external modules that may cause import issues
jest.mock('@qc/modules/notifications', () => ({
    LoopsService: jest.fn().mockImplementation(() => ({})),
    NotificationService: jest.fn().mockImplementation(() => ({})),
}));

describe('ShipmentsService', () => {
    let service: ShipmentsService;
    let shipmentsRepo: any;
    let lotsRepo: any;
    let shipmentDocumentsRepo: any;
    let auditLogService: any;

    const mockManagerQuery = jest.fn().mockResolvedValue([]);

    let lastSavedEntity: any = null;

    function createMockRepo(extras: Record<string, any> = {}) {
        return {
            find: jest.fn().mockResolvedValue([]),
            findOne: jest.fn().mockResolvedValue(null),
            findOneOrFail: jest.fn().mockImplementation(() =>
                Promise.resolve({ ...lastSavedEntity, shipmentRef: 'SR-0001' }),
            ),
            save: jest.fn().mockImplementation((entity: any) => {
                lastSavedEntity = { id: 'ship-1', createdAt: new Date(), ...entity };
                return Promise.resolve(lastSavedEntity);
            }),
            manager: { query: mockManagerQuery },
            ...extras,
        };
    }

    beforeEach(async () => {
        mockManagerQuery.mockReset().mockResolvedValue([]);

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ShipmentsService,
                {
                    provide: ShipmentsRepository,
                    useValue: createMockRepo({
                        addAssignees: jest.fn().mockResolvedValue(undefined),
                        findAccessibleByUser: jest.fn().mockResolvedValue([]),
                        getAssignees: jest.fn().mockResolvedValue([]),
                        getAccessibleShipmentIds: jest.fn().mockResolvedValue([]),
                    }),
                },
                {
                    provide: LotsRepository,
                    useValue: createMockRepo(),
                },
                {
                    provide: ShipmentDocumentsRepository,
                    useValue: createMockRepo(),
                },
                {
                    provide: AuditLogService,
                    useValue: { createAuditLog: jest.fn().mockResolvedValue(undefined) },
                },
                {
                    provide: DocumentProcessingService,
                    useValue: {},
                },
                {
                    provide: MLPipelineService,
                    useValue: {
                        processDocument: jest.fn(),
                        getCallbackUrl: jest.fn().mockReturnValue('http://callback'),
                    },
                },
                {
                    provide: S3Service,
                    useValue: { uploadFile: jest.fn(), getSignedUrl: jest.fn() },
                },
                {
                    provide: FieldValidationService,
                    useValue: { validateShipment: jest.fn() },
                },
                {
                    provide: ProductService,
                    useValue: { findAll: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: ProductSampleRequirementsService,
                    useValue: { findByProductId: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: SchemaConverterService,
                    useValue: { hasSchema: jest.fn(), loadSchema: jest.fn() },
                },
                {
                    provide: PdfGeneratorService,
                    useValue: {
                        generatePdfFromHtml: jest.fn().mockResolvedValue(Buffer.from('pdf')),
                        generateSampleRequestHTML: jest.fn().mockReturnValue('<html></html>'),
                    },
                },
                {
                    provide: TestRequestPdfService,
                    useValue: {},
                },
                {
                    provide: PdfTemplateService,
                    useValue: {},
                },
                {
                    provide: DynamicTestRequestPdfService,
                    useValue: {},
                },
                {
                    provide: PackagingInspectionPdfService,
                    useValue: {},
                },
                {
                    provide: UserSignatureService,
                    useValue: { getActiveSignature: jest.fn() },
                },
                {
                    provide: DocumentComparisonService,
                    useValue: { compareDocuments: jest.fn() },
                },
                {
                    provide: LoopsService,
                    useValue: {},
                },
                {
                    provide: NotificationService,
                    useValue: { create: jest.fn().mockResolvedValue(undefined) },
                },
                {
                    provide: DeviationDetectionService,
                    useValue: { analyzeShipmentIfNeeded: jest.fn() },
                },
                {
                    provide: DeviationsService,
                    useValue: {
                        findByProductId: jest.fn().mockResolvedValue([]),
                        create: jest.fn().mockResolvedValue({}),
                    },
                },
                {
                    provide: getRepositoryToken(ContactEntity),
                    useValue: createMockRepo(),
                },
                {
                    provide: getRepositoryToken(EntityContactEntity),
                    useValue: createMockRepo(),
                },
                {
                    provide: getRepositoryToken(QualityReviewEntity),
                    useValue: createMockRepo(),
                },
                {
                    provide: getRepositoryToken(FinalDispositionEntity),
                    useValue: createMockRepo(),
                },
            ],
        }).compile();

        service = module.get<ShipmentsService>(ShipmentsService);
        shipmentsRepo = module.get(ShipmentsRepository);
        lotsRepo = module.get(LotsRepository);
        shipmentDocumentsRepo = module.get(ShipmentDocumentsRepository);
        auditLogService = module.get(AuditLogService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('createShipment', () => {
        const validPayload: CreateShipmentRequestDto = {
            customer: 'cust-uuid-1',
            lotNumbers: ['LOT-001'],
            assignees: [{ userId: 'user-1', role: 'consultant' }],
        };

        const mockReq = { user: { id: 'admin-1', role: 'System Administrator' } } as any;

        it('should succeed when no lotNumbers provided', async () => {
            const result = await service.createShipment({ customer: 'c', assignees: [{ userId: 'u', role: 'r' }] }, mockReq);
            expect(result).toBeDefined();
            expect(lotsRepo.save).not.toHaveBeenCalled();
        });

        it('should throw BadRequestException when no customer', async () => {
            let threw = false;
            try {
                await service.createShipment({
                    lotNumbers: ['LOT-1'],
                    assignees: [{ userId: 'u', role: 'r' }],
                }, mockReq);
            } catch (e) {
                threw = true;
                expect(e).toBeInstanceOf(BadRequestException);
                expect((e as BadRequestException).message).toContain('Customer');
            }
            expect(threw).toBe(true);
        });

        it('should throw BadRequestException when no assignees', async () => {
            let threw = false;
            try {
                await service.createShipment({
                    customer: 'cust-1',
                    lotNumbers: ['LOT-1'],
                    assignees: [],
                }, mockReq);
            } catch (e) {
                threw = true;
                expect(e).toBeInstanceOf(BadRequestException);
                expect((e as BadRequestException).message).toContain('assignee');
            }
            expect(threw).toBe(true);
        });

        it('should save shipment with Draft status', async () => {
            await service.createShipment(validPayload, mockReq);

            const saveArgs = shipmentsRepo.save.mock.calls[0][0];
            expect(saveArgs.projectStatus).toBe('Draft');
            expect(saveArgs.isDraft).toBe(true);
            expect(saveArgs.progressPercent).toBe(0);
        });

        it('should save lot numbers for each lot', async () => {
            await service.createShipment({
                ...validPayload,
                lotNumbers: ['LOT-A', 'LOT-B'],
            }, mockReq);

            expect(lotsRepo.save).toHaveBeenCalledTimes(2);
            expect(lotsRepo.save.mock.calls[0][0].lotNumber).toBe('LOT-A');
            expect(lotsRepo.save.mock.calls[1][0].lotNumber).toBe('LOT-B');
        });

        it('should add assignees to shipment', async () => {
            await service.createShipment(validPayload, mockReq);

            expect(shipmentsRepo.addAssignees).toHaveBeenCalledWith(
                'ship-1',
                validPayload.assignees,
            );
        });

        it('should create audit log', async () => {
            await service.createShipment(validPayload, mockReq);

            // Expect 2 calls: one from createShipment, one from addAssignees
            expect(auditLogService.createAuditLog).toHaveBeenCalledTimes(2);
        });

        it('should return shipment response with id and customer', async () => {
            const result = await service.createShipment(validPayload, mockReq);

            expect(result.id).toBe('ship-1');
            expect(result.customer).toBe('cust-uuid-1');
        });

        it('should set predicted release dates', async () => {
            await service.createShipment(validPayload, mockReq);

            const saveArgs = shipmentsRepo.save.mock.calls[0][0];
            expect(saveArgs.predictedReleaseNoLab).toBeInstanceOf(Date);
            expect(saveArgs.predictedReleaseWithLab).toBeInstanceOf(Date);
        });

        it('should allow shipmentRef without lotNumbers', async () => {
            const result = await service.createShipment({
                customer: 'cust-1',
                shipmentRef: 'REF-001',
                assignees: [{ userId: 'u', role: 'r' }],
            }, mockReq);

            expect(result).toBeDefined();
            expect(lotsRepo.save).not.toHaveBeenCalled();
        });

        it('should resolve customer name from database', async () => {
            mockManagerQuery.mockResolvedValueOnce([{ client_name: 'Acme Corp' }]); // customer name lookup

            const result = await service.createShipment(validPayload, mockReq);

            expect(result.id).toBe('ship-1');
        });
    });

    describe('getShipment', () => {
        it('should return null when shipment not found', async () => {
            shipmentsRepo.findOne.mockResolvedValue(null);

            const result = await service.getShipment('non-existent');

            expect(result).toBeNull();
        });

        it('should throw ForbiddenException when user lacks access', async () => {
            const mockShipment = {
                id: 'ship-1',
                customer: 'cust-1',
            };

            shipmentsRepo.findOne.mockResolvedValue(mockShipment);
            shipmentsRepo.getAssignees.mockResolvedValue([]);

            let threw = false;
            try {
                await service.getShipment('ship-1', { id: 'user-1', role: 'Consultant' });
            } catch (e) {
                threw = true;
                expect(e).toBeInstanceOf(ForbiddenException);
            }
            expect(threw).toBe(true);
        });
    });

    describe('listShipments', () => {
        it('should return empty array when no shipments', async () => {
            shipmentsRepo.findAccessibleByUser.mockResolvedValue([]);

            const result = await service.listShipments({ id: 'user-1', role: 'admin' });

            expect(result).toEqual([]);
        });

        it('should fall back to find all when no user context', async () => {
            shipmentsRepo.find.mockResolvedValue([]);

            const result = await service.listShipments();

            expect(shipmentsRepo.find).toHaveBeenCalled();
            expect(result).toEqual([]);
        });

        it('should include document stats with processing time', async () => {
            const uploadedAt = new Date('2025-01-01T10:00:00Z');
            const parsedAt = new Date('2025-01-01T10:00:30Z');

            shipmentsRepo.findAccessibleByUser.mockResolvedValue([
                {
                    id: 'ship-1',
                    customer: null,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
            ]);

            lotsRepo.find.mockResolvedValue([]);
            shipmentDocumentsRepo.find.mockResolvedValue([
                {
                    id: 'doc-1',
                    type: 'CertificateOfAnalysis',
                    filename: 'coa.pdf',
                    parseStatus: 'Parsed',
                    confidence: 0.95,
                    uploadedAt,
                    parsedAt,
                },
            ]);

            const result = await service.listShipments({ id: 'user-1', role: 'admin' });

            expect(result.length).toBe(1);
            expect(result[0].documents!.length).toBe(1);
            expect(result[0].documents![0].processingTimeSeconds).toBe(30);
            expect(result[0].documents![0].confidence).toBe(0.95);
        });
    });

    describe('getShipment - product mapping', () => {
        it('should map product size as string without sizeUnit', async () => {
            const mockShipment = {
                id: 'ship-1',
                customer: 'cust-1',
                productId: 'prod-1',
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            const mockProduct = {
                id: 'prod-1',
                productName: 'Test Drug',
                clientProductNumber: 'CLT-001',
                size: '500 mL',
                dosageForm: 'LIQUID',
                din: '02242893',
                npn: null,
                activeIngredients: 'Lactic acid 10%',
                dosageStrength: '80mg/ml',
            };

            shipmentsRepo.findOne.mockResolvedValue(mockShipment);
            shipmentsRepo.getAssignees.mockResolvedValue([{ userId: 'user-1' }]);

            const productsService = service['productsService'] as any;
            productsService.findOne = jest.fn().mockResolvedValue(mockProduct);

            const result = await service.getShipment('ship-1', { id: 'user-1', role: 'System Administrator' });

            expect(result.product).toBeDefined();
            expect(result.product.size).toBe('500 mL');
            expect(result.product.sizeUnit).toBeUndefined();
        });
    });

    describe('addWorkingDays (tested through createShipment)', () => {
        const mockReq = { user: { id: 'admin-1', role: 'System Administrator' } } as any;

        it('should set predicted release dates that do not fall on weekends', async () => {
            await service.createShipment({
                customer: 'cust-1',
                lotNumbers: ['LOT-1'],
                assignees: [{ userId: 'u', role: 'r' }],
            }, mockReq);

            const saveArgs = shipmentsRepo.save.mock.calls[0][0];
            const noLabDate = saveArgs.predictedReleaseNoLab;
            const withLabDate = saveArgs.predictedReleaseWithLab;

            // Both should be Date instances
            expect(noLabDate).toBeInstanceOf(Date);
            expect(withLabDate).toBeInstanceOf(Date);

            // WithLab (10 days) should be after NoLab (3 days)
            expect(withLabDate.getTime()).toBeGreaterThan(noLabDate.getTime());

            // Neither should fall on a weekend
            expect(noLabDate.getDay()).not.toBe(0); // not Sunday
            expect(noLabDate.getDay()).not.toBe(6); // not Saturday
            expect(withLabDate.getDay()).not.toBe(0);
            expect(withLabDate.getDay()).not.toBe(6);
        });
    });
});
