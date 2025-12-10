import { Injectable, Logger } from '@nestjs/common';
import {
    ValidationResult,
    ValidationIssue,
    ValidationType,
    ValidationOptions,
    ValidationSummary,
} from '../interfaces/validation.interface';
import { DocumentFieldValidationsRepository } from '../repositories/document-field-validations.repository';
import { DocumentFieldValidationEntity } from '../entities/document-field-validation.entity';
import { ShipmentDocumentsRepository } from '../repositories/shipment-documents.repository';
import { ShipmentsRepository } from '../repositories/shipments.repository';
import { ProductService } from '@qc/modules/products/services/products.service';
import {
    ManufacturerValidator,
    ProductValidator,
    DocumentValidator,
    SpecificationValidator,
} from '../validators';

/**
 * Service for validating parsed document fields against Master Product Database
 * and Client Information Records
 *
 * This service now delegates to specialized validators for better code organization
 */
@Injectable()
export class FieldValidationService {
    private readonly logger = new Logger(FieldValidationService.name);

    constructor(
        private readonly validationsRepo: DocumentFieldValidationsRepository,
        private readonly shipmentDocsRepo: ShipmentDocumentsRepository,
        private readonly shipmentsRepo: ShipmentsRepository,
        private readonly productsService: ProductService,
        private readonly manufacturerValidator: ManufacturerValidator,
        private readonly productValidator: ProductValidator,
        private readonly documentValidator: DocumentValidator,
        private readonly specificationValidator: SpecificationValidator,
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

        // Check for multiple values first
        const expiryDateStr = String(expiryDate);
        const multipleValueWarning = this.createMultipleValueWarning('expiry_date', expiryDateStr);

        try {
            // Query for expiry dates from BatchCertificate and ReceivingInspectionForm
            const expiryFields = await this.shipmentsRepo.manager.query(
                `SELECT dpf.field_key, dpf.value_date, dpf.value_text, sd.type as document_type
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON sd.id = dpf.document_id
                 WHERE sd.shipment_id = $1
                   AND sd.type IN ('BatchCertificate', 'ReceivingInspectionForm')
                   AND dpf.field_key IN ('product_information.expiry_date', 'product_and_package_details.expiry_date')
                   AND (dpf.value_date IS NOT NULL OR dpf.value_text IS NOT NULL)`,
                [shipment.id],
            );

            if (!expiryFields || expiryFields.length === 0) {
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'expiry_date',
                            message: 'No expiry date found in BatchCertificate or ReceivingInspectionForm to compare against',
                            autoFixable: false,
                        },
                        ...(multipleValueWarning ? [multipleValueWarning] : []),
                    ],
                    suggestions: ['Ensure BatchCertificate or ReceivingInspectionForm contains expiry date information'],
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
            let hasMatch = false;

            for (const field of expiryFields) {
                const parsedExpiryDate = field.value_date || field.value_text;
                if (!parsedExpiryDate) continue;

                const referenceDate = new Date(parsedExpiryDate);
                if (Number.isNaN(referenceDate.getTime())) {
                    this.logger.warn(`Invalid date format in ${field.document_type}: ${parsedExpiryDate}`);
                    continue;
                }

                // Compare dates (ignore time component)
                const providedDateOnly = new Date(providedDate.toISOString().split('T')[0]);
                const referenceDateOnly = new Date(referenceDate.toISOString().split('T')[0]);

                if (providedDateOnly.getTime() === referenceDateOnly.getTime()) {
                    hasMatch = true;
                    break;
                }

                // Calculate difference in days
                const diffTime = Math.abs(providedDateOnly.getTime() - referenceDateOnly.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                issues.push({
                    severity: diffDays <= 7 ? 'warning' : 'error',
                    field: 'expiry_date',
                    message: `Expiry date mismatch: provided ${providedDate.toISOString().split('T')[0]}, but ${field.document_type} shows ${referenceDate.toISOString().split('T')[0]} (${diffDays} days difference)`,
                    expected: referenceDate.toISOString().split('T')[0],
                    actual: providedDate.toISOString().split('T')[0],
                    autoFixable: false,
                });
            }

            // Add multiple value warning if present
            if (multipleValueWarning) {
                issues.push(multipleValueWarning);
            }

            if (hasMatch) {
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
                suggestions: [
                    'Verify the expiry date matches the information in BatchCertificate or ReceivingInspectionForm',
                ],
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
    private addMultipleValueWarning(
        result: ValidationResult,
        fieldName: string,
        fieldValue: string,
    ): ValidationResult {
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
        return this.documentValidator.validateCertificationStandards(
            certificationStandards,
            documentId,
            options,
        );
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
            (pc: any) =>
                pc.component_type === componentType &&
                pc.component_number_code === code,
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
}
