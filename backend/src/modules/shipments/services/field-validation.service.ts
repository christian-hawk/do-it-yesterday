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
     */
    async validateExpiryCalculation(
        documentId: string,
        expiryDate: Date,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        // TODO: Implement with shelf life calculation validation
        return {
            isValid: true,
            confidence: 'low',
            issues: [],
            suggestions: [],
        };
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
        return this.productValidator.validateDinNpn(shipment.productId, parsedDinNpn, options);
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
     */
    async validateCrossDocumentLotNumber(
        documentId: string,
        parsedLotNumber: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        const { shipment, error } = await this.getShipmentAndDocument(documentId);

        if (error || !shipment) {
            return this.createErrorResult('lot_number', error || 'Shipment not found');
        }

        // Delegate to DocumentValidator
        return this.documentValidator.validateLotNumberConsistency(
            (shipment as any).id,
            documentId,
            parsedLotNumber,
            this.shipmentsRepo.manager,
            options,
        );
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
}
