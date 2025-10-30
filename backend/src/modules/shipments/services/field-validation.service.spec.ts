import { Test, TestingModule } from '@nestjs/testing';
import { FieldValidationService } from './field-validation.service';
import { DocumentFieldValidationsRepository } from '../repositories/document-field-validations.repository';
import { ShipmentDocumentsRepository } from '../repositories/shipment-documents.repository';
import { ShipmentsRepository } from '../repositories/shipments.repository';
import { ProductService } from '@qc/modules/products/services/products.service';
import { ValidationType } from '../interfaces/validation.interface';
import { DocumentFieldValidationEntity } from '../entities/document-field-validation.entity';

describe('FieldValidationService', () => {
    let service: FieldValidationService;
    let validationsRepo: jest.Mocked<DocumentFieldValidationsRepository>;
    let shipmentDocsRepo: jest.Mocked<ShipmentDocumentsRepository>;
    let shipmentsRepo: jest.Mocked<ShipmentsRepository>;
    let productsService: jest.Mocked<ProductService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                FieldValidationService,
                {
                    provide: DocumentFieldValidationsRepository,
                    useValue: {
                        save: jest.fn(),
                        findByDocumentId: jest.fn(),
                        findByShipmentId: jest.fn(),
                        getValidationCountsByDocument: jest.fn(),
                        getValidationCountsByShipment: jest.fn(),
                        hasBlockingErrors: jest.fn(),
                        shipmentHasBlockingErrors: jest.fn(),
                        deleteByDocumentId: jest.fn(),
                        delete: jest.fn(),
                    },
                },
                {
                    provide: ShipmentDocumentsRepository,
                    useValue: {
                        findOne: jest.fn(),
                    },
                },
                {
                    provide: ShipmentsRepository,
                    useValue: {
                        findOne: jest.fn(),
                    },
                },
                {
                    provide: ProductService,
                    useValue: {
                        findOne: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<FieldValidationService>(FieldValidationService);
        validationsRepo = module.get(DocumentFieldValidationsRepository);
        shipmentDocsRepo = module.get(ShipmentDocumentsRepository);
        shipmentsRepo = module.get(ShipmentsRepository);
        productsService = module.get(ProductService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('validateProductName', () => {
        it('should return high confidence match for exact product name', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Neupro 6mg/24h Transdermal Patch');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('high');
            expect(result.issues.length).toBe(0);
        });

        it('should return medium confidence for similar product name', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Neupro 6mg Patch');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('medium');
            expect(result.issues.length).toBe(1);
            expect(result.issues[0].severity).toBe('warning');
        });

        it('should return error for mismatched product name', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Different Product Name');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues.length).toBe(1);
            expect(result.issues[0].severity).toBe('error');
        });

        it('should return warning when no product linked to shipment', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: null };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].severity).toBe('warning');
            expect(result.issues[0].message).toContain('No product linked');
        });
    });

    describe('canAcceptDocument', () => {
        it('should allow acceptance when no blocking errors', async () => {
            validationsRepo.hasBlockingErrors.mockResolvedValue(false);

            const result = await service.canAcceptDocument('doc-123');

            expect(result.canAccept).toBe(true);
            expect(result.reason).toBeUndefined();
        });

        it('should block acceptance when errors exist', async () => {
            validationsRepo.hasBlockingErrors.mockResolvedValue(true);
            validationsRepo.getValidationCountsByDocument.mockResolvedValue({
                total: 5,
                errors: 2,
                warnings: 3,
                info: 0,
                passed: 0,
                failed: 5,
            });

            const result = await service.canAcceptDocument('doc-123');

            expect(result.canAccept).toBe(false);
            expect(result.reason).toContain('2 validation error(s)');
        });
    });

    describe('canExportShipment', () => {
        it('should allow export when no blocking errors', async () => {
            validationsRepo.shipmentHasBlockingErrors.mockResolvedValue(false);

            const result = await service.canExportShipment('ship-123');

            expect(result.canExport).toBe(true);
            expect(result.reason).toBeUndefined();
        });

        it('should block export when errors exist', async () => {
            validationsRepo.shipmentHasBlockingErrors.mockResolvedValue(true);
            validationsRepo.getValidationCountsByShipment.mockResolvedValue({
                total: 10,
                errors: 3,
                warnings: 5,
                info: 2,
                passed: 2,
                failed: 8,
            });

            const result = await service.canExportShipment('ship-123');

            expect(result.canExport).toBe(false);
            expect(result.reason).toContain('3 validation error(s)');
        });
    });

    describe('validateProductName - Extended Tests', () => {
        it('should match product using alternate name', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: 'Rotigotine Patch 6mg',
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Rotigotine Patch 6mg');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('high');
            expect(result.issues.length).toBe(0);
        });

        it('should match product using client product number', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: null,
                clientProductNumber: 'NP-6MG-001',
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Product NP-6MG-001');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('high');
        });

        it('should handle case-insensitive matching', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'NEUPRO 6MG/24H TRANSDERMAL PATCH');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('high');
        });

        it('should handle extra whitespace in product names', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Neupro  6mg/24h   Transdermal   Patch');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('high');
        });

        it('should return error when document not found', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(null);

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].message).toContain('Document not found');
        });

        it('should return error when shipment not found', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(null);

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].message).toContain('Shipment not found');
        });

        it('should handle product service errors gracefully', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockRejectedValue(new Error('Database connection failed'));

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].message).toContain('Validation error');
        });

        it('should provide suggestions for low similarity matches', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Neupro 6mg/24h Transdermal Patch',
                alternateName: 'Rotigotine Patch',
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateProductName('doc-123', 'Completely Different Product');

            expect(result.isValid).toBe(false);
            expect(result.suggestions.length).toBeGreaterThan(0);
            expect(result.suggestions).toContain('Verify the document is for the correct product');
            expect(result.suggestions.some((s) => s.includes('Rotigotine Patch'))).toBe(true);
        });
    });

    describe('validateField', () => {
        it('should route to correct validation based on type', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Test Product',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateField(
                'doc-123',
                'metadata.product_name',
                'Test Product',
                ValidationType.PRODUCT_NAME_MATCH,
            );

            expect(result.isValid).toBe(true);
            expect(validationsRepo.save).toHaveBeenCalled();
        });

        it('should return low confidence for unimplemented validation types', async () => {
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateField(
                'doc-123',
                'warehouse',
                'Test Warehouse',
                ValidationType.WAREHOUSE_APPROVAL,
            );

            expect(result.confidence).toBe('low');
            expect(result.suggestions[0]).toContain('not yet implemented');
        });

        it('should handle fabricator validation type', async () => {
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateField(
                'doc-123',
                'fabricator',
                'Test Fabricator',
                ValidationType.FABRICATOR_MATCH,
            );

            expect(result.isValid).toBe(true);
            expect(result.issues[0].message).toContain('not yet implemented');
        });

        it('should handle batch size validation type', async () => {
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateField('doc-123', 'batch_size', 1000, ValidationType.BATCH_SIZE_MATCH);

            expect(result.isValid).toBe(true);
        });

        it('should handle expiry date validation type', async () => {
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateField(
                'doc-123',
                'expiry_date',
                new Date(),
                ValidationType.EXPIRY_DATE_CALCULATION,
            );

            expect(result.isValid).toBe(true);
        });

        it('should handle DIN/NPN validation type', async () => {
            validationsRepo.save.mockResolvedValue({} as any);

            const result = await service.validateField('doc-123', 'din', '12345678', ValidationType.DIN_NPN_MATCH);

            expect(result.isValid).toBe(true);
        });
    });

    describe('getDocumentValidationSummary', () => {
        it('should return comprehensive validation summary', async () => {
            const mockValidations: Partial<DocumentFieldValidationEntity>[] = [
                {
                    id: '1',
                    documentId: 'doc-123',
                    fieldKey: 'product_name',
                    validationType: ValidationType.PRODUCT_NAME_MATCH,
                    isValid: true,
                    severity: 'info',
                    confidence: 'high',
                    message: 'Validation passed',
                    actualValue: 'Test Product',
                    autoFixable: false,
                    suggestions: [],
                    validatedAt: new Date('2024-01-01'),
                },
            ];

            const mockCounts = {
                total: 5,
                errors: 1,
                warnings: 2,
                info: 2,
                passed: 3,
                failed: 2,
            };

            validationsRepo.findByDocumentId.mockResolvedValue(mockValidations as DocumentFieldValidationEntity[]);
            validationsRepo.getValidationCountsByDocument.mockResolvedValue(mockCounts);

            const result = await service.getDocumentValidationSummary('doc-123');

            expect(result.totalValidations).toBe(5);
            expect(result.errorCount).toBe(1);
            expect(result.warningCount).toBe(2);
            expect(result.infoCount).toBe(2);
            expect(result.passed).toBe(3);
            expect(result.failed).toBe(2);
            expect(result.results).toBeDefined();
        });

        it('should handle empty validation results', async () => {
            validationsRepo.findByDocumentId.mockResolvedValue([]);
            validationsRepo.getValidationCountsByDocument.mockResolvedValue({
                total: 0,
                errors: 0,
                warnings: 0,
                info: 0,
                passed: 0,
                failed: 0,
            });

            const result = await service.getDocumentValidationSummary('doc-123');

            expect(result.totalValidations).toBe(0);
            expect(result.results.length).toBe(0);
        });
    });

    describe('getShipmentValidationSummary', () => {
        it('should return aggregated validation summary for entire shipment', async () => {
            const mockValidations: Partial<DocumentFieldValidationEntity>[] = [
                {
                    id: '1',
                    documentId: 'doc-123',
                    fieldKey: 'product_name',
                    validationType: ValidationType.PRODUCT_NAME_MATCH,
                    isValid: true,
                    severity: 'info',
                    confidence: 'high',
                    message: 'Validation passed',
                    actualValue: 'Test Product',
                    autoFixable: false,
                    suggestions: [],
                    validatedAt: new Date('2024-01-01'),
                },
                {
                    id: '2',
                    documentId: 'doc-456',
                    fieldKey: 'fabricator',
                    validationType: ValidationType.FABRICATOR_MATCH,
                    isValid: false,
                    severity: 'error',
                    confidence: 'low',
                    message: 'Fabricator mismatch',
                    expectedValue: 'Expected Fab',
                    actualValue: 'Actual Fab',
                    autoFixable: false,
                    suggestions: ['Check fabricator'],
                    validatedAt: new Date('2024-01-01'),
                },
            ];

            const mockCounts = {
                total: 10,
                errors: 2,
                warnings: 3,
                info: 5,
                passed: 7,
                failed: 3,
            };

            validationsRepo.findByShipmentId.mockResolvedValue(mockValidations as DocumentFieldValidationEntity[]);
            validationsRepo.getValidationCountsByShipment.mockResolvedValue(mockCounts);

            const result = await service.getShipmentValidationSummary('ship-123');

            expect(result.totalValidations).toBe(10);
            expect(result.errorCount).toBe(2);
            expect(result.warningCount).toBe(3);
            expect(result.passed).toBe(7);
            expect(result.failed).toBe(3);
        });
    });

    describe('clearDocumentValidations', () => {
        it('should delete all validations for a document', async () => {
            validationsRepo.deleteByDocumentId.mockResolvedValue();

            await service.clearDocumentValidations('doc-123');

            expect(validationsRepo.deleteByDocumentId).toHaveBeenCalledWith('doc-123');
        });
    });

    describe('storeValidationResult', () => {
        it('should store validation result with issues', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Expected Product',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            await service.validateProductName('doc-123', 'Different Product');

            expect(validationsRepo.save).toHaveBeenCalled();
            const savedValidation = validationsRepo.save.mock.calls[0][0];
            expect(savedValidation.documentId).toBe('doc-123');
            expect(savedValidation.isValid).toBe(false);
            expect(savedValidation.severity).toBe('error');
        });

        it('should store successful validation result', async () => {
            const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
            const mockShipment = { id: 'ship-123', productId: 'prod-123' };
            const mockProduct = {
                id: 'prod-123',
                productName: 'Test Product',
                alternateName: null,
                clientProductNumber: null,
            };

            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productsService.findOne.mockResolvedValue(mockProduct as any);
            validationsRepo.save.mockResolvedValue({} as any);

            await service.validateProductName('doc-123', 'Test Product');

            expect(validationsRepo.save).toHaveBeenCalled();
            const savedValidation = validationsRepo.save.mock.calls[0][0];
            expect(savedValidation.isValid).toBe(true);
            expect(savedValidation.message).toBe('Validation passed');
        });
    });
});
