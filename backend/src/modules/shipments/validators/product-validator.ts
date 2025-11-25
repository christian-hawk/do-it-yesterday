import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BaseValidator } from './base-validator';
import {
    ValidationResult,
    ValidationOptions,
} from '../interfaces/validation.interface';
import { ProductService } from '@qc/modules/products/services/products.service';
import { calculateSimilarity, normalizeString } from '../utils/fuzzy-matching.util';

/**
 * Validator for product-related validations
 * Handles product name, DIN/NPN, strength/dosage, and package size validations
 */
@Injectable()
export class ProductValidator extends BaseValidator {
    constructor(private readonly productsService: ProductService) {
        super('ProductValidator');
    }

    /**
     * Validate product name against Master Product Database
     */
    async validateProductName(
        customerId: string,
        shipmentId: string,
        parsedProductName: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<{ result: ValidationResult; productId?: string }> {
        this.logHeader('🔍 PRODUCT NAME VALIDATION');

        try {
            this.logger.log(`📦 Parsed Product Name: "${parsedProductName}"`);
            this.logger.log(`👤 Customer ID: ${customerId}`);

            // Search for products by name within customer's CIR
            this.logger.log("\n🔎 Searching for products in customer's CIR...");

            const searchTerm = parsedProductName.trim();
            const firstWord = searchTerm.split(' ')[0];

            const candidateProducts = await entityManager.query(
                `SELECT DISTINCT
                    p.id,
                    p.product_name,
                    p.alternate_name,
                    p.client_product_number,
                    p.din,
                    p.npn,
                    CASE
                        WHEN LOWER(p.product_name) = LOWER($2) THEN 1.0
                        WHEN LOWER(p.product_name) LIKE LOWER($2 || '%') THEN 0.95
                        WHEN LOWER(p.product_name) LIKE LOWER('%' || $2 || '%') THEN 0.85
                        ELSE 0.7
                    END as name_similarity,
                    CASE
                        WHEN p.alternate_name IS NOT NULL AND LOWER(p.alternate_name) = LOWER($2) THEN 1.0
                        WHEN p.alternate_name IS NOT NULL AND LOWER(p.alternate_name) LIKE LOWER($2 || '%') THEN 0.95
                        WHEN p.alternate_name IS NOT NULL AND LOWER(p.alternate_name) LIKE LOWER('%' || $2 || '%') THEN 0.85
                        ELSE 0.0
                    END as alt_name_similarity,
                    GREATEST(
                        CASE
                            WHEN LOWER(p.product_name) = LOWER($2) THEN 1.0
                            WHEN LOWER(p.product_name) LIKE LOWER($2 || '%') THEN 0.95
                            WHEN LOWER(p.product_name) LIKE LOWER('%' || $2 || '%') THEN 0.85
                            ELSE 0.7
                        END,
                        CASE
                            WHEN p.alternate_name IS NOT NULL AND LOWER(p.alternate_name) = LOWER($2) THEN 1.0
                            WHEN p.alternate_name IS NOT NULL AND LOWER(p.alternate_name) LIKE LOWER($2 || '%') THEN 0.95
                            WHEN p.alternate_name IS NOT NULL AND LOWER(p.alternate_name) LIKE LOWER('%' || $2 || '%') THEN 0.85
                            ELSE 0.0
                        END
                    ) as max_similarity
                FROM products p
                JOIN client_information_record_products cirp ON p.id = cirp.product_id
                WHERE cirp.client_information_record_id = $1
                  AND p.deleted_at IS NULL
                  AND (
                      p.product_name ILIKE $3
                      OR p.alternate_name ILIKE $3
                      OR p.client_product_number ILIKE $3
                  )
                ORDER BY max_similarity DESC
                LIMIT 5`,
                [customerId, searchTerm, `%${firstWord}%`],
            );

            this.logger.log(`✅ Found ${candidateProducts.length} candidate product(s)`);

            if (candidateProducts.length === 0) {
                this.logger.warn('❌ No products found in CIR matching this name');
                this.logFooter();
                return {
                    result: {
                        isValid: false,
                        confidence: 'low',
                        issues: [
                            {
                                severity: 'error',
                                field: 'product_name',
                                message: `Product "${parsedProductName}" not found in Master Product Database for this customer.`,
                                actual: parsedProductName,
                                autoFixable: false,
                            },
                        ],
                        suggestions: [
                            "Add this product to the Master Product Database and link it to this customer's CIR",
                            'Check if product name is spelled correctly in the document',
                        ],
                    },
                };
            }

            // Find best match
            const bestMatch = candidateProducts[0];
            const maxSimilarity = Math.max(bestMatch.name_similarity, bestMatch.alt_name_similarity || 0);

            this.logger.log('\n📊 Top candidates:');
            candidateProducts.slice(0, 3).forEach((prod: any, idx: number) => {
                const sim = Math.max(prod.name_similarity, prod.alt_name_similarity || 0);
                this.logger.log(`   ${idx + 1}. "${prod.product_name}" - ${(sim * 100).toFixed(1)}% match`);
            });

            this.logger.log(`\n🎯 Best match: "${bestMatch.product_name}" (${(maxSimilarity * 100).toFixed(1)}%)`);

            // High confidence match (95%+)
            if (maxSimilarity >= 0.95) {
                this.logger.log(`\n✅ HIGH CONFIDENCE MATCH (${(maxSimilarity * 100).toFixed(1)}%)`);
                this.logFooter();
                return {
                    result: this.createSuccessResult(),
                    productId: bestMatch.id,
                };
            }

            // Medium confidence match (80-95%)
            if (maxSimilarity >= 0.8) {
                const matchedName =
                    bestMatch.name_similarity > bestMatch.alt_name_similarity
                        ? bestMatch.product_name
                        : bestMatch.alternate_name;

                this.logger.log(`\n⚠️  MEDIUM CONFIDENCE MATCH (${(maxSimilarity * 100).toFixed(1)}%)`);
                this.logFooter();
                return {
                    result: {
                        isValid: true,
                        confidence: 'medium',
                        issues: [
                            {
                                severity: 'warning',
                                field: 'product_name',
                                message: `Parsed product name "${parsedProductName}" is similar but not exact match to "${matchedName}"`,
                                expected: matchedName,
                                actual: parsedProductName,
                                autoFixable: true,
                            },
                        ],
                        suggestions: [`Did you mean "${matchedName}"?`, 'Review for minor spelling differences'],
                    },
                    productId: bestMatch.id,
                };
            }

            // Low similarity - potential mismatch
            this.logger.log(`\n❌ LOW CONFIDENCE MATCH (${(maxSimilarity * 100).toFixed(1)}%)`);
            this.logFooter();
            return {
                result: {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'error',
                            field: 'product_name',
                            message: `Matching product not found in Master Product Database. Closest match is "${bestMatch.product_name}"`,
                            expected: bestMatch.product_name,
                            actual: parsedProductName,
                            autoFixable: false,
                        },
                    ],
                    suggestions: [
                        'Verify the document is for the correct product',
                        'Check if product name is spelled correctly in the document',
                        'Add alternate name to product in Master Product Database if this is a valid variation',
                    ],
                },
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating product name: ${error.message}`, error.stack);
            this.logFooter();
            return {
                result: this.createErrorResult('product_name', `Validation error: ${error.message}`),
            };
        }
    }

    /**
     * Validate DIN/NPN against product database
     */
    async validateDinNpn(
        productId: string,
        parsedDinNpn: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('🔢 DIN/NPN VALIDATION');

        try {
            this.logger.log(`🔗 Product ID: ${productId}`);
            this.logger.log(`🔢 Parsed DIN/NPN: "${parsedDinNpn}"`);

            // Get product from Master Product Database
            this.logger.log('\n📚 Querying MPD for product DIN/NPN...');
            const product = await this.productsService.findOne(productId);

            this.logger.log(`✅ Product found: "${(product as any).productName || 'N/A'}"`);

            const productDin: string | null = (product as any).din || null;
            const productNpn: string | null = (product as any).npn || null;

            this.logger.log(`   MPD DIN: "${productDin || 'NULL'}"`);
            this.logger.log(`   MPD NPN: "${productNpn || 'NULL'}"`);

            if (!productDin && !productNpn) {
                this.logger.warn('⚠️  No DIN/NPN information in MPD');
                this.logFooter();
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'din_npn',
                            message: 'No DIN/NPN information in Master Product Database for comparison.',
                            actual: parsedDinNpn,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Update MPD with DIN/NPN information for this product'],
                };
            }

            // Normalize values for comparison
            const normalizedParsed = normalizeString(parsedDinNpn).replace(/[\s-]/g, '').toUpperCase();
            const normalizedDin = productDin
                ? normalizeString(String(productDin)).replace(/[\s-]/g, '').toUpperCase()
                : '';
            const normalizedNpn = productNpn
                ? normalizeString(String(productNpn)).replace(/[\s-]/g, '').toUpperCase()
                : '';

            this.logger.log('\n🔍 COMPARISON:');
            this.logger.log(`   Parsed Field: "${parsedDinNpn}"`);
            this.logger.log(`   Normalized:   "${normalizedParsed}"`);
            if (productDin) {
                this.logger.log(`   MPD DIN:      "${productDin}"`);
                this.logger.log(`   Normalized:   "${normalizedDin}"`);
            }
            if (productNpn) {
                this.logger.log(`   MPD NPN:      "${productNpn}"`);
                this.logger.log(`   Normalized:   "${normalizedNpn}"`);
            }

            // Check for exact match with DIN or NPN
            if ((productDin && normalizedParsed === normalizedDin) || (productNpn && normalizedParsed === normalizedNpn)) {
                const matchedType = normalizedParsed === normalizedDin ? 'DIN' : 'NPN';
                this.logger.log(`\n✅ EXACT MATCH WITH ${matchedType}`);
                this.logFooter();
                return this.createSuccessResult();
            }

            // Check for partial match
            if (
                (productDin && normalizedDin.includes(normalizedParsed)) ||
                (productNpn && normalizedNpn.includes(normalizedParsed))
            ) {
                const matchedField = productDin && normalizedDin.includes(normalizedParsed) ? 'DIN' : 'NPN';
                const matchedValue: string = matchedField === 'DIN' ? (productDin as string) : (productNpn as string);

                this.logger.log(`\n⚠️  PARTIAL MATCH WITH ${matchedField}`);
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'din_npn',
                            message: `Parsed value "${parsedDinNpn}" appears to be partial ${matchedField}`,
                            expected: matchedValue,
                            actual: parsedDinNpn,
                            autoFixable: true,
                        },
                    ],
                    suggestions: [`Complete ${matchedField} in MPD: "${matchedValue}"`],
                };
            }

            // No match - mismatch
            const expectedValue: string = (productDin || productNpn) as string;
            const expectedType = productDin ? 'DIN' : 'NPN';

            this.logger.log('❌ NO MATCH - DIN/NPN mismatch');
            this.logFooter();
            return {
                isValid: false,
                confidence: 'high',
                issues: [
                    {
                        severity: 'error',
                        field: 'din_npn',
                        message: `${expectedType} "${parsedDinNpn}" does not match MPD ${expectedType} "${expectedValue}"`,
                        expected: expectedValue,
                        actual: parsedDinNpn,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    'Verify the marketing authorization number in the document',
                    'Check if correct product is linked',
                    'Update MPD if DIN/NPN has changed',
                ],
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating DIN/NPN: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('din_npn', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate strength/dosage against Master Product Database
     * Now uses dosage_strength field from MPD instead of size/sizeUnit
     */
    async validateStrengthDosage(
        productId: string,
        parsedStrength: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('💊 STRENGTH/DOSAGE VALIDATION');

        try {
            this.logger.log(`🔗 Product ID: ${productId}`);
            this.logger.log(`💊 Parsed Strength: "${parsedStrength}"`);

            const product = await this.productsService.findOne(productId);
            this.logger.log(`✅ Product found: "${(product as any).productName || 'N/A'}"`);

            // Try to get dosage_strength from product (if column exists)
            // Otherwise fall back to active_ingredients which may contain strength info
            const dosageStrength = (product as any).dosageStrength || (product as any).activeIngredients;

            this.logger.log(`   MPD dosage_strength/active_ingredients: "${dosageStrength || 'NULL'}"`);

            if (!dosageStrength) {
                this.logger.warn('⚠️  No strength/dosage information in MPD');
                this.logFooter();
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'strength_dosage',
                            message: 'No strength/dosage information in Master Product Database for comparison.',
                            actual: parsedStrength,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Update MPD with strength/dosage information for this product'],
                };
            }

            // Use base class fuzzy matching
            return this.performFuzzyMatch('strength_dosage', parsedStrength, dosageStrength, 'Strength/dosage');
        } catch (error: any) {
            this.logger.error(`❌ Error validating strength/dosage: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('strength_dosage', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate package size against Master Product Database
     * Now uses size and sizeUnit fields which represent package quantity
     */
    async validatePackageSize(
        productId: string,
        parsedPackageSize: string,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('📦 PACKAGE SIZE VALIDATION');

        try {
            this.logger.log(`🔗 Product ID: ${productId}`);
            this.logger.log(`📦 Parsed Package Size: "${parsedPackageSize}"`);

            const product = await this.productsService.findOne(productId);
            this.logger.log(`✅ Product found: "${(product as any).productName || 'N/A'}"`);

            // Use size and sizeUnit which now represent package quantity (e.g., "10 vials")
            const productSize = (product as any).size;
            const productSizeUnit = (product as any).sizeUnit;

            this.logger.log(`   MPD size: "${productSize || 'NULL'}"`);
            this.logger.log(`   MPD size_unit: "${productSizeUnit || 'NULL'}"`);

            if (!productSize || !productSizeUnit) {
                this.logger.warn('⚠️  No package size information in MPD');
                this.logFooter();
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'package_size',
                            message: 'No package size information in Master Product Database for comparison.',
                            actual: parsedPackageSize,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Update MPD with package size information for this product'],
                };
            }

            // Build expected package size string from MPD (e.g., "10 VIALS")
            const expectedPackageSize = `${productSize} ${productSizeUnit}`;

            this.logger.log(`\n🔍 COMPARISON:`);
            this.logger.log(`   Parsed:   "${parsedPackageSize}"`);
            this.logger.log(`   Expected: "${expectedPackageSize}"`);

            // Use base class fuzzy matching
            return this.performFuzzyMatch(
                'package_size',
                parsedPackageSize,
                expectedPackageSize,
                'Package size',
            );
        } catch (error: any) {
            this.logger.error(`❌ Error validating package size: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('package_size', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate product consistency across shipment
     */
    async validateProductConsistency(
        shipmentProductId: string,
        parsedProductName: string,
        options?: ValidationOptions,
        documentId?: string,
        shipmentId?: string,
        entityManager?: any,
    ): Promise<ValidationResult> {
        this.logHeader('🔍 SHIPMENT PRODUCT CONSISTENCY VALIDATION');

        try {
            this.logger.log(`🔗 Shipment Product ID: ${shipmentProductId}`);
            this.logger.log(`📦 Parsed Product: "${parsedProductName}"`);

            const linkedProduct = await this.productsService.findOne(shipmentProductId);

            if (!linkedProduct) {
                this.logger.warn(`⚠️  Linked product ${shipmentProductId} not found in MPD`);
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'product_name',
                            message: 'Cannot verify product consistency - linked product not found in database',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ["Verify the shipment's linked product is correct"],
                };
            }

            const linkedProductName = (linkedProduct as any).productName;
            const alternateName = (linkedProduct as any).alternateName;

            this.logger.log(`\n🔎 Comparing product names:`);
            this.logger.log(`   Document: "${parsedProductName}"`);
            this.logger.log(`   Shipment: "${linkedProductName}"`);

            // Calculate similarity
            const similarity = calculateSimilarity(
                normalizeString(parsedProductName),
                normalizeString(linkedProductName),
            );

            let altSimilarity = 0;
            if (alternateName) {
                altSimilarity = calculateSimilarity(normalizeString(parsedProductName), normalizeString(alternateName));
                this.logger.log(`   Alternate Name Similarity: ${(altSimilarity * 100).toFixed(1)}%`);
            }

            const maxSimilarity = Math.max(similarity, altSimilarity);
            this.logger.log(`\n📊 Similarity: ${(maxSimilarity * 100).toFixed(1)}%`);

            // High similarity (80%+)
            if (maxSimilarity >= 0.8) {
                this.logger.log(`\n✅ PRODUCT MATCHES SHIPMENT (${(maxSimilarity * 100).toFixed(1)}% similarity)`);
                this.logFooter();
                return this.createSuccessResult();
            }

            // Medium similarity (50-80%)
            // Note: Product is already linked, so this is just informational
            if (maxSimilarity >= 0.5) {
                this.logger.log(`\n⚠️  PRODUCT NAME DIFFERS FROM SHIPMENT (${(maxSimilarity * 100).toFixed(1)}% similarity)`);
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'info',
                            field: 'product_name',
                            message: `Note: Document product name "${parsedProductName}" differs from shipment's linked product "${linkedProductName}". Product is already linked and verified.`,
                            expected: linkedProductName,
                            actual: parsedProductName,
                            autoFixable: false,
                        },
                    ],
                    suggestions: [
                        'Product is already linked to this shipment',
                        'Name variation in document noted for reference',
                        'Consider adding this as an alternate name in Master Product Database if valid',
                    ],
                };
            }

            // Low similarity (<50%)
            // Note: Product is already linked, so show warning instead of error
            this.logger.log(`\n⚠️  PRODUCT NAME SIGNIFICANTLY DIFFERENT (${(maxSimilarity * 100).toFixed(1)}% similarity)`);

            // Check if lot number matches to determine if document is for correct shipment
            let lotNumberMatches = false;
            if (documentId && shipmentId && entityManager) {
                try {
                    // Get lot number from current document
                    const parsedLotNumber = await entityManager.query(
                        `SELECT value_text
                         FROM document_parsed_fields
                         WHERE document_id = $1
                           AND (field_key LIKE '%lot%' OR field_key LIKE '%batch%')
                           AND value_text IS NOT NULL
                         LIMIT 1`,
                        [documentId],
                    );

                    if (parsedLotNumber && parsedLotNumber[0]?.value_text) {
                        // Get lot numbers from shipment
                        const shipmentLots = await entityManager.query(
                            `SELECT lot_number FROM lots WHERE shipment_id = $1`,
                            [shipmentId],
                        );

                        const parsedLot = parsedLotNumber[0].value_text.toLowerCase().trim();
                        lotNumberMatches = shipmentLots.some(
                            (row: any) => row.lot_number.toLowerCase().trim() === parsedLot
                        );

                        this.logger.log(`📋 Lot number check: ${lotNumberMatches ? 'MATCHES' : 'DIFFERENT'}`);
                    }
                } catch (error: any) {
                    this.logger.warn(`⚠️  Could not verify lot number: ${error.message}`);
                }
            }

            this.logFooter();

            // Build suggestions based on lot number match
            const suggestions = ['Product is already linked and verified for this shipment'];

            if (!lotNumberMatches) {
                suggestions.push('Review if this document is for the correct shipment');
            }

            suggestions.push('Significant name variation noted - verify this is the same product');

            return {
                isValid: true,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'product_name',
                        message: `Product is already linked to "${linkedProductName}". Document shows "${parsedProductName}" which appears different.`,
                        expected: linkedProductName,
                        actual: parsedProductName,
                        autoFixable: false,
                    },
                ],
                suggestions,
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating product consistency: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('product_name', `Validation error: ${error.message}`);
        }
    }
}
