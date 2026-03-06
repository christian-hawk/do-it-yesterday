import { Test, TestingModule } from '@nestjs/testing';
import { FieldValidationService } from './field-validation.service';
import { DocumentFieldValidationsRepository } from '../repositories/document-field-validations.repository';
import { ShipmentDocumentsRepository } from '../repositories/shipment-documents.repository';
import { ShipmentsRepository } from '../repositories/shipments.repository';
import { ProductService } from '@qc/modules/products/services/products.service';
import { ManufacturerValidator } from '../validators/manufacturer-validator';
import { ProductValidator } from '../validators/product-validator';
import { DocumentValidator } from '../validators/document-validator';
import { SpecificationValidator } from '../validators/specification-validator';
import { GeminiService } from '@qc/modules/document-comparison/gemini.service';
import { ValidationType } from '../interfaces/validation.interface';
import { DocumentFieldValidationEntity } from '../entities/document-field-validation.entity';

describe('FieldValidationService', () => {
    let service: FieldValidationService;
    let validationsRepo: jest.Mocked<DocumentFieldValidationsRepository>;
    let shipmentDocsRepo: jest.Mocked<ShipmentDocumentsRepository>;
    let shipmentsRepo: jest.Mocked<ShipmentsRepository>;
    let productsService: jest.Mocked<ProductService>;
    let productValidator: any;

    const mockDocument = { id: 'doc-123', shipmentId: 'ship-123' };
    const mockShipment = { id: 'ship-123', productId: 'prod-123', customer: 'cust-123' };
    const mockShipmentNoProduct = { id: 'ship-123', productId: null, customer: 'cust-123' };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                FieldValidationService,
                {
                    provide: DocumentFieldValidationsRepository,
                    useValue: {
                        save: jest.fn().mockResolvedValue({}),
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
                        update: jest.fn(),
                        manager: { query: jest.fn().mockResolvedValue([]) },
                    },
                },
                {
                    provide: ProductService,
                    useValue: {
                        findOne: jest.fn(),
                    },
                },
                {
                    provide: ManufacturerValidator,
                    useValue: {
                        validate: jest.fn().mockResolvedValue([]),
                        validateManufacturerName: jest.fn().mockResolvedValue({
                            isValid: true,
                            confidence: 'high',
                            issues: [],
                            suggestions: [],
                        }),
                        validateManufacturerAddress: jest.fn().mockResolvedValue({
                            isValid: true,
                            confidence: 'high',
                            issues: [],
                            suggestions: [],
                        }),
                    },
                },
                {
                    provide: ProductValidator,
                    useValue: {
                        validate: jest.fn().mockResolvedValue([]),
                        validateProductName: jest.fn().mockResolvedValue({
                            result: {
                                isValid: true,
                                confidence: 'high',
                                issues: [],
                                suggestions: [],
                            },
                            productId: 'prod-123',
                        }),
                        validateDinNpn: jest.fn().mockResolvedValue({
                            isValid: true,
                            confidence: 'high',
                            issues: [],
                            suggestions: [],
                        }),
                        validateStrengthDosage: jest.fn().mockResolvedValue({
                            isValid: true,
                            confidence: 'high',
                            issues: [],
                            suggestions: [],
                        }),
                    },
                },
                {
                    provide: DocumentValidator,
                    useValue: { validate: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: SpecificationValidator,
                    useValue: { validate: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: GeminiService,
                    useValue: {
                        semanticCompareTestResult: jest.fn().mockResolvedValue({
                            matches: true,
                            confidence: 'high',
                            reasoning: 'Test result meets specification',
                        }),
                        batchSemanticCompareTestResults: jest.fn().mockResolvedValue([]),
                    },
                },
            ],
        }).compile();

        service = module.get<FieldValidationService>(FieldValidationService);
        validationsRepo = module.get(DocumentFieldValidationsRepository);
        shipmentDocsRepo = module.get(ShipmentDocumentsRepository);
        shipmentsRepo = module.get(ShipmentsRepository);
        productsService = module.get(ProductService);
        productValidator = module.get(ProductValidator);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('validateProductName', () => {
        it('should return high confidence match for exact product name', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: true,
                    confidence: 'high',
                    issues: [],
                    suggestions: [],
                },
                productId: 'prod-123',
            });

            const result = await service.validateProductName('doc-123', 'Neupro 6mg/24h Transdermal Patch');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('high');
            expect(result.issues.length).toBe(0);
        });

        it('should return medium confidence for similar product name', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'product_name',
                            message: 'Partial match found',
                            autoFixable: false,
                        },
                    ],
                    suggestions: [],
                },
                productId: 'prod-123',
            });

            const result = await service.validateProductName('doc-123', 'Neupro 6mg Patch');

            expect(result.isValid).toBe(true);
            expect(result.confidence).toBe('medium');
            expect(result.issues.length).toBe(1);
            expect(result.issues[0].severity).toBe('warning');
        });

        it('should return error for mismatched product name', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'error',
                            field: 'product_name',
                            message: 'Product name mismatch',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Check product name'],
                },
                productId: null,
            });

            const result = await service.validateProductName('doc-123', 'Different Product Name');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues.length).toBe(1);
            expect(result.issues[0].severity).toBe('error');
        });

        it('should return warning when no customer linked to shipment', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue({ id: 'ship-123', productId: null, customer: null } as any);

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].severity).toBe('warning');
            expect(result.issues[0].message).toContain('No customer linked');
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
        it('should delegate to productValidator with customer and shipment id', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);

            await service.validateProductName('doc-123', 'Rotigotine Patch 6mg');

            expect(productValidator.validateProductName).toHaveBeenCalledTimes(1);
            const callArgs = productValidator.validateProductName.mock.calls[0];
            expect(callArgs[0]).toBe('cust-123');
            expect(callArgs[1]).toBe('ship-123');
            expect(callArgs[2]).toBe('Rotigotine Patch 6mg');
        });

        it('should auto-link product when high confidence and no existing productId', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipmentNoProduct as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: true,
                    confidence: 'high',
                    issues: [],
                    suggestions: [],
                },
                productId: 'prod-new',
            });

            await service.validateProductName('doc-123', 'Test Product');

            expect(shipmentsRepo.update).toHaveBeenCalledTimes(1);
            const updateArgs = (shipmentsRepo.update as jest.Mock).mock.calls[0];
            expect(updateArgs[1].productId).toBe('prod-new');
        });

        it('should NOT auto-link product when medium confidence', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipmentNoProduct as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: true,
                    confidence: 'medium',
                    issues: [{ severity: 'warning', field: 'product_name', message: 'Partial match', autoFixable: false }],
                    suggestions: [],
                },
                productId: 'prod-new',
            });

            await service.validateProductName('doc-123', 'Test Product');

            expect(shipmentsRepo.update).not.toHaveBeenCalled();
        });

        it('should handle case-insensitive matching (delegated to validator)', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);

            await service.validateProductName('doc-123', 'NEUPRO 6MG/24H TRANSDERMAL PATCH');

            expect(productValidator.validateProductName).toHaveBeenCalledTimes(1);
            const callArgs = productValidator.validateProductName.mock.calls[0];
            expect(callArgs[2]).toBe('NEUPRO 6MG/24H TRANSDERMAL PATCH');
        });

        it('should return error when document not found', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(null);

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].message).toContain('Document not found');
        });

        it('should return error when shipment not found', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(null);

            const result = await service.validateProductName('doc-123', 'Some Product');

            expect(result.isValid).toBe(false);
            expect(result.confidence).toBe('low');
            expect(result.issues[0].message).toContain('Shipment not found');
        });

        it('should provide suggestions from validator for low similarity matches', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'error',
                            field: 'product_name',
                            message: 'No match found',
                            autoFixable: false,
                        },
                    ],
                    suggestions: [
                        'Verify the document is for the correct product',
                        'Did you mean: Rotigotine Patch',
                    ],
                },
                productId: null,
            });

            const result = await service.validateProductName('doc-123', 'Completely Different Product');

            expect(result.isValid).toBe(false);
            expect(result.suggestions.length).toBeGreaterThan(0);
            expect(result.suggestions).toContain('Verify the document is for the correct product');
        });
    });

    describe('validateField', () => {
        it('should route to correct validation based on type', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);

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
            const result = await service.validateField(
                'doc-123',
                'fabricator',
                'Test Fabricator',
                ValidationType.FABRICATOR_MATCH,
            );

            expect(result.isValid).toBe(true);
            // After refactor, fabricator returns "Simple check" info message
            expect(result.issues[0].message).toContain('Fabricator name is present');
        });

        it('should handle batch size validation type', async () => {
            const result = await service.validateField('doc-123', 'batch_size', 1000, ValidationType.BATCH_SIZE_MATCH);

            expect(result.isValid).toBe(true);
        });

        it('should handle expiry date validation type', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);

            // manager.query returns empty array (no expiry date fields to compare)
            const result = await service.validateField(
                'doc-123',
                'expiry_date',
                new Date(),
                ValidationType.EXPIRY_DATE_CALCULATION,
            );

            // With no reference expiry dates found, result is isValid: false with warning
            expect(result.confidence).toBeDefined();
        });

        it('should handle DIN/NPN validation type', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateDinNpn.mockResolvedValue({
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions: [],
            });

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

    describe('storeValidationResult (tested through validateField)', () => {
        it('should store validation result with issues via validateField', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'error',
                            field: 'product_name',
                            message: 'Product name mismatch',
                            autoFixable: false,
                        },
                    ],
                    suggestions: [],
                },
                productId: null,
            });

            await service.validateField('doc-123', 'product_name', 'Different Product', ValidationType.PRODUCT_NAME_MATCH);

            expect(validationsRepo.save).toHaveBeenCalled();
            const savedValidation = validationsRepo.save.mock.calls[0][0];
            expect(savedValidation.documentId).toBe('doc-123');
            expect(savedValidation.isValid).toBe(false);
            expect(savedValidation.severity).toBe('error');
        });

        it('should store successful validation result via validateField', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            productValidator.validateProductName.mockResolvedValue({
                result: {
                    isValid: true,
                    confidence: 'high',
                    issues: [],
                    suggestions: [],
                },
                productId: 'prod-123',
            });

            await service.validateField('doc-123', 'product_name', 'Test Product', ValidationType.PRODUCT_NAME_MATCH);

            expect(validationsRepo.save).toHaveBeenCalled();
            const savedValidation = validationsRepo.save.mock.calls[0][0];
            expect(savedValidation.isValid).toBe(true);
            expect(savedValidation.message).toBe('Validation passed');
        });
    });

    describe('validatePipPackagingComponent', () => {
        it('should return "No labels/inserts found" when no components exist', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            (shipmentsRepo.manager.query as jest.Mock).mockResolvedValue([]);

            const result = await service.validatePipPackagingComponent('doc-123', 'CODE-001', {}, 'Insert');

            expect(result.isValid).toBe(false);
            expect(result.issues[0].message).toContain('No labels/inserts found');
        });

        it('should return "Label/insert not found" when type/code mismatch', async () => {
            shipmentDocsRepo.findOne.mockResolvedValue(mockDocument as any);
            shipmentsRepo.findOne.mockResolvedValue(mockShipment as any);
            (shipmentsRepo.manager.query as jest.Mock).mockResolvedValue([
                { component_type: 'Insert', component_number_code: 'OTHER-CODE', revision: '01' },
            ]);

            const result = await service.validatePipPackagingComponent('doc-123', 'CODE-001', {}, 'Insert');

            expect(result.isValid).toBe(false);
            expect(result.issues[0].message).toContain('Label/insert not found in MPD');
        });
    });
});
