/**
 * Field Validation Integration Examples
 *
 * This file demonstrates how to integrate the Field Validation Service
 * into your shipment processing workflow.
 */

import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { FieldValidationService } from '../services/field-validation.service';
import { ValidationType } from '../interfaces/validation.interface';
import { ShipmentsRepository } from '../repositories/shipments.repository';
import { DocumentFieldValidationsRepository } from '../repositories/document-field-validations.repository';

@Injectable()
export class ValidationIntegrationExamples {
    private readonly logger = new Logger(ValidationIntegrationExamples.name);

    constructor(
        private readonly validationService: FieldValidationService,
        private readonly shipmentsRepo: ShipmentsRepository,
        private readonly validationsRepo: DocumentFieldValidationsRepository,
    ) {}

    /**
     * Example 1: Validate fields after ML callback
     * Hook this into your handleMLCallback method
     */
    async validateAfterMLProcessing(documentId: string, extractedFields: Record<string, any>): Promise<void> {
        this.logger.log(`Running post-ML validation for document ${documentId}`);

        // Validate product name if present
        if (extractedFields['metadata.product_name']) {
            const result = await this.validationService.validateField(
                documentId,
                'metadata.product_name',
                extractedFields['metadata.product_name'],
                ValidationType.PRODUCT_NAME_MATCH,
            );

            if (!result.isValid) {
                this.logger.warn(`Product name validation failed for ${documentId}:`, result.issues);
            } else {
                this.logger.log(`Product name validation passed (confidence: ${result.confidence})`);
            }
        }

        // Add more validations as they're implemented
        // if (extractedFields['metadata.batch_lot_number']) { ... }
        // if (extractedFields['metadata.expiration_date']) { ... }

        // Update shipment-level validation counts
        await this.updateShipmentValidationCounts(documentId);
    }

    /**
     * Example 2: Check validation status before accepting fields
     * Add this to your bulkUpdateAndAcceptFields method
     */
    async checkBeforeAccept(documentId: string): Promise<void> {
        const { canAccept, reason } = await this.validationService.canAcceptDocument(documentId);

        if (!canAccept) {
            this.logger.error(`Cannot accept document ${documentId}: ${reason}`);
            throw new BadRequestException(`Cannot accept document: ${reason}`);
        }

        this.logger.log(`Validation check passed for document ${documentId}`);
    }

    /**
     * Example 3: Validate before CSV export
     * Add this to your exportCsv method
     */
    async checkBeforeExport(shipmentId: string): Promise<void> {
        // Check progress (existing)
        const shipment = await this.shipmentsRepo.findOne({ where: { id: shipmentId } as any });

        if (!shipment) {
            throw new BadRequestException('Shipment not found');
        }

        if (shipment.progressPercent < 100) {
            throw new BadRequestException(
                `Export not available. Current progress: ${shipment.progressPercent}%. Please complete all required documents.`,
            );
        }

        // Check validations (new)
        const { canExport, reason } = await this.validationService.canExportShipment(shipmentId);

        if (!canExport) {
            this.logger.error(`Cannot export shipment ${shipmentId}: ${reason}`);
            throw new BadRequestException(`Cannot export: ${reason}`);
        }

        this.logger.log(`All validation checks passed for shipment ${shipmentId}, proceeding with export`);
    }

    /**
     * Example 4: Get validation summary for UI display
     */
    async getValidationSummaryForUI(shipmentId: string): Promise<any> {
        const summary = await this.validationService.getShipmentValidationSummary(shipmentId);

        return {
            totalValidations: summary.totalValidations,
            status: summary.errorCount === 0 ? 'valid' : 'invalid',
            errors: summary.errorCount,
            warnings: summary.warningCount,
            info: summary.infoCount,
            lastValidated: summary.validatedAt,
            canExport: summary.errorCount === 0,
            issues: summary.results
                .filter((r) => !r.isValid)
                .flatMap((r) => r.issues)
                .map((issue) => ({
                    severity: issue.severity,
                    field: issue.field,
                    message: issue.message,
                    expected: issue.expected,
                    actual: issue.actual,
                    canAutoFix: issue.autoFixable,
                })),
        };
    }

    /**
     * Example 5: Re-run validation when product is linked
     * Call this when user links a product to a shipment
     */
    async revalidateAfterProductLink(shipmentId: string): Promise<void> {
        this.logger.log(`Re-running validations after product link for shipment ${shipmentId}`);

        // Get all documents for this shipment
        const documents = await this.shipmentsRepo.manager.query(
            `SELECT id FROM shipment_documents WHERE shipment_id = $1`,
            [shipmentId],
        );

        // Re-validate each document
        for (const doc of documents) {
            // Clear old validations
            await this.validationService.clearDocumentValidations(doc.id);

            // Get parsed fields
            const fields = await this.shipmentsRepo.manager.query(
                `SELECT field_key, value_text FROM document_parsed_fields WHERE document_id = $1`,
                [doc.id],
            );

            // Re-run product name validation
            const productNameField = fields.find(
                (f) =>
                    f.field_key === 'metadata.product_name' ||
                    f.field_key === 'product_name' ||
                    f.field_key.includes('product'),
            );

            if (productNameField?.value_text) {
                await this.validationService.validateField(
                    doc.id,
                    productNameField.field_key,
                    productNameField.value_text,
                    ValidationType.PRODUCT_NAME_MATCH,
                );
            }
        }

        // Update shipment counts
        await this.updateShipmentValidationCounts(shipmentId);

        this.logger.log(`Re-validation complete for shipment ${shipmentId}`);
    }

    /**
     * Example 6: Batch validation for multiple fields
     */
    async batchValidateDocument(documentId: string): Promise<void> {
        this.logger.log(`Running batch validation for document ${documentId}`);

        // Get all parsed fields
        const fields = await this.shipmentsRepo.manager.query(
            `SELECT field_key, value_text, value_number, value_date
       FROM document_parsed_fields
       WHERE document_id = $1`,
            [documentId],
        );

        // Map field keys to validation types
        const validationMap: Record<string, ValidationType> = {
            'metadata.product_name': ValidationType.PRODUCT_NAME_MATCH,
            product_name: ValidationType.PRODUCT_NAME_MATCH,
            // Add more mappings as validations are implemented
            // 'metadata.batch_lot_number': ValidationType.LOT_NUMBER_CONSISTENCY,
            // 'fabricator': ValidationType.FABRICATOR_MATCH,
        };

        // Run validations
        for (const field of fields) {
            const validationType = validationMap[field.field_key];

            if (validationType) {
                const value = field.value_text || field.value_number || field.value_date;

                if (value) {
                    try {
                        await this.validationService.validateField(documentId, field.field_key, value, validationType);
                    } catch (error) {
                        this.logger.error(`Validation error for ${field.field_key}:`, error);
                    }
                }
            }
        }

        this.logger.log(`Batch validation complete for document ${documentId}`);
    }

    /**
     * Helper: Update shipment-level validation counts
     */
    private async updateShipmentValidationCounts(documentIdOrShipmentId: string): Promise<void> {
        // Try to find shipment ID
        let shipmentId = documentIdOrShipmentId;

        // If it's a document ID, get the shipment ID
        const doc = await this.shipmentsRepo.manager.query(`SELECT shipment_id FROM shipment_documents WHERE id = $1`, [
            documentIdOrShipmentId,
        ]);

        if (doc.length > 0) {
            shipmentId = doc[0].shipment_id;
        }

        // Get validation counts for shipment
        const counts = await this.validationsRepo.getValidationCountsByShipment(shipmentId);

        // Update shipment record
        await this.shipmentsRepo.update(
            { id: shipmentId } as any,
            {
                validationErrorsCount: counts.errors,
                validationWarningsCount: counts.warnings,
                lastValidatedAt: new Date(),
            } as any,
        );

        this.logger.log(
            `Updated shipment ${shipmentId} validation counts: ${counts.errors} errors, ${counts.warnings} warnings`,
        );
    }

    /**
     * Example 7: Get detailed validation report
     */
    async generateValidationReport(shipmentId: string): Promise<any> {
        const summary = await this.validationService.getShipmentValidationSummary(shipmentId);

        // Group issues by document
        const documentIssues = new Map();

        for (const result of summary.results) {
            for (const issue of result.issues) {
                if (!documentIssues.has(issue.field)) {
                    documentIssues.set(issue.field, []);
                }
                documentIssues.get(issue.field).push(issue);
            }
        }

        return {
            shipmentId,
            validatedAt: summary.validatedAt,
            overallStatus: summary.errorCount === 0 ? 'PASS' : 'FAIL',
            summary: {
                total: summary.totalValidations,
                passed: summary.passed,
                failed: summary.failed,
                errors: summary.errorCount,
                warnings: summary.warningCount,
                info: summary.infoCount,
            },
            canExport: summary.errorCount === 0,
            issuesByField: Object.fromEntries(documentIssues),
            recommendations:
                summary.errorCount > 0
                    ? [
                          'Resolve validation errors before exporting',
                          'Check product linkage',
                          'Verify document accuracy',
                      ]
                    : ['All validations passed', 'Ready for export'],
        };
    }
}

/**
 * Quick Start: Add to your ShipmentsService
 *
 * 1. Inject FieldValidationService:
 *    constructor(private validationService: FieldValidationService) {}
 *
 * 2. In handleMLCallback, after storing fields:
 *    await this.validateAfterMLProcessing(documentId, extractedFields);
 *
 * 3. In bulkUpdateAndAcceptFields, before accepting:
 *    await this.checkBeforeAccept(docId);
 *
 * 4. In exportCsv, before export:
 *    await this.checkBeforeExport(shipmentId);
 */
