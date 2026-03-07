import { Injectable, Logger } from '@nestjs/common';
import {
    ValidationResult,
    ValidationIssue,
    ValidationType,
    ValidationOptions,
    ValidationSummary,
    ValidationConfidence,
} from '../interfaces/validation.interface';
import { DocumentFieldValidationsRepository } from '../repositories/document-field-validations.repository';
import { DocumentFieldValidationEntity } from '../entities/document-field-validation.entity';
import { ShipmentDocumentsRepository } from '../repositories/shipment-documents.repository';
import { ShipmentsRepository } from '../repositories/shipments.repository';
import { ProductService } from '@qc/modules/products/services/products.service';
import { ManufacturerValidator, ProductValidator, DocumentValidator, SpecificationValidator } from '../validators';
import { calculateSimilarity, normalizeString } from '../utils/fuzzy-matching.util';
import { GeminiService } from '@qc/modules/document-comparison/gemini.service';

type NumericInterval = {
    min: number | null;
    minInclusive: boolean;
    max: number | null;
    maxInclusive: boolean;
};

/**
 * Service for validating parsed document fields against Master Product Database
 * and Client Information Records
 *
 * This service now delegates to specialized validators for better code organization
 */
@Injectable()
export class FieldValidationService {
    private readonly logger = new Logger(FieldValidationService.name);

    // Document type display name mapping for cleaner validation messages
    private readonly documentTypeDisplayNames: Record<string, string> = {
        CertificateOfAnalysis: 'COA',
        CertificateOfConformance: 'COC',
        CertificateOfManufacture: 'COM',
        BatchCertificate: 'Batch Certificate',
        ReceivingInspectionForm: 'Receiving Report',
        PhysicalInspectionChecklist: 'QR-014',
    };

    constructor(
        private readonly validationsRepo: DocumentFieldValidationsRepository,
        private readonly shipmentDocsRepo: ShipmentDocumentsRepository,
        private readonly shipmentsRepo: ShipmentsRepository,
        private readonly productsService: ProductService,
        private readonly manufacturerValidator: ManufacturerValidator,
        private readonly productValidator: ProductValidator,
        private readonly documentValidator: DocumentValidator,
        private readonly specificationValidator: SpecificationValidator,
        private readonly geminiService: GeminiService,
    ) {}

    /**
     * Get shipment and document for validation
     * Helper method to reduce code duplication
     */
    private async getShipmentAndDocument(documentId: string) {
        const document = await this.shipmentDocsRepo.findOne({
            where: { id: documentId },
        });

        if (!document) {
            return { document: null, shipment: null, error: 'Document not found' };
        }

        const shipment = await this.shipmentsRepo.findOne({
            where: { id: (document as any).shipmentId },
        });

        if (!shipment) {
            return { document, shipment: null, error: 'Shipment not found' };
        }

        return { document, shipment, error: null };
    }

    toDateOnly(d: Date) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }

    formatDateYYYYMMDD(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    async validateManufacturingDateMatch(
        documentId: string,
        manufacturingDate: Date | string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('manufacturing_date', error || 'Shipment not found');
        }

        const manufacturingDateFieldKeys = [
            'product_information.manufacturing_date',
            'critical_business_fields.manufacturing_date',
            'manufacturing_dates.date_of_manufacture',
            'manufacturing_date',
        ];

        const manufacturingDateStr = String(manufacturingDate);
        const multipleValueWarning = this.createMultipleValueWarning('manufacturing_date', manufacturingDateStr);

        try {
            const referenceFields = await this.shipmentsRepo.manager.query(
                `SELECT dpf.field_key, dpf.value_date, dpf.accepted_value_date, dpf.value_text, dpf.accepted_value_text, sd.type as document_type
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON sd.id = dpf.document_id
                 WHERE sd.shipment_id = $1
                   AND sd.id <> $2
                   AND dpf.field_key = ANY($3)
                   AND (dpf.value_date IS NOT NULL OR dpf.value_text IS NOT NULL)`,
                [shipment.id, documentId, manufacturingDateFieldKeys],
            );

            if (!referenceFields || referenceFields.length === 0) {
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'manufacturing_date',
                            message: 'No manufacturing date found in other documents to compare against',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Ensure comparison documents contain manufacturing date information'],
                };
            }

            const providedDate = new Date(manufacturingDate);
            if (Number.isNaN(providedDate.getTime())) {
                return {
                    isValid: false,
                    confidence: 'high',
                    issues: [
                        {
                            severity: 'error',
                            field: 'manufacturing_date',
                            message: 'Invalid manufacturing date format',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Provide a valid date format'],
                };
            }

            const issues: ValidationIssue[] = [];
            let hasAnyParseableReference = false;
            let hasMismatch = false;

            for (const field of referenceFields) {
                const parsedDate =
                    field.accepted_value_date || field.accepted_value_text || field.value_date || field.value_text;
                if (!parsedDate) continue;

                const referenceDate = new Date(parsedDate);
                if (Number.isNaN(referenceDate.getTime())) {
                    this.logger.warn(`Invalid manufacturing date format in ${field.document_type}: ${parsedDate}`);
                    continue;
                }

                hasAnyParseableReference = true;

                const providedDateOnly = this.toDateOnly(providedDate);
                const referenceDateOnly = this.toDateOnly(referenceDate);

                if (providedDateOnly.getTime() === referenceDateOnly.getTime()) continue;

                const diffTime = Math.abs(providedDateOnly.getTime() - referenceDateOnly.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                hasMismatch = true;

                issues.push({
                    severity: diffDays <= 7 ? 'warning' : 'error',
                    field: 'manufacturing_date',
                    message: `Manufacturing date mismatch: provided ${providedDate.toISOString().split('T')[0]}, but ${this.documentTypeDisplayNames[field.document_type] || field.document_type || 'reference document'} shows ${this.formatDateYYYYMMDD(referenceDateOnly)} (${diffDays} days difference)`,
                    expected: referenceDate.toISOString().split('T')[0],
                    actual: providedDate.toISOString().split('T')[0],
                    autoFixable: false,
                });
            }

            if (!hasAnyParseableReference) {
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'manufacturing_date',
                            message:
                                'Manufacturing date found in other documents, but could not parse reference values for comparison',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Ensure manufacturing dates in other documents are in a valid date format'],
                };
            }

            if (multipleValueWarning) {
                issues.push(multipleValueWarning);
            }

            if (!hasMismatch) {
                return {
                    isValid: true,
                    confidence: 'high',
                    issues: multipleValueWarning ? [multipleValueWarning] : [],
                    suggestions: [],
                };
            }

            return {
                isValid: false,
                confidence: 'high',
                issues,
                suggestions: ['Verify the manufacturing date matches the information in the other documents'],
            };
        } catch (err) {
            this.logger.error(`Error validating manufacturing date: ${err.message}`, err.stack);
            return this.createErrorResult('manufacturing_date', `Validation error: ${err.message}`);
        }
    }

    /**
     * Validate a single field value against expected data
     */
    async validateField(
        documentId: string,
        fieldKey: string,
        fieldValue: any,
        validationType: ValidationType,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logger.log(`Validating field ${fieldKey} for document ${documentId} (type: ${validationType})`);

        let result: ValidationResult;

        switch (validationType) {
            case ValidationType.PRODUCT_NAME_MATCH:
                result = await this.validateProductName(documentId, fieldValue, options);
                break;

            case ValidationType.FABRICATOR_MATCH:
                result = await this.validateFabricator(documentId, fieldValue, options);
                break;

            case ValidationType.BATCH_SIZE_MATCH:
                result = await this.validateBatchSize(documentId, fieldValue, options);
                break;

            case ValidationType.EXPIRY_DATE_CALCULATION:
                result = await this.validateExpiryCalculation(documentId, fieldValue, options);
                break;

            case ValidationType.MANUFACTURING_DATE_MATCH:
                result = await this.validateManufacturingDateMatch(documentId, fieldValue, options);
                break;

            case ValidationType.DIN_NPN_MATCH:
                result = await this.validateDinNpn(documentId, fieldValue, options);
                break;

            // Receiving Report validations
            case ValidationType.CARRIER_APPROVAL:
                result = await this.validateCarrierApproval(documentId, fieldValue, options);
                break;

            case ValidationType.PACKAGE_SIZE_MATCH:
                result = await this.validatePackageSize(documentId, fieldValue, options);
                break;

            case ValidationType.INSPECTION_CONDITIONS:
                result = await this.validateInspectionConditions(documentId, fieldValue, options);
                break;

            case ValidationType.CROSS_DOCUMENT_LOT_NUMBER:
                result = await this.validateCrossDocumentLotNumber(documentId, fieldValue, options);
                break;

            // Batch Certificate validations
            case ValidationType.STRENGTH_DOSAGE_MATCH:
                result = await this.validateStrengthDosage(documentId, fieldValue, options);
                break;

            case ValidationType.MANUFACTURER_SITE_MATCH:
                result = await this.validateManufacturerSite(documentId, fieldValue, options);
                break;

            case ValidationType.MANUFACTURER_ADDRESS_MATCH:
                result = await this.validateManufacturerAddress(documentId, fieldValue, options);
                break;

            case ValidationType.SHIPMENT_PRODUCT_CONSISTENCY:
                result = await this.validateShipmentProductConsistency(documentId, fieldValue, options);
                break;

            // Certificate of Conformance validations
            case ValidationType.COC_MANUFACTURER_NAME:
                result = await this.validateCocManufacturerName(documentId, fieldValue, options);
                break;

            case ValidationType.COC_MANUFACTURER_ADDRESS:
                result = await this.validateManufacturerAddress(documentId, fieldValue, options);
                break;

            case ValidationType.COC_PRODUCT_DESCRIPTION:
                result = await this.validateCocProductDescription(documentId, fieldValue, options);
                break;

            case ValidationType.COC_CERTIFICATION_STANDARDS:
                result = await this.validateCocCertificationStandards(documentId, fieldValue, options);
                break;

            case ValidationType.COC_REGULATORY_NUMBERS:
                result = await this.validateDinNpn(documentId, fieldValue, options);
                break;

            case ValidationType.COC_LOT_NUMBER_CONSISTENCY:
                result = await this.validateCrossDocumentLotNumber(documentId, fieldValue, options);
                break;

            // Certificate of Manufacture validations
            case ValidationType.COM_PRODUCT_NAME:
                result = await this.validateComProductName(documentId, fieldValue, options);
                break;

            case ValidationType.COM_STRENGTH_POTENCY:
                result = await this.validateComStrengthPotency(documentId, fieldValue, options);
                break;

            case ValidationType.COM_PACKAGE_SIZE_TYPE:
                result = await this.validateComPackageSizeType(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MARKETING_AUTH_NUMBER:
                result = await this.validateComMarketingAuthNumber(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MANUFACTURING_SITE_NAME:
                result = await this.validateComManufacturingSiteName(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MANUFACTURING_SITE_ADDRESS:
                result = await this.validateComManufacturingSiteAddress(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MASTER_MANUFACTURING_DOC:
                result = await this.validateComMasterManufacturingDoc(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MASTER_MANUFACTURING_REVISION:
                result = await this.validateComMasterManufacturingRevision(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MASTER_PACKAGING_DOC:
                result = await this.validateComMasterPackagingDoc(documentId, fieldValue, options);
                break;

            case ValidationType.COM_MASTER_PACKAGING_REVISION:
                result = await this.validateComMasterPackagingRevision(documentId, fieldValue, options);
                break;

            case ValidationType.COM_LOT_NUMBER_CONSISTENCY:
                result = await this.validateComLotNumberConsistency(documentId, fieldValue, options);
                break;

            // Physical Inspection Photo validations - Simplified OCR extraction
            case ValidationType.PIP_DIN:
                result = await this.validateDinNpn(documentId, fieldValue, options);
                break;

            case ValidationType.PIP_NPN:
                result = await this.validateDinNpn(documentId, fieldValue, options);
                break;

            case ValidationType.PIP_LOT_NUMBER:
                result = await this.validateCrossDocumentLotNumber(documentId, fieldValue, options);
                break;

            case ValidationType.PIP_EXPIRY_DATE:
                result = await this.validateExpiryCalculation(documentId, fieldValue, options);
                break;

            case ValidationType.PIP_LABEL_CODE:
                result = await this.validatePipLabelCode(documentId, fieldValue, options);
                break;

            case ValidationType.EXPIRY_DATE_SHOWN:
                result = await this.validateExpiryDateShown(documentId, fieldValue, options);
                break;

            case ValidationType.UNIQUE_IDENTIFIER_DESCRIPTION_MATCH:
                result = await this.validateUniqueIdentifierDescriptionMatch(
                    documentId,
                    String(fieldValue || ''),
                    options,
                );
                break;

            case ValidationType.TEST_RESULTS_SPECIFICATION_MATCH:
                result = await this.validateTestResultsSpecificationMatch(
                    documentId,
                    fieldKey,
                    String(fieldValue),
                    options,
                );
                break;

            case ValidationType.TEST_RESULTS_REQUIREMENTS_COUNT:
                result = await this.validateTestResultsRequirementsCount(documentId, options);
                break;

            case ValidationType.TESTING_LABORATORY_MATCH:
                result = await this.validateTestingLaboratory(documentId, options);
                break;

            case ValidationType.TESTING_LABORATORY_ADDRESS_MATCH:
                result = await this.validateTestingLaboratoryAddress(documentId, options);
                break;

            case ValidationType.FINISHED_PRODUCT_SPEC_MATCH:
                result = await this.validateFinishedProductSpecMatch(documentId, options, fieldKey, fieldValue);
                break;

            default:
                this.logger.warn(`Validation type ${validationType} not yet implemented`);
                result = {
                    isValid: true,
                    confidence: 'low',
                    issues: [],
                    suggestions: [`Validation type ${validationType} not yet implemented`],
                };
        }

        // Store validation result
        await this.storeValidationResult(documentId, fieldKey, validationType, result, fieldValue);

        return result;
    }

    async validateTestResultsSpecificationMatch(
        documentId: string,
        fieldKey: string,
        rowJson: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('test_results', error || 'Shipment not found');
        }
        this.logger.log(`Validating Test result specificatiosn for document: ${documentId}`);
        if (!shipment.productId) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_results',
                        message:
                            'No product linked to shipment. Cannot validate COA test results against product testing requirements.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Link a product to this shipment to enable test result validation'],
            };
        }

        let row: any;
        try {
            row = JSON.parse(rowJson);
        } catch {
            return this.createErrorResult('test_results', 'Invalid test result row JSON (expected an object)');
        }

        if (!row || typeof row !== 'object' || Array.isArray(row)) {
            return this.createErrorResult('test_results', 'Invalid test result row (expected an object)');
        }

        // Helper function to extract value from nested structure {value, reasoning, confidence}
        const extractValue = (field: any): string => {
            if (!field) return '';
            if (typeof field === 'string') return field.trim();
            if (typeof field === 'object' && field.value !== undefined) {
                return String(field.value || '').trim();
            }
            return String(field).trim();
        };

        const parsedMethod = extractValue(row.method || row.test_method);
        const parsedResult = extractValue(row.result);
        const parsedParameter = extractValue(row.parameter || row.test || row.name);
        const parsedUnits = extractValue(row.units);
        const parsedRowSpecification = extractValue(row.specification || row.test_specification);

        if (!parsedMethod) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_method',
                        message:
                            'Test result row is missing a test method. Cannot match to product testing requirements.',
                        actual: rowJson,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Ensure COA extraction includes a "method" column'],
            };
        }

        if (!parsedResult) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'test_result',
                        message: `Missing test result for method "${parsedMethod}"${parsedParameter ? ` (${parsedParameter})` : ''}.`,
                        actual: parsedResult,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Verify COA extraction for this test row'],
            };
        }

        // Get testing category from document if available
        const document = await this.shipmentDocsRepo.findOne({
            where: { id: documentId },
        });

        let testingCategoryFilter = '';

        if (document?.testingCategory) {
            switch (document.testingCategory) {
                case 'RELEASE':
                    testingCategoryFilter = ' AND is_release = true';
                    break;
                case 'FULL':
                    testingCategoryFilter = ' AND is_full = true';
                    break;
                case 'CONFIRMATORY':
                    testingCategoryFilter = ' AND is_confirmatory = true';
                    break;
                case 'IDENTITY':
                    testingCategoryFilter = ' AND is_identity = true';
                    break;
                default:
                    testingCategoryFilter = ' AND is_release = true';
                    break;
            }
        }

        const requirements: Array<{
            test_method: string;
            test_description: string | null;
            test_specifications: string | null;
            testing_organization_id: string | null;
        }> = await this.shipmentsRepo.manager.query(
            `SELECT test_method, test_specifications, test_description, testing_organization_id
                 FROM product_testing_requirements
                 WHERE product_id = $1
                   AND deleted_at IS NULL${testingCategoryFilter}`,
            [shipment.productId],
        );

        if (!requirements || requirements.length === 0) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_results',
                        message:
                            'No product testing requirements exist for this product. Cannot validate COA test results.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Add product testing requirements for this product'],
            };
        }

        const normalizedParsedMethod = normalizeString(parsedMethod);
        const normalizedParsedDescription = parsedParameter ? normalizeString(parsedParameter) : '';

        const matchedRequirement = requirements.find((req) => {
            const methodMatches = normalizeString(String(req.test_method || '')) === normalizedParsedMethod;
            if (!methodMatches) {
                return false;
            }

            if (normalizedParsedDescription) {
                const descMatches = normalizeString(String(req.test_description || '')) === normalizedParsedDescription;
                if (!descMatches) {
                    return false;
                }
            }

            return true;
        });

        if (!matchedRequirement) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_method',
                        message: `No matching product testing requirement found for COA method "${parsedMethod}". parameter: ${parsedParameter}`,
                        actual: parsedMethod,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    'Add this test method to product testing requirements or update method naming for consistency',
                ],
            };
        }

        const mpdSpec = String(matchedRequirement.test_specifications || '').trim();
        if (!mpdSpec) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_specifications',
                        message: `Test specifications are missing in product testing requirements for method "${matchedRequirement.test_method}". parameter: ${matchedRequirement.test_description}`,
                        expected: 'Non-empty test specifications',
                        actual: matchedRequirement.test_specifications,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Populate test specifications in product testing requirements'],
            };
        }

        this.logger.log(`parsed result: ${parsedResult} ->> test specification: ${mpdSpec}`);
        const comparison = await this.compareTestResultToSpecification(
            mpdSpec,
            parsedResult,
            parsedUnits,
            false,
            parsedRowSpecification || undefined,
        );
        const issues = [...comparison.issues];

        if (parsedParameter && !matchedRequirement.test_description) {
            issues.push({
                severity: 'info',
                field: 'test_description',
                message:
                    'COA provides a test description, but MPD product testing requirement has no description to compare.',
                expected: 'Non-empty test description in MPD',
                actual: parsedParameter,
                autoFixable: false,
            });
        }

        return {
            isValid: comparison.isValid,
            confidence: comparison.confidence,
            issues,
            suggestions: comparison.suggestions.length
                ? comparison.suggestions
                : [
                      `Matched requirement method: "${matchedRequirement.test_method}"${parsedParameter ? ` (${parsedParameter})` : ''}`,
                  ],
        };
    }

    /**
     * Batch validate multiple test results against specifications using a single LLM call.
     * Much more efficient than validating each test individually.
     */
    async validateTestResultsSpecificationMatchBatch(
        documentId: string,
        testRows: Array<{ fieldKey: string; rowJson: string }>,
        validationType: ValidationType,
    ): Promise<Map<string, ValidationResult>> {
        const results = new Map<string, ValidationResult>();

        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            // Return error for all tests
            const errorResult = this.createErrorResult('test_results', error || 'Shipment not found');
            testRows.forEach((t) => results.set(t.fieldKey, errorResult));
            return results;
        }

        if (!shipment.productId) {
            const noProductResult: ValidationResult = {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_results',
                        message:
                            'No product linked to shipment. Cannot validate COA test results against product testing requirements.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Link a product to this shipment to enable test result validation'],
            };
            testRows.forEach((t) => results.set(t.fieldKey, noProductResult));
            return results;
        }

        // Get testing category filter
        const document = await this.shipmentDocsRepo.findOne({
            where: { id: documentId },
        });

        let testingCategoryFilter = '';
        if (document?.testingCategory) {
            switch (document.testingCategory) {
                case 'RELEASE':
                    testingCategoryFilter = ' AND is_release = true';
                    break;
                case 'FULL':
                    testingCategoryFilter = ' AND is_full = true';
                    break;
                case 'CONFIRMATORY':
                    testingCategoryFilter = ' AND is_confirmatory = true';
                    break;
                case 'IDENTITY':
                    testingCategoryFilter = ' AND is_identity = true';
                    break;
                default:
                    testingCategoryFilter = ' AND is_release = true';
                    break;
            }
        }

        // Get all product testing requirements once
        const requirements: Array<{
            test_method: string;
            test_description: string | null;
            test_specifications: string | null;
            testing_organization_id: string | null;
        }> = await this.shipmentsRepo.manager.query(
            `SELECT test_method, test_specifications, test_description, testing_organization_id
                 FROM product_testing_requirements
                 WHERE product_id = $1
                   AND deleted_at IS NULL${testingCategoryFilter}`,
            [shipment.productId],
        );

        if (!requirements || requirements.length === 0) {
            const noRequirementsResult: ValidationResult = {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_results',
                        message:
                            'No product testing requirements exist for this product. Cannot validate COA test results.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Add product testing requirements for this product'],
            };
            testRows.forEach((t) => results.set(t.fieldKey, noRequirementsResult));
            return results;
        }

        // Parse all test rows and match with requirements
        const batchTestCases: Array<{
            fieldKey: string;
            specification: string;
            parsedRowSpecification: string;
            result: string;
            units?: string;
            matchedRequirement: any;
            parsedRow: any;
        }> = [];

        const helper = {
            extractValue: (field: any): string => {
                if (!field) return '';
                if (typeof field === 'string') return field.trim();
                if (typeof field === 'object' && field.value !== undefined) {
                    return String(field.value || '').trim();
                }
                return String(field).trim();
            },
        };

        for (const testRow of testRows) {
            let row: any;
            try {
                row = JSON.parse(testRow.rowJson);
            } catch {
                results.set(
                    testRow.fieldKey,
                    this.createErrorResult('test_results', 'Invalid test result row JSON (expected an object)'),
                );
                continue;
            }

            if (!row || typeof row !== 'object' || Array.isArray(row)) {
                results.set(
                    testRow.fieldKey,
                    this.createErrorResult('test_results', 'Invalid test result row (expected an object)'),
                );
                continue;
            }

            const parsedMethod = helper.extractValue(row.method || row.test_method);
            const parsedResult = helper.extractValue(row.result);
            const parsedParameter = helper.extractValue(row.parameter || row.test || row.name);
            const parsedUnits = helper.extractValue(row.units);
            const parsedRowSpecification = helper.extractValue(row.specification || row.test_specification);

            if (!parsedMethod || !parsedResult) {
                results.set(testRow.fieldKey, {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: !parsedMethod ? 'test_method' : 'test_result',
                            message: !parsedMethod
                                ? 'Test result row is missing a test method.'
                                : 'Test result row is missing a result value.',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Ensure COA extraction includes all required fields'],
                });
                continue;
            }

            // Match with requirement
            const normalizedParsedMethod = normalizeString(parsedMethod);
            const normalizedParsedDescription = parsedParameter ? normalizeString(parsedParameter) : '';

            const matchedRequirement = requirements.find((req) => {
                const methodMatches = normalizeString(String(req.test_method || '')) === normalizedParsedMethod;
                if (!methodMatches) return false;

                if (normalizedParsedDescription) {
                    const descMatches =
                        normalizeString(String(req.test_description || '')) === normalizedParsedDescription;
                    if (!descMatches) return false;
                }

                return true;
            });

            if (!matchedRequirement || !matchedRequirement.test_specifications) {
                results.set(testRow.fieldKey, {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: !matchedRequirement ? 'test_method' : 'test_specifications',
                            message: !matchedRequirement
                                ? `No matching product testing requirement found for COA method "${parsedMethod}".`
                                : `Test specifications are missing in product testing requirements for method "${matchedRequirement.test_method}".`,
                            autoFixable: false,
                        },
                    ],
                    suggestions: !matchedRequirement
                        ? ['Add this test method to product testing requirements']
                        : ['Populate test specifications in product testing requirements'],
                });
                continue;
            }

            // Add to batch for LLM validation
            batchTestCases.push({
                fieldKey: testRow.fieldKey,
                specification: matchedRequirement.test_specifications,
                parsedRowSpecification,
                result: parsedResult,
                units: parsedUnits,
                matchedRequirement,
                parsedRow: row,
            });
        }

        // Batch validate with LLM if we have any valid test cases
        const llmEnabled = process.env.ENABLE_LLM_VALIDATION !== 'false';
        if (batchTestCases.length > 0 && llmEnabled) {
            this.logger.log(
                `Batch validating ${batchTestCases.length} test results using LLM for document ${documentId}`,
            );

            try {
                const llmResults = await this.geminiService.batchSemanticCompareTestResults(
                    batchTestCases.map((tc, idx) => ({
                        testId: String(idx),
                        specification: tc.specification,
                        coaSpecification: tc.parsedRowSpecification || undefined,
                        result: tc.result,
                        units: tc.units,
                    })),
                );

                // Map LLM results back to validation results
                llmResults.forEach((llmResult, idx) => {
                    const testCase = batchTestCases[idx];
                    const issues: ValidationIssue[] = llmResult.matches
                        ? []
                        : [
                              {
                                  severity: llmResult.confidence === 'high' ? 'error' : 'warning',
                                  field: 'test_result',
                                  message: `Test result does not meet specification: ${llmResult.reasoning}`,
                                  expected: testCase.specification,
                                  actual: testCase.result,
                                  autoFixable: false,
                              },
                          ];

                    if (testCase.parsedRowSpecification && llmResult.specificationMatches === false) {
                        issues.push({
                            severity: 'error',
                            field: 'specification',
                            message:
                                `COA specification "${testCase.parsedRowSpecification}" does not match MPD specification "${testCase.specification}" for method "${testCase.matchedRequirement.test_method}". Fix the specification under MPD to ensure traceability. ${llmResult.specificationReasoning ?? ''}`.trim(),
                            expected: testCase.specification,
                            actual: testCase.parsedRowSpecification,
                            autoFixable: false,
                        });
                    }

                    results.set(testCase.fieldKey, {
                        isValid: llmResult.matches && issues.length === 0,
                        confidence: llmResult.confidence,
                        issues,
                        suggestions: [llmResult.reasoning],
                    });
                });

                this.logger.log(
                    `Batch validation complete: ${llmResults.filter((r) => r.matches).length}/${llmResults.length} tests passed`,
                );
            } catch (error) {
                this.logger.error(
                    `Batch LLM validation failed: ${error.message}. Falling back to individual validation.`,
                );

                // Fallback: validate individually using rule-based only (LLM already failed)
                for (const testCase of batchTestCases) {
                    try {
                        const comparison = await this.compareTestResultToSpecification(
                            testCase.specification,
                            testCase.result,
                            testCase.units,
                            true,
                        );
                        results.set(testCase.fieldKey, {
                            isValid: comparison.isValid,
                            confidence: comparison.confidence,
                            issues: comparison.issues,
                            suggestions: comparison.suggestions,
                        });
                    } catch (err) {
                        this.logger.error(`Individual validation also failed for ${testCase.fieldKey}: ${err.message}`);
                        results.set(testCase.fieldKey, {
                            isValid: false,
                            confidence: 'low',
                            issues: [
                                {
                                    severity: 'warning',
                                    field: 'test_result',
                                    message: 'Validation failed due to system error',
                                    autoFixable: false,
                                },
                            ],
                            suggestions: ['Please retry validation'],
                        });
                    }
                }
            }
        } else if (batchTestCases.length > 0 && !llmEnabled) {
            this.logger.log(
                `LLM validation disabled. Running rule-based validation for ${batchTestCases.length} test cases.`,
            );
            for (const testCase of batchTestCases) {
                try {
                    const comparison = await this.compareTestResultToSpecification(
                        testCase.specification,
                        testCase.result,
                        testCase.units,
                        true,
                    );
                    results.set(testCase.fieldKey, {
                        isValid: comparison.isValid,
                        confidence: comparison.confidence,
                        issues: comparison.issues,
                        suggestions: comparison.suggestions,
                    });
                } catch (err) {
                    this.logger.error(`Rule-based validation failed for ${testCase.fieldKey}: ${err.message}`);
                    results.set(testCase.fieldKey, {
                        isValid: false,
                        confidence: 'low',
                        issues: [
                            {
                                severity: 'warning',
                                field: 'test_result',
                                message: 'Validation failed due to system error',
                                autoFixable: false,
                            },
                        ],
                        suggestions: ['Please retry validation'],
                    });
                }
            }
        }

        const rowJsonByFieldKey = new Map(testRows.map((t) => [t.fieldKey, t.rowJson]));
        for (const [fieldKey, validationResult] of results.entries()) {
            try {
                await this.storeValidationResult(
                    documentId,
                    fieldKey,
                    validationType,
                    validationResult,
                    rowJsonByFieldKey.get(fieldKey) ?? '',
                );
            } catch (storeError: any) {
                this.logger.error(
                    `Failed to store validation result for ${fieldKey}: ${storeError.message}`,
                    storeError.stack,
                );
            }
        }

        return results;
    }

    async validateTestResultsRequirementsCount(
        documentId: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('test_results', error || 'Shipment not found');
        }

        if (!shipment.productId) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [],
                suggestions: [],
            };
        }

        // Count test rows in the parsed test_results table
        const tableRows: Array<{ rows: any[] }> = await this.shipmentsRepo.manager.query(
            `SELECT rows FROM document_tables WHERE document_id = $1 AND name = 'test_results'`,
            [documentId],
        );
        const totalTestRows = tableRows.length > 0 && Array.isArray(tableRows[0].rows) ? tableRows[0].rows.length : 0;

        if (!totalTestRows) {
            return {
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions: [],
            };
        }

        // Apply testing category filter (if any)
        const document = await this.shipmentDocsRepo.findOne({ where: { id: documentId } });
        let testingCategoryFilter = '';
        if (document?.testingCategory) {
            switch (document.testingCategory) {
                case 'RELEASE':
                    testingCategoryFilter = ' AND is_release = true';
                    break;
                case 'FULL':
                    testingCategoryFilter = ' AND is_full = true';
                    break;
                case 'CONFIRMATORY':
                    testingCategoryFilter = ' AND is_confirmatory = true';
                    break;
                case 'IDENTITY':
                    testingCategoryFilter = ' AND is_identity = true';
                    break;
                default:
                    testingCategoryFilter = ' AND is_release = true';
                    break;
            }
        }

        const reqCountRows: Array<{ count: string | number }> = await this.shipmentsRepo.manager.query(
            `SELECT COUNT(*)::int as count
             FROM product_testing_requirements
             WHERE product_id = $1
               AND deleted_at IS NULL${testingCategoryFilter}`,
            [shipment.productId],
        );
        const requirementsCount = reqCountRows?.length ? Number((reqCountRows[0] as any).count || 0) : 0;

        if (requirementsCount && totalTestRows > requirementsCount) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_results',
                        message: `COA contains ${totalTestRows} test but product has only ${requirementsCount} ${(document?.testingCategory || '').toLowerCase()} testing specifications. Some tests may not be validated.`,
                        expected: requirementsCount,
                        actual: totalTestRows,
                        autoFixable: false,
                    },
                ],
                suggestions: [],
            };
        }

        return {
            isValid: true,
            confidence: 'high',
            issues: [],
            suggestions: [],
        };
    }

    async validateTestingLaboratory(documentId: string, options?: ValidationOptions): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('testing_laboratory', error || 'Shipment not found');
        }

        this.logger.log(`Validating testing laboratory for document: ${documentId}`);

        if (!shipment.productId) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [],
                suggestions: ['No product linked to shipment. Cannot validate testing laboratory.'],
            };
        }

        // Fetch testing_laboratory from parsed fields
        const parsedLabResult = await this.shipmentsRepo.manager.query(
            `SELECT value_text,accepted_value_text 
             FROM document_parsed_fields 
             WHERE document_id = $1 
               AND field_key LIKE '%testing_laboratory%'
               AND deleted_at IS NULL
             LIMIT 1`,
            [documentId],
        );

        if (!parsedLabResult || parsedLabResult.length === 0) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'testing_laboratory',
                        message: 'No testing laboratory found in COA document.',
                        autoFixable: false,
                    },
                ],
                suggestions: [],
            };
        }

        const actualLabName = String(
            parsedLabResult[0].accepted_value_text || parsedLabResult[0].value_text || '',
        ).trim();
        if (!actualLabName) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'testing_laboratory',
                        message: 'Testing laboratory field is empty in COA document.',
                        autoFixable: false,
                    },
                ],
                suggestions: [],
            };
        }

        // Apply testing category filter (if any)
        const document = await this.shipmentDocsRepo.findOne({ where: { id: documentId } });
        let testingCategoryFilter = '';
        if (document?.testingCategory) {
            switch (document.testingCategory) {
                case 'RELEASE':
                    testingCategoryFilter = ' AND is_release = true';
                    break;
                case 'FULL':
                    testingCategoryFilter = ' AND is_full = true';
                    break;
                case 'CONFIRMATORY':
                    testingCategoryFilter = ' AND is_confirmatory = true';
                    break;
                case 'IDENTITY':
                    testingCategoryFilter = ' AND is_identity = true';
                    break;
                default:
                    testingCategoryFilter = ' AND is_release = true';
                    break;
            }
        }

        // Get all testing requirements with testing_organization_id
        const requirements: Array<{
            test_method: string;
            test_description: string | null;
            testing_organization_id: string | null;
        }> = await this.shipmentsRepo.manager.query(
            `SELECT test_method, test_description, testing_organization_id
             FROM product_testing_requirements
             WHERE product_id = $1
               AND deleted_at IS NULL
               ${testingCategoryFilter}`,
            [shipment.productId],
        );

        if (!requirements || requirements.length === 0) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'testing_laboratory',
                        message: `No ${document?.testingCategory} testing requirements found for this product.`,
                        autoFixable: false,
                    },
                ],
                suggestions: [],
            };
        }

        // Collect all unique organization IDs
        const orgIds = [...new Set(requirements.map((r) => r.testing_organization_id).filter((id) => id))];

        if (orgIds.length === 0) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'testing_laboratory',
                        message: `No ${document?.testingCategory} testing organizations assigned to product testing requirements.`,
                        autoFixable: false,
                    },
                ],
                suggestions: [],
            };
        }

        // Fetch all organization names
        const organizations = await this.shipmentsRepo.manager.query(
            `SELECT id, organization_name 
             FROM organizations 
             WHERE id = ANY($1::uuid[]) 
               AND deleted_at IS NULL`,
            [orgIds],
        );

        if (!organizations || organizations.length === 0) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory',
                        message: 'Could not find testing organization records for product testing requirements.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Verify organization records exist for testing requirements.'],
            };
        }

        const normalizedActualLab = normalizeString(actualLabName);
        const issues: ValidationIssue[] = [];

        const orgNameById = new Map<string, string>();
        for (const org of organizations) {
            const id = String(org.id || '').trim();
            if (!id) continue;
            orgNameById.set(id, String(org.organization_name || '').trim());
        }

        const totalRequirements = requirements.length;
        let matchCount = 0;
        const mismatchedRequirements: Array<{ test_method: string; expectedOrgName: string }> = [];

        for (const req of requirements) {
            const orgId = String((req as any).testing_organization_id || '').trim();
            const expectedOrgName = orgId ? String(orgNameById.get(orgId) || '').trim() : '';
            const normalizedExpected = normalizeString(expectedOrgName);

            if (normalizedExpected && normalizedExpected === normalizedActualLab) {
                matchCount++;
            } else {
                mismatchedRequirements.push({
                    test_method: String((req as any).test_method || '').trim(),
                    expectedOrgName,
                });
            }
        }

        const categoryLabel = String((document as any)?.testingCategory || '').trim() || 'RELEASE';
        const expectedLabNames = organizations
            .map((o: any) => String(o.organization_name || '').trim())
            .filter((n: string) => n)
            .join(', ');

        if (matchCount === totalRequirements) {
            return {
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions: [],
            };
        }

        if (matchCount === 0) {
            console.log(
                'actualLabName',
                actualLabName,
                'does not match any',
                expectedLabNames,
                'testing requirement organizations.',
            );
            issues.push({
                severity: 'error',
                field: 'testing_laboratory',
                message: `COA testing laboratory "${actualLabName}" does not match any ${categoryLabel} testing requirement organizations. Expected one of: ${expectedLabNames}`,
                expected: expectedLabNames,
                actual: actualLabName,
                autoFixable: false,
            });

            this.logger.warn(
                `Testing laboratory mismatch (none match): COA has "${actualLabName}", expected one of: ${expectedLabNames}`,
            );

            return {
                isValid: false,
                confidence: 'high',
                issues,
                suggestions: [
                    'Verify that the correct testing organization is assigned to product testing requirements.',
                ],
            };
        }

        const mismatchedSummary = mismatchedRequirements
            .slice(0, 5)
            .map((r) => `${r.test_method || '(no method)'} → ${r.expectedOrgName || '(missing org)'}`)
            .join('; ');
        const remainingCount = Math.max(0, mismatchedRequirements.length - 5);
        const suffix = remainingCount ? ` (+${remainingCount} more)` : '';

        issues.push({
            severity: 'warning',
            field: 'testing_laboratory',
            message: `COA testing laboratory "${actualLabName}" matches ${matchCount}/${totalRequirements} ${categoryLabel} testing requirement organizations. Some testing requirements are linked to a different testing organization.${mismatchedSummary ? ` Examples: ${mismatchedSummary}${suffix}` : ''}`,
            expected: expectedLabNames,
            actual: actualLabName,
            autoFixable: false,
        });

        this.logger.warn(
            `Testing laboratory partial mismatch: COA has "${actualLabName}", matched ${matchCount}/${totalRequirements}; expected one of: ${expectedLabNames}`,
        );

        return {
            isValid: true,
            confidence: 'medium',
            issues,
            suggestions: [
                'Verify that the correct testing organization is assigned to all product testing requirements.',
            ],
        };
    }

    async validateTestingLaboratoryAddress(documentId: string, options?: ValidationOptions): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('testing_laboratory_address', error || 'Shipment not found');
        }

        this.logger.log(`Validating testing laboratory address for document: ${documentId}`);

        if (!shipment.productId) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [],
                suggestions: ['No product linked to shipment. Cannot validate testing laboratory address.'],
            };
        }

        // Fetch testing_laboratory_address from parsed fields
        const parsedAddressResult = await this.shipmentsRepo.manager.query(
            `SELECT value_text, accepted_value_text
             FROM document_parsed_fields
             WHERE document_id = $1
               AND field_key LIKE '%testing_laboratory_address%'
               AND deleted_at IS NULL
             LIMIT 1`,
            [documentId],
        );

        if (!parsedAddressResult || parsedAddressResult.length === 0) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: 'No testing laboratory address found in COA document.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Ensure COA extraction includes testing laboratory address.'],
            };
        }

        const actualAddress = String(
            parsedAddressResult[0].accepted_value_text || parsedAddressResult[0].value_text || '',
        ).trim();

        if (!actualAddress) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: 'Testing laboratory address field is empty in COA document.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Review the extracted testing laboratory address value.'],
            };
        }

        // Apply testing category filter (if any)
        const document = await this.shipmentDocsRepo.findOne({ where: { id: documentId } });
        let testingCategoryFilter = '';
        if (document?.testingCategory) {
            switch (document.testingCategory) {
                case 'RELEASE':
                    testingCategoryFilter = ' AND is_release = true';
                    break;
                case 'FULL':
                    testingCategoryFilter = ' AND is_full = true';
                    break;
                case 'CONFIRMATORY':
                    testingCategoryFilter = ' AND is_confirmatory = true';
                    break;
                case 'IDENTITY':
                    testingCategoryFilter = ' AND is_identity = true';
                    break;
                default:
                    testingCategoryFilter = ' AND is_release = true';
                    break;
            }
        }

        const requirements: Array<{ testing_organization_id: string | null }> = await this.shipmentsRepo.manager.query(
            `SELECT testing_organization_id
             FROM product_testing_requirements
             WHERE product_id = $1
               AND deleted_at IS NULL
               ${testingCategoryFilter}`,
            [shipment.productId],
        );

        if (!requirements || requirements.length === 0) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: `No ${document?.testingCategory} testing requirements found for this product.`,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Configure product testing requirements to enable address validation.'],
            };
        }

        const orgIds = [...new Set(requirements.map((r) => r.testing_organization_id).filter((id) => id))];
        if (orgIds.length === 0) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: `No ${document?.testingCategory} testing organizations assigned to product testing requirements.`,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    'Assign testing organizations to product testing requirements to enable address validation.',
                ],
            };
        }

        const organizations = await this.shipmentsRepo.manager.query(
            `SELECT id, organization_name, address
             FROM organizations
             WHERE id = ANY($1::uuid[])
               AND deleted_at IS NULL`,
            [orgIds],
        );

        if (!organizations || organizations.length === 0) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: 'Could not find testing organization records for product testing requirements.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Verify organization records exist for testing requirements.'],
            };
        }

        const expectedAddresses = organizations
            .map((o: any) => ({
                name: String(o.organization_name || '').trim(),
                address: String(o.address || '').trim(),
            }))
            .filter((o: any) => o.address);

        if (expectedAddresses.length === 0) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: 'No testing organization addresses configured for comparison.',
                        actual: actualAddress,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Populate organization addresses in MPD.'],
            };
        }

        const normalizedActual = normalizeString(actualAddress);

        let best: { similarity: number; name: string; address: string } | null = null;
        for (const candidate of expectedAddresses) {
            const normalizedExpected = normalizeString(candidate.address);
            const similarity = calculateSimilarity(normalizedActual, normalizedExpected);
            if (!best || similarity > best.similarity) {
                best = { similarity, name: candidate.name, address: candidate.address };
            }
        }

        const bestSimilarity = best?.similarity ?? 0;
        const bestSimilarityPct = (bestSimilarity * 100).toFixed(1);

        if (bestSimilarity >= 0.8) {
            return {
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions: [],
            };
        }

        if (bestSimilarity >= 0.65) {
            return {
                isValid: true,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'testing_laboratory_address',
                        message: `COA testing laboratory address is similar to expected address.`,
                        expected: best?.address || expectedAddresses.map((x) => x.address).join('; '),
                        actual: actualAddress,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Review testing laboratory address formatting differences.'],
            };
        }

        return {
            isValid: true,
            confidence: 'low',
            issues: [
                {
                    severity: 'warning',
                    field: 'testing_laboratory_address',
                    message: `COA testing laboratory address does not closely match any expected testing organization address.`,
                    expected: best?.address || expectedAddresses.map((x) => x.address).join('; '),
                    actual: actualAddress,
                    autoFixable: false,
                },
            ],
            suggestions: ['Verify the testing laboratory address in COA and organization address in MPD.'],
        };
    }

    private async compareTestResultToSpecification(
        specification: string,
        result: string,
        units?: string,
        skipLlm = false,
        coaSpecification?: string,
    ): Promise<{
        isValid: boolean;
        confidence: 'high' | 'medium' | 'low';
        issues: ValidationIssue[];
        suggestions: string[];
    }> {
        const clauses = this.splitSpecificationClauses(specification);
        if (clauses.length > 1) {
            const clauseComparisons = await Promise.all(
                clauses.map((clause) =>
                    // coaSpecification only meaningful for single-clause specs; skip for multi-clause
                    this.compareTestResultToSingleSpecificationClause(clause, result, units, skipLlm),
                ),
            );

            const confidenceRank = (c: 'high' | 'medium' | 'low') => (c === 'high' ? 3 : c === 'medium' ? 2 : 1);
            const best = clauseComparisons
                .slice()
                .sort(
                    (a, b) =>
                        Number(b.isValid) - Number(a.isValid) ||
                        confidenceRank(b.confidence) - confidenceRank(a.confidence),
                )[0];

            if (!best) {
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'test_specifications',
                            message: 'No specification provided for validation.',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Populate product testing requirements specification'],
                };
            }

            if (best.isValid) {
                return {
                    ...best,
                    suggestions: best.suggestions.length
                        ? best.suggestions
                        : ['Specification contains multiple clauses; at least one clause matched the result'],
                };
            }

            return {
                isValid: false,
                confidence: best.confidence,
                issues: best.issues.length
                    ? best.issues
                    : [
                          {
                              severity: 'error',
                              field: 'test_result',
                              message: 'Test result does not match any of the specification clauses.',
                              expected: clauses.join(' OR '),
                              actual: result,
                              autoFixable: false,
                          },
                      ],
                suggestions: ['Review the result against each specification clause', `Clauses: ${clauses.join(' | ')}`],
            };
        }

        return await this.compareTestResultToSingleSpecificationClause(
            specification,
            result,
            units,
            skipLlm,
            coaSpecification,
        );
    }

    private async compareTestResultToSingleSpecificationClause(
        specification: string,
        result: string,
        units?: string,
        skipLlm = false,
        coaSpecification?: string,
    ): Promise<{
        isValid: boolean;
        confidence: 'high' | 'medium' | 'low';
        issues: ValidationIssue[];
        suggestions: string[];
    }> {
        const spec = this.normalizeSpecText(specification);
        const res = this.normalizeSpecText(result);

        // Basic validation for empty/missing values
        if (!spec) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_specifications',
                        message: 'No specification provided for validation.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Populate product testing requirements specification'],
            };
        }

        if (!res) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'test_result',
                        message: 'No test result provided for validation.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Ensure COA extraction includes result values'],
            };
        }

        if (skipLlm || process.env.ENABLE_LLM_VALIDATION === 'false') {
            return this.ruleBasedValidation(specification, result, units, spec, res);
        }

        // Use LLM as PRIMARY validation method for all test results
        // This handles:
        // - Numeric ranges with different formatting ("6.8 7.8" vs "6.8 - 7.8")
        // - Color descriptions and ranges
        // - Semantic equivalence ("absent" vs "none detected")
        // - Qualitative terms and textual specifications
        try {
            this.logger.log(
                `Using LLM validation for spec="${specification}" vs result="${result}"${units ? ` (units: ${units})` : ''}`,
            );

            const llmResult = await this.geminiService.semanticCompareTestResult(
                specification,
                result,
                units,
                coaSpecification,
            );

            this.logger.log(
                `LLM validation result: matches=${llmResult.matches}, confidence=${llmResult.confidence}, reasoning="${llmResult.reasoning}"`,
            );

            const issues: ValidationIssue[] = llmResult.matches
                ? []
                : [
                      {
                          severity: llmResult.confidence === 'high' ? 'error' : 'warning',
                          field: 'test_result',
                          message: `Test result does not meet specification: ${llmResult.reasoning}`,
                          expected: specification,
                          actual: result,
                          autoFixable: false,
                      },
                  ];

            if (coaSpecification && llmResult.specificationMatches === false) {
                issues.push({
                    severity: 'error',
                    field: 'specification',
                    message:
                        `COA specification "${coaSpecification}" does not match MPD specification "${specification}". Fix the specification under MPD to ensure traceability. ${llmResult.specificationReasoning ?? ''}`.trim(),
                    expected: specification,
                    actual: coaSpecification,
                    autoFixable: false,
                });
            }

            return {
                isValid: llmResult.matches && issues.length === 0,
                confidence: llmResult.confidence,
                issues,
                suggestions: [llmResult.reasoning, 'Verify the test result against the specification'].filter(Boolean),
            };
        } catch (error) {
            // Fallback to rule-based validation if LLM fails
            this.logger.warn(
                `LLM validation failed for spec="${specification}" vs result="${result}": ${error.message}. Falling back to rule-based validation.`,
            );
            return this.ruleBasedValidation(specification, result, units, spec, res);
        }
    }

    /**
     * Rule-based validation as fallback when LLM is unavailable
     */
    private ruleBasedValidation(
        specification: string,
        result: string,
        units: string | undefined,
        spec: string,
        res: string,
    ): { isValid: boolean; confidence: 'high' | 'medium' | 'low'; issues: ValidationIssue[]; suggestions: string[] } {
        const specNorm = normalizeString(spec);
        const resNorm = normalizeString(res);

        // Check for "complies" keywords
        if (specNorm.includes('comply') && resNorm.includes('comply')) {
            return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
        }

        // Check for "Similar to" patterns
        const similarAllowed = this.parseSimilarToAllowed(spec);
        if (similarAllowed) {
            const match = similarAllowed.allowed.some((a) => this.resultContainsAllowedToken(res, a));
            if (match) {
                return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
            }

            // CRITICAL: If "Similar to" is specified and result doesn't match any allowed outcome,
            // this is an EXPLICIT FAILURE - do NOT continue to other validation methods
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'test_result',
                        message: 'Test result does not match allowed "Similar to" outcomes.',
                        expected: similarAllowed.allowed.join(' or '),
                        actual: result,
                        autoFixable: false,
                    },
                ],
                suggestions: [`Allowed outcomes: ${similarAllowed.allowed.join(', ')}`],
            };
        }

        // Try numeric validation
        const specInterval = this.parseNumericConstraint(spec);
        const resultInterval = this.parseResultNumericInterval(res);

        if (specInterval && resultInterval) {
            const subset = this.isIntervalSubset(resultInterval, specInterval);
            if (subset) {
                const unitIssue = this.maybeCreateUnitsWarning(spec, units);
                return {
                    isValid: true,
                    confidence: 'high',
                    issues: unitIssue ? [unitIssue] : [],
                    suggestions: [],
                };
            }

            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'test_result',
                        message: 'Test result is outside the specification limits.',
                        expected: specification,
                        actual: result,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Verify the result value and units', 'Investigate potential OOS (out-of-spec) result'],
            };
        }

        // Try textual matching
        const textualMatch = this.tryTextualSpecificationMatch(spec, res);
        if (textualMatch) {
            return textualMatch;
        }

        // String similarity as last resort
        const similarity = calculateSimilarity(specNorm, resNorm);
        if (similarity >= 0.9) {
            return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
        }

        if (similarity >= 0.75) {
            return {
                isValid: true,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'test_result',
                        message: 'Result is similar to specification text but not an exact match.',
                        expected: specification,
                        actual: result,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Review textual specification vs reported result'],
            };
        }

        // Default: unable to validate
        return {
            isValid: false,
            confidence: 'low',
            issues: [
                {
                    severity: 'warning',
                    field: 'test_specifications',
                    message:
                        'Unable to validate test result against specification (LLM unavailable, rule-based validation inconclusive).',
                    expected: specification,
                    actual: result,
                    autoFixable: false,
                },
            ],
            suggestions: ['Manually review this test result', 'Check if LLM service is available'],
        };
    }

    private tryTextualSpecificationMatch(
        specification: string,
        result: string,
    ): {
        isValid: boolean;
        confidence: 'high' | 'medium' | 'low';
        issues: ValidationIssue[];
        suggestions: string[];
    } | null {
        const specNorm = normalizeString(specification);
        const resNorm = normalizeString(result);

        if (!specNorm || !resNorm) {
            return null;
        }

        if (specNorm === resNorm) {
            return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
        }

        if (specNorm.includes(resNorm) || resNorm.includes(specNorm)) {
            return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
        }

        const options = this.parseTextOptions(specification);
        if (options.length > 1) {
            const match = options.some((o) => {
                const oNorm = normalizeString(o);
                return oNorm === resNorm || this.resultContainsAllowedToken(result, o);
            });

            if (match) {
                return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
            }
        }

        const specTokens = this.getMeaningfulTokens(specification);
        const resTokens = this.getMeaningfulTokens(result);

        if (resTokens.length >= 2 && specTokens.length >= 2) {
            const specSet = new Set(specTokens);
            const intersection = resTokens.filter((t) => specSet.has(t)).length;
            const overlapRatio = intersection / resTokens.length;

            if (overlapRatio >= 0.9) {
                return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
            }

            if (overlapRatio >= 0.75) {
                return { isValid: true, confidence: 'medium', issues: [], suggestions: [] };
            }
        }

        return null;
    }

    private splitSpecificationClauses(specification: string): string[] {
        const raw = String(specification || '').trim();
        if (!raw) {
            return [];
        }

        const firstPass = raw
            .split(/[\n;]+/)
            .map((x) => x.trim())
            .filter(Boolean);

        // Some specs contain multiple numeric constraints in a single string (e.g. release + shelf-life)
        const constraintToken = /(?:^|\s)(?:NMT|NLT|≤|≥|<|>)/g;

        const splitByConstraintTokens = (s: string): string[] => {
            const indices: number[] = [];
            const re = new RegExp(constraintToken);
            let m: RegExpExecArray | null;
            while ((m = re.exec(s)) !== null) {
                indices.push(m.index);
            }

            if (indices.length <= 1) {
                return [s.trim()].filter(Boolean);
            }

            const chunks: string[] = [];
            for (let i = 0; i < indices.length; i++) {
                const start = indices[i];
                const end = i + 1 < indices.length ? indices[i + 1] : s.length;
                const chunk = s.slice(start, end).trim();
                if (chunk) {
                    chunks.push(chunk);
                }
            }
            return chunks;
        };

        const clauses: string[] = [];
        for (const clause of firstPass) {
            const tokenMatches = clause.match(constraintToken);
            if ((tokenMatches?.length || 0) > 1) {
                const chunks = splitByConstraintTokens(clause);
                if (chunks.length > 1) {
                    clauses.push(...chunks);
                    continue;
                }
            }
            clauses.push(clause);
        }

        return clauses.map((x) => x.trim()).filter(Boolean);
    }

    private parseTextOptions(specification: string): string[] {
        const raw = String(specification || '').trim();
        if (!raw) return [];

        const hasDelimiter = /\//.test(raw) || /\bor\b/i.test(raw) || /,/.test(raw) || /;/.test(raw);
        if (!hasDelimiter) return [];

        return raw
            .split(/\s*(?:\/|\bor\b|,|;|\|)\s*/i)
            .map((s) => s.trim())
            .filter((s) => s);
    }

    private getMeaningfulTokens(value: string): string[] {
        const normalized = normalizeString(value);
        if (!normalized) return [];

        const stop = new Set([
            'a',
            'an',
            'the',
            'and',
            'or',
            'to',
            'of',
            'from',
            'in',
            'on',
            'at',
            'as',
            'with',
            'without',
            'essentially',
            'free',
            'visible',
            'visibly',
            'matter',
        ]);

        return normalized
            .split(/[^a-z0-9]+/)
            .map((t) => t.trim())
            .filter((t) => t && !stop.has(t));
    }

    private normalizeSpecText(value: string): string {
        return String(value || '')
            .replace(/[\u2013\u2014]/g, '-')
            .replace(/\s+/g, ' ')
            .trim();
    }

    private maybeCreateUnitsWarning(specification: string, units?: string): ValidationIssue | null {
        if (!units) {
            return null;
        }

        const normalizedUnits = normalizeString(units);
        const specNorm = normalizeString(specification);

        if (normalizedUnits && !specNorm.includes(normalizedUnits)) {
            return {
                severity: 'info',
                field: 'units',
                message: `Result units "${units}" are not explicitly present in the specification text.`,
                expected: specification,
                actual: units,
                autoFixable: false,
            };
        }

        return null;
    }

    private parseSimilarToAllowed(specification: string): { allowed: string[] } | null {
        const lower = specification.toLowerCase();
        if (!lower.includes('similar to')) {
            return null;
        }

        const after = specification.split(/similar to/i)[1] || '';
        const cleaned = after.replace(/[()]/g, ' ').trim();
        const parts = cleaned
            .split(/\s+or\s+/i)
            .map((p) => p.trim())
            .filter(Boolean);
        if (parts.length === 0) {
            return null;
        }

        return { allowed: parts };
    }

    private resultContainsAllowedToken(result: string, token: string): boolean {
        const resultText = this.normalizeSpecText(result).toLowerCase();
        const tokenText = this.normalizeSpecText(token).toLowerCase();

        if (!tokenText) {
            return false;
        }

        if (tokenText.length <= 2) {
            const escaped = tokenText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${escaped}\\b`, 'i');
            return re.test(resultText);
        }

        return normalizeString(resultText).includes(normalizeString(tokenText));
    }

    private parseNumericConstraint(specification: string): NumericInterval | null {
        const s = this.normalizeSpecText(specification);
        const lower = s.toLowerCase();

        const plusMinusMatch = s.match(/([0-9]+(?:[\.,][0-9]+)?)\s*(?:±|\+\/-|\+\s*\/\s*-)\s*([0-9]+(?:[\.,][0-9]+)?)/);
        if (plusMinusMatch) {
            const center = this.toNumber(plusMinusMatch[1]);
            const tol = this.toNumber(plusMinusMatch[2]);
            if (Number.isFinite(center) && Number.isFinite(tol)) {
                return {
                    min: center - tol,
                    minInclusive: true,
                    max: center + tol,
                    maxInclusive: true,
                };
            }
        }

        const nmtMatch = lower.match(/\b(nmt|not more than)\b\s*([<>]?)\s*([0-9]+(?:[\.,][0-9]+)?)/i);
        if (nmtMatch) {
            const value = this.toNumber(nmtMatch[3]);
            return { min: null, minInclusive: false, max: value, maxInclusive: true };
        }

        const nltMatch = lower.match(/\b(nlt|not less than)\b\s*([<>]?)\s*([0-9]+(?:[\.,][0-9]+)?)/i);
        if (nltMatch) {
            const value = this.toNumber(nltMatch[3]);
            return { min: value, minInclusive: true, max: null, maxInclusive: false };
        }

        const opMatch = s.match(/(<=|≥|>=|≤|<|>)\s*([0-9]+(?:[\.,][0-9]+)?)/);
        if (opMatch) {
            const op = opMatch[1];
            const value = this.toNumber(opMatch[2]);
            if (op === '<' || op === '≤' || op === '<=') {
                return { min: null, minInclusive: false, max: value, maxInclusive: true };
            }
            if (op === '>' || op === '≥' || op === '>=') {
                return { min: value, minInclusive: true, max: null, maxInclusive: false };
            }
        }

        const rangeMatch = s.match(/([0-9]+(?:[\.,][0-9]+)?)\s*(?:-|to)\s*([0-9]+(?:[\.,][0-9]+)?)/i);
        if (rangeMatch) {
            const min = this.toNumber(rangeMatch[1]);
            const max = this.toNumber(rangeMatch[2]);
            return { min, minInclusive: true, max, maxInclusive: true };
        }

        const numbers = s.match(/[-+]?\d+(?:[\.,]\d+)?/g);
        if (numbers && numbers.length === 2 && !lower.match(/\b(nmt|nlt|not more than|not less than)\b/i)) {
            const min = this.toNumber(numbers[0]);
            const max = this.toNumber(numbers[1]);
            return { min, minInclusive: true, max, maxInclusive: true };
        }

        return null;
    }

    private parseResultNumericInterval(result: string): NumericInterval | null {
        const r = this.normalizeSpecText(result);

        const nmtMatch = r.match(/\b(nmt|not more than)\b\s*([0-9]+(?:[\.,][0-9]+)?)/i);
        if (nmtMatch) {
            const value = this.toNumber(nmtMatch[2]);
            return { min: null, minInclusive: false, max: value, maxInclusive: true };
        }

        const nltMatch = r.match(/\b(nlt|not less than)\b\s*([0-9]+(?:[\.,][0-9]+)?)/i);
        if (nltMatch) {
            const value = this.toNumber(nltMatch[2]);
            return { min: value, minInclusive: true, max: null, maxInclusive: false };
        }

        const ltMatch = r.match(/^\s*<+\s*<?\s*([0-9]+(?:[\.,][0-9]+)?)/);
        if (ltMatch) {
            const value = this.toNumber(ltMatch[1]);
            return { min: null, minInclusive: false, max: value, maxInclusive: false };
        }

        const lteMatch = r.match(/^\s*(<=|≤)\s*([0-9]+(?:[\.,][0-9]+)?)/);
        if (lteMatch) {
            const value = this.toNumber(lteMatch[2]);
            return { min: null, minInclusive: false, max: value, maxInclusive: true };
        }

        const gtMatch = r.match(/^\s*>\s*([0-9]+(?:[\.,][0-9]+)?)/);
        if (gtMatch) {
            const value = this.toNumber(gtMatch[1]);
            return { min: value, minInclusive: false, max: null, maxInclusive: false };
        }

        const gteMatch = r.match(/^\s*(>=|≥)\s*([0-9]+(?:[\.,][0-9]+)?)/);
        if (gteMatch) {
            const value = this.toNumber(gteMatch[2]);
            return { min: value, minInclusive: true, max: null, maxInclusive: false };
        }

        const plain = r.match(/([-+]?\d+(?:[\.,]\d+)?)/);
        if (plain) {
            const value = this.toNumber(plain[1]);
            return { min: value, minInclusive: true, max: value, maxInclusive: true };
        }

        return null;
    }

    private toNumber(value: string): number {
        return Number(String(value).replace(',', '.'));
    }

    private isIntervalSubset(a: NumericInterval, b: NumericInterval): boolean {
        const lowerOk =
            b.min === null ? true : a.min === null ? false : b.minInclusive ? a.min >= b.min : a.min > b.min;

        const upperOk =
            b.max === null ? true : a.max === null ? false : b.maxInclusive ? a.max <= b.max : a.max < b.max;

        return lowerOk && upperOk;
    }

    private isIntervalIntersecting(a: NumericInterval, b: NumericInterval): boolean {
        const aMin = a.min ?? -Infinity;
        const aMax = a.max ?? Infinity;
        const bMin = b.min ?? -Infinity;
        const bMax = b.max ?? Infinity;

        return aMin <= bMax && bMin <= aMax;
    }

    /**
     * Validate product name against Master Product Database
     */
    async validateProductName(
        documentId: string,
        parsedProductName: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { document, shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('product_name', error || 'Shipment not found');
        }

        if (!shipment.customer) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'product_name',
                        message: 'No customer linked to shipment. Cannot search for products.',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Select a customer when creating the shipment'],
            };
        }

        // Delegate to ProductValidator
        const { result, productId } = await this.productValidator.validateProductName(
            shipment.customer,
            (shipment as any).id,
            parsedProductName,
            this.shipmentsRepo.manager,
            options,
        );

        // Only auto-link product if we have HIGH confidence match (95%+)
        // For medium/low confidence, show suggestions to user for manual approval
        if (!shipment.productId && productId && result.confidence === 'high' && result.isValid) {
            this.logger.log(`✅ Auto-linking product ${productId} to shipment (high confidence match)`);
            await this.shipmentsRepo.update(
                { id: (shipment as any).id } as any,
                {
                    productId: productId,
                    productNameAndSize: parsedProductName,
                } as any,
            );
        } else if (!shipment.productId && productId) {
            this.logger.log(
                `⚠️  Product match found but not auto-linking (confidence: ${result.confidence}). User should review suggestions.`,
            );
        }

        return result;
    }

    /**
     * Validate fabricator against approved fabricators for product
     */
    async validateFabricator(
        documentId: string,
        parsedFabricator: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        // TODO: Implement with ProductOrganizationRoleEntity integration
        return {
            isValid: true,
            confidence: 'low',
            issues: [
                {
                    severity: 'info',
                    field: 'fabricator',
                    message: 'Simple check: Fabricator name is present',
                    autoFixable: false,
                },
            ],
            suggestions: [],
        };
    }

    /**
     * Validate batch size against known batch sizes
     */
    async validateBatchSize(
        documentId: string,
        parsedBatchSize: number,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        // TODO: Implement with historical batch size validation
        return {
            isValid: true,
            confidence: 'low',
            issues: [],
            suggestions: [],
        };
    }

    /**
     * Validate expiry date calculation
     * Compares against expiry dates from BatchCertificate and ReceivingInspectionForm
     */
    async validateExpiryCalculation(
        documentId: string,
        expiryDate: Date | string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('expiry_date', error || 'Shipment not found');
        }

        const expiryDateFieldKeys = [
            'product_information.expiry_date',
            'product_and_package_details.expiry_date',
            'critical_business_fields.expiry_date',
            'manufacturing_dates.expiry_date',
            'expiration_date',
            'expiry_date',
        ];

        // Check for multiple values first
        const expiryDateStr = String(expiryDate);
        const multipleValueWarning = this.createMultipleValueWarning('expiry_date', expiryDateStr);

        try {
            const expiryFields = await this.shipmentsRepo.manager.query(
                `SELECT dpf.field_key, dpf.value_date, dpf.accepted_value_date, dpf.value_text, dpf.accepted_value_text, sd.type as document_type
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON sd.id = dpf.document_id
                 WHERE sd.shipment_id = $1
                   AND sd.id <> $2
                   AND dpf.field_key = ANY($3)
                   AND (
                        dpf.value_date IS NOT NULL
                        OR dpf.value_text IS NOT NULL
                        OR dpf.accepted_value_date IS NOT NULL
                        OR dpf.accepted_value_text IS NOT NULL
                   )`,
                [shipment.id, documentId, expiryDateFieldKeys],
            );

            if (!expiryFields || expiryFields.length === 0) {
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'expiry_date',
                            message: 'No expiry date found in other documents to compare against',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Ensure other documents contain expiry date information'],
                };
            }

            // Parse the provided expiry date
            const providedDate = new Date(expiryDate);
            if (Number.isNaN(providedDate.getTime())) {
                return {
                    isValid: false,
                    confidence: 'high',
                    issues: [
                        {
                            severity: 'error',
                            field: 'expiry_date',
                            message: 'Invalid expiry date format',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Provide a valid date format'],
                };
            }

            // Compare against each found expiry date
            const issues: ValidationIssue[] = [];
            let hasAnyParseableReference = false;
            let hasMismatch = false;

            for (const field of expiryFields) {
                const parsedExpiryDate =
                    field.accepted_value_date || field.accepted_value_text || field.value_date || field.value_text;
                if (!parsedExpiryDate) continue;

                const referenceDate = new Date(parsedExpiryDate);
                if (Number.isNaN(referenceDate.getTime())) {
                    this.logger.warn(`Invalid date format in ${field.document_type}: ${parsedExpiryDate}`);
                    continue;
                }

                hasAnyParseableReference = true;

                // Compare dates (ignore time component)
                const providedDateOnly = this.toDateOnly(providedDate);
                const referenceDateOnly = this.toDateOnly(referenceDate);

                if (providedDateOnly.getTime() === referenceDateOnly.getTime()) continue;

                // Calculate difference in days
                const diffTime = Math.abs(providedDateOnly.getTime() - referenceDateOnly.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                hasMismatch = true;

                issues.push({
                    severity: diffDays <= 7 ? 'warning' : 'error',
                    field: 'expiry_date',
                    message: `Expiry date mismatch: provided ${providedDate.toISOString().split('T')[0]}, but ${this.documentTypeDisplayNames[field.document_type] || field.document_type} shows ${this.formatDateYYYYMMDD(referenceDateOnly)} (${diffDays} days difference)`,
                    expected: referenceDate.toISOString().split('T')[0],
                    actual: providedDate.toISOString().split('T')[0],
                    autoFixable: false,
                });
            }

            if (!hasAnyParseableReference) {
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'expiry_date',
                            message:
                                'Expiry date found in other documents, but could not parse reference values for comparison',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Ensure expiry dates in other documents are in a valid date format'],
                };
            }

            // Add multiple value warning if present
            if (multipleValueWarning) {
                issues.push(multipleValueWarning);
            }

            if (!hasMismatch) {
                return {
                    isValid: true,
                    confidence: 'high',
                    issues: multipleValueWarning ? [multipleValueWarning] : [],
                    suggestions: [],
                };
            }

            return {
                isValid: false,
                confidence: 'high',
                issues,
                suggestions: ['Verify the expiry date matches the information in the other documents'],
            };
        } catch (err) {
            this.logger.error(`Error validating expiry date: ${err.message}`, err.stack);
            return this.createErrorResult('expiry_date', `Validation error: ${err.message}`);
        }
    }

    /**
     * Check if field value contains multiple comma-separated values
     * Returns a warning issue if multiple values are detected
     */
    private createMultipleValueWarning(fieldName: string, fieldValue: string): ValidationIssue | null {
        if (!fieldValue || !fieldValue.includes(',')) {
            return null;
        }

        return {
            severity: 'warning',
            field: fieldName,
            message: `Multiple values extracted for ${fieldName}: ${fieldValue}`,
            autoFixable: false,
        };
    }

    /**
     * Add multiple value warning to validation result if applicable
     */
    private addMultipleValueWarning(result: ValidationResult, fieldName: string, fieldValue: string): ValidationResult {
        const warning = this.createMultipleValueWarning(fieldName, fieldValue);
        if (warning) {
            return {
                ...result,
                issues: [...result.issues, warning],
            };
        }
        return result;
    }

    /**
     * Validate DIN/NPN against product database
     */
    async validateDinNpn(
        documentId: string,
        parsedDinNpn: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('din_npn', error || 'Product not linked to shipment');
        }

        // Delegate to ProductValidator
        const result = await this.productValidator.validateDinNpn(shipment.productId, parsedDinNpn, options);

        // Add multiple value warning if applicable
        return this.addMultipleValueWarning(result, 'din_npn', parsedDinNpn);
    }

    /**
     * Validate strength/dosage against Master Product Database
     */
    async validateStrengthDosage(
        documentId: string,
        parsedStrength: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('strength_dosage', error || 'Product not linked to shipment');
        }

        // Delegate to ProductValidator
        return this.productValidator.validateStrengthDosage(shipment.productId, parsedStrength, options);
    }

    /**
     * Validate manufacturing site name
     */
    async validateManufacturerSite(
        documentId: string,
        parsedManufacturer: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('manufacturer_site', error || 'Product not linked to shipment');
        }

        // Delegate to ManufacturerValidator
        return this.manufacturerValidator.validateManufacturerName(
            shipment.productId,
            parsedManufacturer,
            this.shipmentsRepo.manager,
            options,
        );
    }

    /**
     * Validate manufacturing site address
     */
    async validateManufacturerAddress(
        documentId: string,
        parsedAddress: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('manufacturer_address', error || 'Product not linked to shipment');
        }

        // Delegate to ManufacturerValidator
        return this.manufacturerValidator.validateManufacturerAddress(
            shipment.productId,
            parsedAddress,
            this.shipmentsRepo.manager,
            options,
        );
    }

    /**
     * Validate carrier/transport details
     */
    async validateCarrierApproval(
        documentId: string,
        parsedCarrier: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.customer) {
            return this.createErrorResult('carrier', error || 'Customer not linked to shipment');
        }

        // Delegate to DocumentValidator
        return this.documentValidator.validateCarrierApproval(
            shipment.customer,
            parsedCarrier,
            this.shipmentsRepo.manager,
            options,
        );
    }

    /**
     * Validate package size
     */
    async validatePackageSize(
        documentId: string,
        parsedPackageSize: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('package_size', error || 'Product not linked to shipment');
        }

        // Delegate to ProductValidator
        return this.productValidator.validatePackageSize(shipment.productId, parsedPackageSize, options);
    }

    /**
     * AI-based validation of inspection and condition checks
     */
    async validateInspectionConditions(
        documentId: string,
        inspectionNotes: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        // Delegate to DocumentValidator
        return this.documentValidator.validateInspectionConditions(inspectionNotes, options);
    }

    /**
     * Validate batch/lot numbers across documents
     * For PhysicalInspectionPhoto documents, uses specialized validation
     */
    async validateCrossDocumentLotNumber(
        documentId: string,
        parsedLotNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, document, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('lot_number', error || 'Shipment not found');
        }

        // Check if this is a PhysicalInspectionPhoto document
        if ((document as any)?.type === 'PhysicalInspectionPhoto') {
            return this.validatePhysicalInspectionLotNumber(documentId, parsedLotNumber, options);
        }

        // Delegate to DocumentValidator for other document types
        const result = await this.documentValidator.validateLotNumberConsistency(
            (shipment as any).id,
            documentId,
            parsedLotNumber,
            this.shipmentsRepo.manager,
            options,
        );

        // Add multiple value warning if applicable
        return this.addMultipleValueWarning(result, 'lot_number', parsedLotNumber);
    }

    /**
     * Validate lot number for PhysicalInspectionPhoto documents
     * Checks metadata fields like metadata.batch_lot_number, metadata.manufacturer_lot_number
     * instead of the 'lot_number' field
     */
    async validatePhysicalInspectionLotNumber(
        documentId: string,
        parsedLotNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('lot_number', error || 'Shipment not found');
        }

        // Check for multiple values first
        const multipleValueWarning = this.createMultipleValueWarning('lot_number', parsedLotNumber);

        try {
            // Query for lot number fields from other documents (excluding 'lot_number' field)
            // Look for metadata fields that contain 'lot' or 'batch'
            const lotFields = await this.shipmentsRepo.manager.query(
                `SELECT dpf.field_key, dpf.value_text, sd.type as document_type, sd.id as document_id
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON sd.id = dpf.document_id
                 WHERE sd.shipment_id = $1
                   AND sd.id != $2
                   AND dpf.field_key != 'lot_number'
                   AND (dpf.field_key ILIKE '%lot%' OR dpf.field_key ILIKE '%batch%')
                   AND dpf.value_text IS NOT NULL
                   AND dpf.value_text != ''`,
                [shipment.id, documentId],
            );

            if (!lotFields || lotFields.length === 0) {
                return {
                    isValid: true,
                    confidence: 'low',
                    issues: multipleValueWarning ? [multipleValueWarning] : [],
                    suggestions: ['No lot/batch number fields found in other documents to compare against'],
                };
            }

            // Check if parsed lot number matches any found lot numbers
            const matchingFields = lotFields.filter(
                (field: any) => field.value_text?.trim().toLowerCase() === parsedLotNumber.trim().toLowerCase(),
            );

            if (matchingFields.length > 0) {
                return {
                    isValid: true,
                    confidence: 'high',
                    issues: multipleValueWarning ? [multipleValueWarning] : [],
                    suggestions: [],
                };
            }

            // No match found - check if there are conflicting lot numbers
            const uniqueLotNumbers = [...new Set(lotFields.map((f: any) => f.value_text?.trim()))].filter(Boolean);

            const issues: ValidationIssue[] = [
                {
                    severity: 'warning',
                    field: 'lot_number',
                    message: `Lot number does not match other documents. Found: ${uniqueLotNumbers.join(', ')}`,
                    expected: uniqueLotNumbers[0],
                    actual: parsedLotNumber.trim(),
                    autoFixable: false,
                },
            ];

            if (multipleValueWarning) {
                issues.push(multipleValueWarning);
            }

            return {
                isValid: false,
                confidence: 'medium',
                issues,
                suggestions: [
                    'Verify the lot/batch number matches other documents in the shipment',
                    `Expected one of: ${uniqueLotNumbers.join(', ')}`,
                ],
            };
        } catch (err) {
            this.logger.error(`Error validating PhysicalInspection lot number: ${err.message}`, err.stack);
            return this.createErrorResult('lot_number', `Validation error: ${err.message}`);
        }
    }

    /**
     * COC: Validate manufacturer name
     */
    async validateCocManufacturerName(
        documentId: string,
        parsedManufacturer: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateManufacturerSite(documentId, parsedManufacturer, options);
    }

    /**
     * COC: Validate product description
     */
    async validateCocProductDescription(
        documentId: string,
        parsedProductDescription: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('product_description', error || 'Product not linked to shipment');
        }

        // Reuse product consistency validation
        return this.productValidator.validateProductConsistency(
            shipment.productId,
            parsedProductDescription,
            options,
            documentId,
            shipment.id,
            this.shipmentsRepo.manager,
        );
    }

    /**
     * COC: Validate certification standards
     */
    async validateCocCertificationStandards(
        documentId: string,
        certificationStandards: string | string[],
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        // Delegate to DocumentValidator
        return this.documentValidator.validateCertificationStandards(certificationStandards, documentId, options);
    }

    /**
     * Validate shipment product consistency
     * If product not linked yet, attempt to link it (like PRODUCT_NAME_MATCH)
     * If product already linked, validate consistency
     */
    async validateShipmentProductConsistency(
        documentId: string,
        parsedProductName: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('product_name', error || 'Shipment not found');
        }

        // If no product linked yet, attempt to link it (same as validateProductName)
        if (!shipment.productId) {
            this.logger.log(
                `No product linked to shipment yet. Attempting to link from product name: "${parsedProductName}"`,
            );
            return this.validateProductName(documentId, parsedProductName, options);
        }

        // Product already linked - validate consistency
        return this.productValidator.validateProductConsistency(
            shipment.productId,
            parsedProductName,
            options,
            documentId,
            shipment.id,
            this.shipmentsRepo.manager,
        );
    }

    /**
     * COM VALIDATIONS
     * These methods delegate to the appropriate validators
     */

    async validateComProductName(
        documentId: string,
        parsedProductName: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateProductName(documentId, parsedProductName, options);
    }

    async validateComStrengthPotency(
        documentId: string,
        parsedStrength: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateStrengthDosage(documentId, parsedStrength, options);
    }

    async validateComPackageSizeType(
        documentId: string,
        parsedPackageSize: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validatePackageSize(documentId, parsedPackageSize, options);
    }

    async validateComMarketingAuthNumber(
        documentId: string,
        parsedAuthNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateDinNpn(documentId, parsedAuthNumber, options);
    }

    async validateComManufacturingSiteName(
        documentId: string,
        parsedSiteName: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateManufacturerSite(documentId, parsedSiteName, options);
    }

    async validateComManufacturingSiteAddress(
        documentId: string,
        parsedAddress: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateManufacturerAddress(documentId, parsedAddress, options);
    }

    async validateComMasterManufacturingDoc(
        documentId: string,
        parsedDocNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('master_manufacturing_document', error || 'Product not linked to shipment');
        }

        // Delegate to SpecificationValidator
        return this.specificationValidator.validateMasterManufacturingDoc(
            shipment.productId,
            parsedDocNumber,
            this.shipmentsRepo.manager,
            options,
        );
    }

    async validateComMasterManufacturingRevision(
        documentId: string,
        parsedRevision: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        // Delegate to SpecificationValidator
        return this.specificationValidator.validateMasterManufacturingRevision(parsedRevision, options);
    }

    async validateComMasterPackagingDoc(
        documentId: string,
        parsedDocNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('master_packaging_document', error || 'Product not linked to shipment');
        }

        // Delegate to SpecificationValidator
        return this.specificationValidator.validateMasterPackagingDoc(
            shipment.productId,
            parsedDocNumber,
            this.shipmentsRepo.manager,
            options,
        );
    }

    validateComMasterPackagingRevision(
        documentId: string,
        parsedRevision: string,
        options?: ValidationOptions,
    ): ValidationResult {
        // Delegate to SpecificationValidator
        return this.specificationValidator.validateMasterPackagingRevision(parsedRevision, options);
    }

    async validateComLotNumberConsistency(
        documentId: string,
        parsedLotNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        return this.validateCrossDocumentLotNumber(documentId, parsedLotNumber, options);
    }

    /**
     * HELPER METHODS
     */

    /**
     * Store validation result in database
     */
    private async storeValidationResult(
        documentId: string,
        fieldKey: string,
        validationType: ValidationType,
        result: ValidationResult,
        actualValue: any,
    ): Promise<void> {
        try {
            // Delete previous results for this exact (documentId, fieldKey, validationType) before storing new ones
            await this.validationsRepo.delete({ documentId, fieldKey, validationType });

            // Store each issue as a separate validation record
            if (result.issues.length > 0) {
                for (const issue of result.issues) {
                    const validation = new DocumentFieldValidationEntity();
                    validation.documentId = documentId;
                    validation.fieldKey = fieldKey;
                    validation.validationType = validationType;
                    validation.isValid = result.isValid;
                    validation.severity = issue.severity;
                    validation.confidence = result.confidence;
                    validation.message = issue.message;
                    validation.expectedValue = issue.expected ? String(issue.expected) : null;
                    validation.actualValue = issue.actual ? String(issue.actual) : String(actualValue);
                    validation.autoFixable = issue.autoFixable;
                    validation.suggestions = result.suggestions.length > 0 ? result.suggestions : null;
                    validation.validatedAt = new Date();

                    await this.validationsRepo.save(validation);
                }
            } else if (result.isValid) {
                // Store successful validation
                const validation = new DocumentFieldValidationEntity();
                validation.documentId = documentId;
                validation.fieldKey = fieldKey;
                validation.validationType = validationType;
                validation.isValid = true;
                validation.severity = 'info';
                validation.confidence = result.confidence;
                validation.message = 'Validation passed';
                validation.actualValue = String(actualValue);
                validation.autoFixable = false;
                validation.suggestions = result.suggestions.length > 0 ? result.suggestions : null;
                validation.validatedAt = new Date();

                await this.validationsRepo.save(validation);
            }
        } catch (error: any) {
            this.logger.error(`Error storing validation result: ${error.message}`, error.stack);
            // Re-throw the error to ensure persistence failures are not silent
            throw error;
        }
    }

    /**
     * Get validation summary for a document
     */
    async getDocumentValidationSummary(documentId: string): Promise<ValidationSummary> {
        const validations = await this.validationsRepo.findByDocumentId(documentId);
        const counts = await this.validationsRepo.getValidationCountsByDocument(documentId);

        return {
            totalValidations: counts.total,
            passed: counts.passed,
            failed: counts.failed,
            errorCount: counts.errors,
            warningCount: counts.warnings,
            infoCount: counts.info,
            validatedAt: validations.length > 0 ? validations[0].validatedAt : new Date(),
            results: this.convertEntitiesToResults(validations),
        };
    }

    /**
     * Get validation summary for entire shipment
     */
    async getShipmentValidationSummary(shipmentId: string): Promise<ValidationSummary> {
        const validations = await this.validationsRepo.findByShipmentId(shipmentId);
        const counts = await this.validationsRepo.getValidationCountsByShipment(shipmentId);

        return {
            totalValidations: counts.total,
            passed: counts.passed,
            failed: counts.failed,
            errorCount: counts.errors,
            warningCount: counts.warnings,
            infoCount: counts.info,
            validatedAt: validations.length > 0 ? validations[0].validatedAt : new Date(),
            results: this.convertEntitiesToResults(validations),
        };
    }

    /**
     * Clear all validations for a document (for re-validation)
     */
    async clearDocumentValidations(documentId: string): Promise<void> {
        await this.validationsRepo.deleteByDocumentId(documentId);
    }

    /**
     * Check if document can be accepted (no blocking errors)
     */
    async canAcceptDocument(documentId: string): Promise<{ canAccept: boolean; reason?: string }> {
        const hasErrors = await this.validationsRepo.hasBlockingErrors(documentId);

        if (hasErrors) {
            const counts = await this.validationsRepo.getValidationCountsByDocument(documentId);
            return {
                canAccept: false,
                reason: `Document has ${counts.errors} validation error(s) that must be resolved`,
            };
        }

        return { canAccept: true };
    }

    /**
     * Check if shipment can be exported (no blocking errors across all documents)
     */
    async canExportShipment(shipmentId: string): Promise<{ canExport: boolean; reason?: string }> {
        const hasErrors = await this.validationsRepo.shipmentHasBlockingErrors(shipmentId);

        if (hasErrors) {
            const counts = await this.validationsRepo.getValidationCountsByShipment(shipmentId);
            return {
                canExport: false,
                reason: `Shipment has ${counts.errors} validation error(s) that must be resolved before export`,
            };
        }

        return { canExport: true };
    }

    /**
     * Convert validation entities to results format
     */
    private convertEntitiesToResults(entities: DocumentFieldValidationEntity[]): ValidationResult[] {
        const groupedByField = new Map<string, DocumentFieldValidationEntity[]>();

        // Group by field key
        entities.forEach((entity) => {
            const key = `${entity.fieldKey}_${entity.validationType}`;
            if (!groupedByField.has(key)) {
                groupedByField.set(key, []);
            }
            groupedByField.get(key)!.push(entity);
        });

        // Convert groups to results
        const results: ValidationResult[] = [];

        groupedByField.forEach((group) => {
            const first = group[0];
            const issues: ValidationIssue[] = group.map((entity) => ({
                severity: entity.severity,
                field: entity.fieldKey,
                message: entity.message,
                expected: entity.expectedValue,
                actual: entity.actualValue,
                autoFixable: entity.autoFixable,
            }));

            results.push({
                isValid: first.isValid,
                confidence: first.confidence || 'low',
                issues,
                suggestions: first.suggestions || [],
            });
        });

        return results;
    }

    /**
     * Create error result helper
     */
    private createErrorResult(field: string, message: string): ValidationResult {
        return {
            isValid: false,
            confidence: 'low',
            issues: [
                {
                    severity: 'error',
                    field,
                    message,
                    autoFixable: false,
                },
            ],
            suggestions: [],
        };
    }

    /**
     * PIP: Validate brand_product_name against MPD product name
     */
    async validatePipBrandProductName(
        documentId: string,
        parsedBrandProductName: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('brand_product_name', error || 'Product not linked to shipment');
        }

        // Reuse product consistency validation
        return this.productValidator.validateProductConsistency(
            shipment.productId,
            parsedBrandProductName,
            options,
            documentId,
            shipment.id,
            this.shipmentsRepo.manager,
        );
    }

    /**
     * PIP: Validate packaging component code and revision against packaging_components table
     */
    async validatePipPackagingComponent(
        documentId: string,
        codeAndRevision: string,
        options?: ValidationOptions,
        componentType?: string,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('packaging_component', error || 'Product not linked to shipment');
        }

        // Skip validation if value is empty, null, or 'NIA'
        if (!codeAndRevision || codeAndRevision === 'NIA' || codeAndRevision.trim() === '') {
            return {
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions: [],
            };
        }

        // Component type must be provided for new schema
        if (!componentType) {
            return this.createErrorResult('packaging_component', 'Component type not specified');
        }

        // Extract code and revision from format like "7751-0092-449 (Rev-02-21)"
        const match = codeAndRevision.match(/^([^\s(]+)(?:\s*\(Rev-([^)]+)\))?/);
        if (!match) {
            return {
                isValid: false,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'packaging_component',
                        message: `Could not parse code and revision from: ${codeAndRevision}`,
                        actual: codeAndRevision,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Expected format: CODE (Rev-REVISION) or just CODE'],
            };
        }

        const code = match[1];
        const revision = match[2] || null;

        // Query packaging_components table
        const packagingComponents = await this.shipmentsRepo.manager.query(
            `SELECT component_type, component_number_code, revision
             FROM packaging_components
             WHERE product_id = $1 AND deleted_at IS NULL`,
            [shipment.productId],
        );

        if (!packagingComponents || packagingComponents.length === 0) {
            return {
                isValid: false,
                confidence: 'low',
                issues: [
                    {
                        severity: 'warning',
                        field: 'packaging_component',
                        message: 'No packaging components found in MPD for this product',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Add packaging components to the Master Product Database'],
            };
        }

        // Find matching component by type and code
        const matchingComponent = packagingComponents.find(
            (pc: any) => pc.component_type === componentType && pc.component_number_code === code,
        );

        if (!matchingComponent) {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'packaging_component',
                        message: `Packaging component not found in MPD: ${componentType} - ${code}`,
                        expected: packagingComponents
                            .map((pc: any) => `${pc.component_type}: ${pc.component_number_code}`)
                            .join(', '),
                        actual: `${componentType}: ${code}`,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Verify the component type and code match the Master Product Database'],
            };
        }

        // Check revision if provided
        if (revision && matchingComponent.revision && matchingComponent.revision !== revision) {
            return {
                isValid: false,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'packaging_component',
                        message: `Revision mismatch for ${componentType}`,
                        expected: matchingComponent.revision,
                        actual: revision,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    `Expected revision: ${matchingComponent.revision}`,
                    'Verify if this is an outdated revision or update the MPD',
                ],
            };
        }

        return {
            isValid: true,
            confidence: 'high',
            issues: [],
            suggestions: [],
        };
    }

    /**
     * Validate PIP Label Code against packaging_components table
     * Validates Primary Label component_number_code for the product
     */
    async validatePipLabelCode(
        documentId: string,
        parsedLabelCode: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('pip_label_code', error || 'Product not linked to shipment');
        }

        if (!parsedLabelCode || parsedLabelCode.trim() === '') {
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'pip_label_code',
                        message: 'Label code is required',
                        autoFixable: false,
                    },
                ],
                suggestions: ['Provide a valid label code'],
            };
        }

        // Check for multiple values (comma-separated)
        const multipleValueWarning = this.createMultipleValueWarning('label_code', parsedLabelCode);

        try {
            // Query packaging_components for Primary Label
            const primaryLabels = await this.shipmentsRepo.manager.query(
                `SELECT component_number_code, revision, is_current_version
                 FROM packaging_components
                 WHERE product_id = $1
                   AND component_type = 'Primary Label'
                   AND deleted_at IS NULL
                 ORDER BY is_current_version DESC, created_at DESC`,
                [shipment.productId],
            );

            if (!primaryLabels || primaryLabels.length === 0) {
                const issues: ValidationIssue[] = [
                    {
                        severity: 'warning',
                        field: 'pip_label_code',
                        message: 'No Primary Label packaging components found in Master Product Database',
                        autoFixable: false,
                    },
                ];
                if (multipleValueWarning) issues.push(multipleValueWarning);

                return {
                    isValid: false,
                    confidence: 'low',
                    issues,
                    suggestions: ['Add Primary Label packaging component to the Master Product Database'],
                };
            }

            // Check if parsed label code matches any Primary Label
            const matchingLabel = primaryLabels.find(
                (label: any) => label.component_number_code?.trim() === parsedLabelCode.trim(),
            );

            if (matchingLabel) {
                // Check if it's the current version
                if (!matchingLabel.is_current_version) {
                    const issues: ValidationIssue[] = [
                        {
                            severity: 'warning',
                            field: 'pip_label_code',
                            message: 'Label code matches but is not the current version',
                            expected: primaryLabels.find((l: any) => l.is_current_version)?.component_number_code,
                            actual: parsedLabelCode.trim(),
                            autoFixable: false,
                        },
                    ];
                    if (multipleValueWarning) issues.push(multipleValueWarning);

                    return {
                        isValid: true,
                        confidence: 'medium',
                        issues,
                        suggestions: [
                            `Current version: ${primaryLabels.find((l: any) => l.is_current_version)?.component_number_code || 'Not found'}`,
                        ],
                    };
                }

                return {
                    isValid: true,
                    confidence: 'high',
                    issues: multipleValueWarning ? [multipleValueWarning] : [],
                    suggestions: [],
                };
            }

            // No match found
            const currentLabel = primaryLabels.find((l: any) => l.is_current_version);
            const issues: ValidationIssue[] = [
                {
                    severity: 'error',
                    field: 'pip_label_code',
                    message: `Label code does not match any Primary Label in Master Product Database`,
                    expected: currentLabel?.component_number_code || primaryLabels[0]?.component_number_code,
                    actual: parsedLabelCode.trim(),
                    autoFixable: false,
                },
            ];
            if (multipleValueWarning) issues.push(multipleValueWarning);

            return {
                isValid: false,
                confidence: 'high',
                issues,
                suggestions: [
                    `Expected label code: ${currentLabel?.component_number_code || primaryLabels[0]?.component_number_code}`,
                    'Verify the label code matches the Master Product Database',
                ],
            };
        } catch (err) {
            this.logger.error(`Error validating PIP label code: ${err.message}`, err.stack);
            return this.createErrorResult('pip_label_code', `Validation error: ${err.message}`);
        }
    }

    /**
     * Validate that finished product specification document matches specifications table
     * Also validates COA specification fields against FPS document when parsedValue is provided
     */
    async validateFinishedProductSpecMatch(
        documentId: string,
        options?: ValidationOptions,
        fieldKey?: string,
        parsedValue?: any,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('test_results', error || 'Shipment not found');
        }

        this.logger.log(
            `Validating finished product specification match for document: ${documentId}${fieldKey ? `, field: ${fieldKey}` : ''}`,
        );

        if (!shipment.productId) {
            return {
                isValid: true,
                confidence: 'low',
                issues: [],
                suggestions: ['No product linked to shipment. Cannot validate finished product specification.'],
            };
        }

        try {
            // Get finished product specification document from finished_product_specification_documents table
            const fpsDocResult = await this.shipmentsRepo.manager.query(
                `SELECT document_number, document_version
                 FROM finished_product_specification_documents
                 WHERE product_id = $1
                   AND parse_status = 'Parsed'
                   AND deleted_at IS NULL
                 ORDER BY created_at DESC
                 LIMIT 1`,
                [shipment.productId],
            );

            // Get specification from specifications table
            const specResult = await this.shipmentsRepo.manager.query(
                `SELECT document_number, revision
                 FROM specifications
                 WHERE product_id = $1
                   AND specification_type = 'Finished Product Specification'
                   AND deleted_at IS NULL
                 ORDER BY created_at DESC
                 LIMIT 1`,
                [shipment.productId],
            );

            // If neither exists, return info message
            if ((!fpsDocResult || fpsDocResult.length === 0) && (!specResult || specResult.length === 0)) {
                return {
                    isValid: true,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'test_results',
                            message:
                                'No finished product specification document or specification found in Master Product Database.',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Add finished product specification to Master Product Database.'],
                };
            }

            // If only one exists, return warning
            if (!fpsDocResult || fpsDocResult.length === 0) {
                return {
                    isValid: false,
                    confidence: 'high',
                    issues: [
                        {
                            severity: 'error',
                            field: 'test_results',
                            message:
                                'No finished product specification document found, but specification exists in Master Product Database.',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Upload finished product specification document to verify consistency.'],
                };
            }

            if (!specResult || specResult.length === 0) {
                return {
                    isValid: false,
                    confidence: 'high',
                    issues: [
                        {
                            severity: 'error',
                            field: 'test_results',
                            message:
                                'Finished product specification document exists, but no specification found in Master Product Database.',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Add specification entry to Master Product Database.'],
                };
            }

            // Both exist - compare document numbers and versions
            const fpsDoc = fpsDocResult[0];
            const spec = specResult[0];

            const fpsDocNumber = String(fpsDoc.document_number || '').trim();
            const fpsVersion = String(fpsDoc.document_version || '').trim();
            const specDocNumber = String(spec.document_number || '').trim();
            const specRevision = String(spec.revision || '').trim();

            const issues: ValidationIssue[] = [];

            // Check document number match
            if (fpsDocNumber !== specDocNumber) {
                issues.push({
                    severity: 'warning',
                    field: 'fps_document_number',
                    message: `Document number in FPS document ("${fpsDocNumber}") doesn't match Master Product Database ("${specDocNumber}").`,
                    expected: specDocNumber,
                    actual: fpsDocNumber,
                    autoFixable: false,
                });
            }

            // Check version/revision match
            if (fpsVersion !== specRevision) {
                issues.push({
                    severity: 'warning',
                    field: 'fps_document_version',
                    message: `Document version in FPS document ("${fpsVersion}") doesn't match Master Product Database revision ("${specRevision}").`,
                    expected: specRevision,
                    actual: fpsVersion,
                    autoFixable: false,
                });
            }

            // If any issues found, return warning (not invalid since user can fix in review)
            if (issues.length > 0) {
                return {
                    isValid: true, // Changed to true so it doesn't block the process
                    confidence: 'medium',
                    issues,
                    suggestions: [
                        'Review and correct the document number and/or version in the "Review Parsed Data" section.',
                        "Ensure the values match what's in the Master Product Database for this product.",
                        'The corrected values will automatically sync to the specifications table when you save.',
                    ],
                };
            }

            // If validating a specific COA field, compare it against FPS document
            if (fieldKey && parsedValue !== undefined) {
                const parsedValueStr = parsedValue != null ? String(parsedValue).trim() : '';

                if (fieldKey.includes('specification_number')) {
                    if (!parsedValueStr) {
                        return {
                            isValid: false,
                            confidence: 'high',
                            issues: [
                                {
                                    severity: 'error',
                                    field: fieldKey,
                                    message: `Specification number not found in COA. Expected: "${fpsDocNumber}".`,
                                    expected: fpsDocNumber,
                                    actual: '',
                                    autoFixable: false,
                                },
                            ],
                            suggestions: [
                                'Ensure the COA contains a specification number (e.g., "Spec No.", "Document No.").',
                                `Expected specification number: ${fpsDocNumber}`,
                            ],
                        };
                    }
                    if (parsedValueStr !== fpsDocNumber) {
                        return {
                            isValid: false,
                            confidence: 'high',
                            issues: [
                                {
                                    severity: 'error',
                                    field: fieldKey,
                                    message: `COA specification number ("${parsedValueStr}") doesn't match FPS document ("${fpsDocNumber}").`,
                                    expected: fpsDocNumber,
                                    actual: parsedValueStr,
                                    autoFixable: false,
                                },
                            ],
                            suggestions: [
                                'Verify the specification number extracted from the COA is correct.',
                                'Ensure the COA is for the correct product and matches the FPS document.',
                                `Expected specification number: ${fpsDocNumber}`,
                            ],
                        };
                    }
                } else if (fieldKey.includes('specification_revision')) {
                    if (!parsedValueStr) {
                        return {
                            isValid: false,
                            confidence: 'high',
                            issues: [
                                {
                                    severity: 'error',
                                    field: fieldKey,
                                    message: `Specification revision not found in COA. Expected: "${fpsVersion}".`,
                                    expected: fpsVersion,
                                    actual: '',
                                    autoFixable: false,
                                },
                            ],
                            suggestions: [
                                'Ensure the COA contains a specification revision (e.g., "Rev.", "Version").',
                                `Expected specification revision: ${fpsVersion}`,
                            ],
                        };
                    }
                    if (parsedValueStr !== fpsVersion) {
                        return {
                            isValid: false,
                            confidence: 'high',
                            issues: [
                                {
                                    severity: 'error',
                                    field: fieldKey,
                                    message: `COA specification revision ("${parsedValueStr}") doesn't match FPS document version ("${fpsVersion}").`,
                                    expected: fpsVersion,
                                    actual: parsedValueStr,
                                    autoFixable: false,
                                },
                            ],
                            suggestions: [
                                'Verify the specification revision extracted from the COA is correct.',
                                'Ensure the COA is for the correct product version and matches the FPS document.',
                                `Expected specification revision: ${fpsVersion}`,
                            ],
                        };
                    }
                }

                // Field-specific validation passed
                return {
                    isValid: true,
                    confidence: 'high',
                    issues: [],
                    suggestions: [],
                };
            }

            // All good
            return {
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions: [],
            };
        } catch (err) {
            this.logger.error(`Error validating finished product spec match: ${err.message}`, err.stack);
            return this.createErrorResult('test_results', `Validation error: ${err.message}`);
        }
    }

    /**
     * Validate expiry_date_shown from PhysicalInspectionChecklist against expiry dates from other documents
     * Compares with: BatchCertificate, CertificateOfConformance, CertificateOfManufacture, ReceivingInspectionForm
     */
    async validateExpiryDateShown(
        documentId: string,
        expiryDateShown: Date | string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('expiry_date_shown', error || 'Shipment not found');
        }

        const expiryDateShownStr = String(expiryDateShown);
        const multipleValueWarning = this.createMultipleValueWarning('expiry_date_shown', expiryDateShownStr);
        const expiryDateFieldKeys = [
            'product_information.expiry_date',
            'product_and_package_details.expiry_date',
            'critical_business_fields.expiry_date',
            'manufacturing_dates.expiry_date',
            'expiration_date',
            'expiry_date',
        ];

        try {
            // Parse expiry_date_shown to Date
            const shownDate = new Date(expiryDateShownStr);
            if (isNaN(shownDate.getTime())) {
                const issues: ValidationIssue[] = [
                    {
                        severity: 'error',
                        field: 'expiry_date_shown',
                        message: `Date format error: "${expiryDateShownStr}" is not a valid date format. Expected format (e.g., YYYY-MM-DD)`,
                        actual: expiryDateShownStr,
                        autoFixable: false,
                    },
                ];
                if (multipleValueWarning) issues.push(multipleValueWarning);

                return {
                    isValid: false,
                    confidence: 'high',
                    issues,
                    suggestions: ['Provide a valid date format (e.g., YYYY-MM-DD)'],
                };
            }

            // Query expiry dates from all relevant documents
            const expiryDateFields = await this.shipmentsRepo.manager.query(
                `SELECT dpf.field_key, dpf.value_date, dpf.value_text, dpf.accepted_value_date, dpf.value_text, dpf.accepted_value_text, sd.type as document_type
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON sd.id = dpf.document_id
                 WHERE sd.shipment_id = $1
                   AND dpf.field_key = ANY ($2)
                   AND(
                        dpf.value_date IS NOT NULL
                        OR dpf.value_text IS NOT NULL
                        OR dpf.accepted_value_date IS NOT NULL
                        OR dpf.accepted_value_text IS NOT NULL
                   )`,
                [shipment.id, expiryDateFieldKeys],
            );

            if (!expiryDateFields || expiryDateFields.length === 0) {
                const issues: ValidationIssue[] = [
                    {
                        severity: 'warning',
                        field: 'expiry_date_shown',
                        message: 'No expiry dates found in other documents to compare against',
                        actual: expiryDateShownStr,
                        autoFixable: false,
                    },
                ];
                if (multipleValueWarning) issues.push(multipleValueWarning);

                return {
                    isValid: true,
                    confidence: 'low',
                    issues,
                    suggestions: ['Upload Batch Certificate, COC, COM, or Receiving Report with expiry date'],
                };
            }

            this.logger.log(`📅 Found ${expiryDateFields.length} expiry date fields from other documents to compare`);

            // Compare with each found expiry date
            const comparisonResults: Array<{
                documentType: string;
                fieldKey: string;
                expiryDate: Date;
                comparison: 'equal' | 'greater' | 'less';
            }> = [];

            for (const field of expiryDateFields) {
                const expiryDateValue = field.value_date || field.value_text;
                const expiryDate = new Date(expiryDateValue);

                if (isNaN(expiryDate.getTime())) {
                    continue;
                }

                // Normalize to same time (midnight UTC) for comparison
                const normalizedShown = new Date(shownDate);
                normalizedShown.setUTCHours(0, 0, 0, 0);
                const normalizedExpiry = new Date(expiryDate);
                normalizedExpiry.setUTCHours(0, 0, 0, 0);

                let comparison: 'equal' | 'greater' | 'less';
                if (normalizedExpiry.getTime() === normalizedShown.getTime()) {
                    comparison = 'equal';
                } else if (normalizedExpiry.getTime() > normalizedShown.getTime()) {
                    comparison = 'greater';
                } else {
                    comparison = 'less';
                }

                comparisonResults.push({
                    documentType: field.document_type,
                    fieldKey: field.field_key,
                    expiryDate: normalizedExpiry,
                    comparison,
                });

                this.logger.log(
                    `   📋 ${field.document_type} (${field.field_key}): ${normalizedExpiry.toISOString().split('T')[0]} → ${comparison}`,
                );
            }

            // Determine overall validation result
            const hasEqual = comparisonResults.some((r) => r.comparison === 'equal');
            const hasGreater = comparisonResults.some((r) => r.comparison === 'greater');
            const hasLess = comparisonResults.some((r) => r.comparison === 'less');

            const issues: ValidationIssue[] = [];

            // If any document has expiry date less than shown date → ERROR
            if (hasLess) {
                const lessResults = comparisonResults.filter((r) => r.comparison === 'less');
                const displayNames = lessResults
                    .map((r) => this.documentTypeDisplayNames[r.documentType] || r.documentType)
                    .join(', ');
                issues.push({
                    severity: 'error',
                    field: 'expiry_date_shown',
                    message: `Expiry date in QR-014 is later than expiry date(s) in ${displayNames}`,
                    expected: lessResults[0].expiryDate.toISOString().split('T')[0],
                    actual: shownDate.toISOString().split('T')[0],
                    autoFixable: false,
                });
            }

            // If any document has expiry date greater than shown date → WARNING
            if (hasGreater && !hasLess) {
                const greaterResults = comparisonResults.filter((r) => r.comparison === 'greater');
                const displayNames = greaterResults
                    .map((r) => this.documentTypeDisplayNames[r.documentType] || r.documentType)
                    .join(', ');
                issues.push({
                    severity: 'warning',
                    field: 'expiry_date_shown',
                    message: `Expiry date in QR-014 is earlier than expiry date(s) in ${displayNames}`,
                    expected: greaterResults[0].expiryDate.toISOString().split('T')[0],
                    actual: shownDate.toISOString().split('T')[0],
                    autoFixable: false,
                });
            }

            // If all equal → SUCCESS
            if (hasEqual && !hasGreater && !hasLess) {
                const displayNames = comparisonResults
                    .map((r) => this.documentTypeDisplayNames[r.documentType] || r.documentType)
                    .join(', ');
                issues.push({
                    severity: 'info',
                    field: 'expiry_date_shown',
                    message: `Expiry date in QR-014 matches expiry date(s) in ${displayNames}`,
                    expected: shownDate.toISOString().split('T')[0],
                    actual: shownDate.toISOString().split('T')[0],
                    autoFixable: false,
                });
            }

            if (multipleValueWarning) issues.push(multipleValueWarning);

            const isValid = !hasLess; // Valid if no expiry dates are less than shown date
            const confidence: ValidationConfidence = hasEqual ? 'high' : hasGreater ? 'medium' : 'low';

            return {
                isValid,
                confidence,
                issues,
                suggestions: hasLess
                    ? ['Verify the expiry date in QR-014 on the product label matches the certificate documents']
                    : [],
            };
        } catch (err) {
            this.logger.error(`Error validating expiry date shown: ${err.message}`, err.stack);
            return this.createErrorResult('expiry_date_shown', `Validation error: ${err.message}`);
        }
    }

    /**
     * Validate unique_identifier_description against the linked product.uicDescription
     * Rules:
     * - Exact match or substring match => success (high)
     * - similarity >= 0.80 => success (high) with info note
     * - similarity >= 0.60 and < 0.80 => success (medium) with warning
     * - similarity < 0.60 => failure (low) with error
     */
    async validateUniqueIdentifierDescriptionMatch(
        documentId: string,
        parsedUniqueIdentifierDescription: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment || !shipment.productId) {
            return this.createErrorResult('unique_identifier_description', error || 'Product not linked to shipment');
        }

        const parsedRaw = String(parsedUniqueIdentifierDescription || '').trim();
        const multipleValueWarning = this.createMultipleValueWarning('unique_identifier_description', parsedRaw);

        if (!parsedRaw) {
            const issues: ValidationIssue[] = [
                {
                    severity: 'warning',
                    field: 'unique_identifier_description',
                    message: 'Unique Identifier Description is missing from document',
                    autoFixable: false,
                },
            ];
            if (multipleValueWarning) issues.push(multipleValueWarning);

            return {
                isValid: true,
                confidence: 'low',
                issues,
                suggestions: ['Verify that the document contains a Unique Identifier Description section'],
            };
        }

        const product = await this.productsService.findOne(shipment.productId);
        const uicExpiryValue = (product as any)?.uicExpiry;
        if (!uicExpiryValue) {
            const issues: ValidationIssue[] = [
                {
                    severity: 'error',
                    field: 'unique_identifier_description',
                    message:
                        'Product UIC expiry date is not set. Cannot validate Unique Identifier Certificate expiry.',
                    autoFixable: false,
                },
            ];
            if (multipleValueWarning) issues.push(multipleValueWarning);

            return {
                isValid: false,
                confidence: 'high',
                issues,
                suggestions: ['Set Product → UIC Expiry date to enable Unique Identifier Certificate validation'],
            };
        }

        if (uicExpiryValue) {
            const uicExpiryDate = new Date(uicExpiryValue);
            if (isNaN(uicExpiryDate.getTime())) {
                const issues: ValidationIssue[] = [
                    {
                        severity: 'error',
                        field: 'unique_identifier_description',
                        message: `Product UIC expiry date is not a valid date: "${String(uicExpiryValue)}".`,
                        actual: String(uicExpiryValue),
                        autoFixable: false,
                    },
                ];
                if (multipleValueWarning) issues.push(multipleValueWarning);

                return {
                    isValid: false,
                    confidence: 'high',
                    issues,
                    suggestions: ['Fix Product → UIC Expiry date to enable Unique Identifier Certificate validation'],
                };
            }

            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const normalizedExpiry = new Date(uicExpiryDate);
            normalizedExpiry.setHours(0, 0, 0, 0);

            if (normalizedExpiry.getTime() < today.getTime()) {
                const issues: ValidationIssue[] = [
                    {
                        severity: 'error',
                        field: 'unique_identifier_description',
                        message: `Product Unique Identifier Certificate is expired (UIC Expiry: ${this.formatDateYYYYMMDD(normalizedExpiry)})`,
                        expected: `>= ${today.toISOString().split('T')[0]}`,
                        actual: normalizedExpiry.toISOString().split('T')[0],
                        autoFixable: false,
                    },
                ];
                if (multipleValueWarning) issues.push(multipleValueWarning);

                return {
                    isValid: false,
                    confidence: 'high',
                    issues,
                    suggestions: ['Update Product → UIC Expiry or renew the Unique Identifier Certificate'],
                };
            }
        }
        const expectedRaw = String((product as any)?.uicDescription || '').trim();

        if (!expectedRaw) {
            const issues: ValidationIssue[] = [
                {
                    severity: 'warning',
                    field: 'unique_identifier_description',
                    message:
                        'Product UIC description is not set. Cannot validate Unique Identifier Description against product.',
                    actual: parsedRaw,
                    autoFixable: false,
                },
            ];
            if (multipleValueWarning) issues.push(multipleValueWarning);

            return {
                isValid: true,
                confidence: 'low',
                issues,
                suggestions: ['Set Product → UIC Description to enable this validation'],
            };
        }

        const parsedNorm = normalizeString(parsedRaw);
        const expectedNorm = normalizeString(expectedRaw);

        // Exact match or substring match => success (high)
        const exactOrSubstringMatch =
            parsedNorm === expectedNorm ||
            (parsedNorm && expectedNorm && (parsedNorm.includes(expectedNorm) || expectedNorm.includes(parsedNorm)));

        if (exactOrSubstringMatch) {
            const issues: ValidationIssue[] = [];
            if (multipleValueWarning) issues.push(multipleValueWarning);
            return {
                isValid: true,
                confidence: 'high',
                issues,
                suggestions: [],
            };
        }

        const similarity = calculateSimilarity(parsedNorm, expectedNorm);

        const base = {
            expected: expectedRaw,
            actual: parsedRaw,
            autoFixable: false,
        };

        const issues: ValidationIssue[] = [];
        if (similarity >= 0.8) {
            issues.push({
                severity: 'info',
                field: 'unique_identifier_description',
                message: `Unique Identifier Description is similar to product UIC description.`,
                ...base,
            });
            if (multipleValueWarning) issues.push(multipleValueWarning);
            return {
                isValid: true,
                confidence: 'high',
                issues,
                suggestions: [],
            };
        }

        if (similarity >= 0.6) {
            issues.push({
                severity: 'warning',
                field: 'unique_identifier_description',
                message: `Unique Identifier Description partially matches product UIC description.`,
                ...base,
            });
            if (multipleValueWarning) issues.push(multipleValueWarning);
            return {
                isValid: true,
                confidence: 'medium',
                issues,
                suggestions: ['Review the Unique Identifier Description text for accuracy'],
            };
        }

        issues.push({
            severity: 'error',
            field: 'unique_identifier_description',
            message: `Unique Identifier Description does not match product UIC description.`,
            ...base,
        });
        if (multipleValueWarning) issues.push(multipleValueWarning);

        return {
            isValid: false,
            confidence: 'low',
            issues,
            suggestions: ['Verify the document Unique Identifier Description matches the product UIC description'],
        };
    }
}
