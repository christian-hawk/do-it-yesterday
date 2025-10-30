import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BaseValidator } from './base-validator';
import {
    ValidationResult,
    ValidationOptions,
} from '../interfaces/validation.interface';
import { calculateSimilarity, normalizeString } from '../utils/fuzzy-matching.util';

/**
 * Validator for specification document validations
 * Handles validation of master manufacturing and packaging documents
 */
@Injectable()
export class SpecificationValidator extends BaseValidator {
    constructor() {
        super('SpecificationValidator');
    }

    /**
     * Validate master manufacturing document number against MPD specifications
     */
    async validateMasterManufacturingDoc(
        productId: string,
        parsedDocNumber: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('📄 MASTER MANUFACTURING DOCUMENT VALIDATION');

        try {
            this.logger.log(`📦 Product ID: ${productId}`);
            this.logger.log(`📄 Parsed Document Number: "${parsedDocNumber}"`);

            // Query specifications from MPD for this product
            const specifications = await entityManager.query(
                `SELECT document_number, revision, specification_type, description
                 FROM specifications
                 WHERE product_id = $1
                   AND specification_type IN ('Manufacturing', 'Production', 'Master')
                   AND deleted_at IS NULL
                 ORDER BY is_current_version DESC, revision_date DESC`,
                [productId],
            );

            this.logger.log(`✅ Found ${specifications.length} manufacturing specification(s) in MPD`);

            if (specifications.length === 0) {
                this.logger.warn('⚠️  No manufacturing specifications configured in MPD for this product');
                this.logFooter();
                return this.createWarningResult(
                    'master_manufacturing_document',
                    'No manufacturing specifications configured in MPD for this product.',
                    ['Add manufacturing specifications to the Master Product Database for this product'],
                    parsedDocNumber,
                );
            }

            // Check for exact or fuzzy match
            const normalizedParsed = normalizeString(parsedDocNumber);
            let bestMatch: any = null;
            let bestSimilarity = 0;

            for (const spec of specifications) {
                const normalizedSpec = normalizeString(spec.document_number);

                if (normalizedSpec === normalizedParsed) {
                    this.logger.log(`✅ EXACT MATCH FOUND: ${spec.document_number}`);
                    this.logFooter();
                    return this.createSuccessResult();
                }

                const similarity = calculateSimilarity(normalizedParsed, normalizedSpec);
                if (similarity > bestSimilarity) {
                    bestSimilarity = similarity;
                    bestMatch = spec;
                }
            }

            // Check similarity threshold
            if (bestSimilarity >= 0.8) {
                this.logger.log(
                    `⚠️  SIMILAR MATCH FOUND: ${bestMatch.document_number} (${(bestSimilarity * 100).toFixed(1)}% similarity)`,
                );
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'master_manufacturing_document',
                            message: `Master manufacturing document "${parsedDocNumber}" is similar but not exact match to MPD "${bestMatch.document_number}"`,
                            expected: bestMatch.document_number,
                            actual: parsedDocNumber,
                            autoFixable: false,
                        },
                    ],
                    suggestions: [`Verify against MPD: "${bestMatch.document_number}"`],
                };
            }

            this.logger.log(`❌ NO MATCH - Document number not found in MPD`);
            this.logFooter();
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'master_manufacturing_document',
                        message: `Master manufacturing document "${parsedDocNumber}" not found in MPD specifications`,
                        actual: parsedDocNumber,
                        expected: bestMatch ? bestMatch.document_number : 'Not configured',
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    'Verify the document number in the CoM',
                    'Check if correct product is linked',
                    'Add this specification to MPD if it is new',
                ],
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating master manufacturing document: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('master_manufacturing_document', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate master manufacturing document revision
     * This is mostly informational - we track but don't strictly validate revision numbers
     */
    validateMasterManufacturingRevision(
        parsedRevision: string,
        options?: ValidationOptions,
    ): ValidationResult {
        this.logHeader('📝 MASTER MANUFACTURING DOCUMENT REVISION VALIDATION');

        this.logger.log(`📝 Master Manufacturing Document Revision: "${parsedRevision}"`);
        this.logger.log(`ℹ️  Revision tracking is informational for audit purposes`);
        this.logFooter();

        return this.createSuccessResult();
    }

    /**
     * Validate master packaging document number against MPD
     */
    async validateMasterPackagingDoc(
        productId: string,
        parsedDocNumber: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('📦 MASTER PACKAGING DOCUMENT VALIDATION');

        try {
            this.logger.log(`📦 Product ID: ${productId}`);
            this.logger.log(`📦 Parsed Document Number: "${parsedDocNumber}"`);

            // Query packaging specifications from MPD
            const specifications = await entityManager.query(
                `SELECT document_number, revision, specification_type, description
                 FROM specifications
                 WHERE product_id = $1
                   AND specification_type IN ('Packaging', 'Labeling')
                   AND deleted_at IS NULL
                 ORDER BY is_current_version DESC, revision_date DESC`,
                [productId],
            );

            this.logger.log(`✅ Found ${specifications.length} packaging specification(s) in MPD`);

            if (specifications.length === 0) {
                this.logger.warn('⚠️  No packaging specifications configured in MPD');
                this.logFooter();
                return this.createWarningResult(
                    'master_packaging_document',
                    'No packaging specifications configured in MPD.',
                    ['Add packaging specifications to MPD'],
                    parsedDocNumber,
                );
            }

            // Check for match
            const normalizedParsed = normalizeString(parsedDocNumber);
            let bestMatch: any = null;
            let bestSimilarity = 0;

            for (const spec of specifications) {
                const normalizedSpec = normalizeString(spec.document_number);

                if (normalizedSpec === normalizedParsed) {
                    this.logger.log(`✅ EXACT MATCH FOUND`);
                    this.logFooter();
                    return this.createSuccessResult();
                }

                const similarity = calculateSimilarity(normalizedParsed, normalizedSpec);
                if (similarity > bestSimilarity) {
                    bestSimilarity = similarity;
                    bestMatch = spec;
                }
            }

            if (bestSimilarity >= 0.8) {
                this.logger.log(`⚠️  SIMILAR MATCH: ${(bestSimilarity * 100).toFixed(1)}%`);
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'master_packaging_document',
                            message: `Similar match found: "${bestMatch.document_number}"`,
                            expected: bestMatch.document_number,
                            actual: parsedDocNumber,
                            autoFixable: false,
                        },
                    ],
                    suggestions: [`Verify against MPD: "${bestMatch.document_number}"`],
                };
            }

            this.logger.log(`❌ NO MATCH - Document not found in MPD`);
            this.logFooter();
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'master_packaging_document',
                        message: `Document "${parsedDocNumber}" not found in MPD`,
                        actual: parsedDocNumber,
                        autoFixable: false,
                    },
                ],
                suggestions: ['Verify document number', 'Add specification to MPD if new'],
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating master packaging document: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('master_packaging_document', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate master packaging document revision
     * This is mostly informational - we track but don't strictly validate revision numbers
     */
    validateMasterPackagingRevision(
        parsedRevision: string,
        options?: ValidationOptions,
    ): ValidationResult {
        this.logHeader('📝 MASTER PACKAGING DOCUMENT REVISION VALIDATION');

        this.logger.log(`📝 Master Packaging Document Revision: "${parsedRevision}"`);
        this.logger.log(`ℹ️  Revision tracking is informational`);
        this.logFooter();

        return this.createSuccessResult();
    }
}
