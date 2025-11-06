import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BaseValidator } from './base-validator';
import {
    ValidationResult,
    ValidationOptions,
} from '../interfaces/validation.interface';
import { calculateSimilarity, normalizeString } from '../utils/fuzzy-matching.util';

/**
 * Validator for manufacturer-related validations
 * Handles manufacturer name and address validation against approved manufacturers
 */
@Injectable()
export class ManufacturerValidator extends BaseValidator {
    constructor() {
        super('ManufacturerValidator');
    }

    /**
     * Validate manufacturer/fabricator name against approved manufacturers for a product
     */
    async validateManufacturerName(
        productId: string,
        parsedManufacturer: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('🏭 MANUFACTURER NAME VALIDATION');

        try {
            this.logger.log(`📦 Product ID: ${productId}`);
            this.logger.log(`🏭 Parsed Manufacturer: "${parsedManufacturer}"`);

            // Query approved manufacturers/fabricators for this product
            this.logger.log('\n📋 Querying approved manufacturers from product_organization_roles...');
            const approvedManufacturers = await entityManager.query(
                `SELECT DISTINCT o.organization_name, o.id, por.role_type
                 FROM product_organization_roles por
                 JOIN organizations o ON por.organization_id = o.id
                 WHERE por.product_id = $1
                   AND (por.role_type IN ('FABRICATOR', 'MANUFACTURER', 'SUPPLIER'))
                   AND por.deleted_at IS NULL
                   AND o.deleted_at IS NULL`,
                [productId],
            );

            this.logger.log(`✅ Found ${approvedManufacturers.length} approved manufacturer(s)`);

            if (approvedManufacturers.length === 0) {
                this.logger.warn('⚠️  No approved manufacturers configured for this product');
                this.logFooter();
                return this.createWarningResult(
                    'manufacturer_name',
                    'No approved manufacturers configured for this product in MPD.',
                    ['Configure approved manufacturers for this product in Master Product Database'],
                    parsedManufacturer,
                );
            }

            const manufacturerNames: string[] = approvedManufacturers.map((m: any) => m.organization_name);

            this.logger.log('\n   Approved Manufacturers:');
            manufacturerNames.forEach((name, idx) => {
                this.logger.log(`   ${idx + 1}. "${name}" (normalized: "${normalizeString(name)}")`);
            });

            // Use base class method for fuzzy matching
            return this.createFuzzyMatchResult(
                'manufacturer_name',
                parsedManufacturer,
                manufacturerNames,
                'Manufacturer',
                'Manufacturer is not in the approved manufacturers list for this product',
            );
        } catch (error: any) {
            this.logger.error(`❌ Error validating manufacturer name: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('manufacturer_name', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate manufacturer address against approved manufacturers
     */
    async validateManufacturerAddress(
        productId: string,
        parsedAddress: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('📍 MANUFACTURER ADDRESS VALIDATION');

        try {
            this.logger.log(`📦 Product ID: ${productId}`);
            this.logger.log(`📍 Parsed Address: "${parsedAddress}"`);

            // Query approved manufacturers with addresses
            this.logger.log('\n📋 Querying manufacturer addresses...');
            const manufacturers = await entityManager.query(
                `SELECT DISTINCT o.organization_name, o.address
                 FROM product_organization_roles por
                 JOIN organizations o ON por.organization_id = o.id
                 WHERE por.product_id = $1
                   AND (por.role_type = 'FABRICATOR' OR por.role_type = 'MANUFACTURER')
                   AND o.address IS NOT NULL
                   AND por.deleted_at IS NULL
                   AND o.deleted_at IS NULL`,
                [productId],
            );

            this.logger.log(`✅ Found ${manufacturers.length} manufacturer(s) with addresses`);

            if (manufacturers.length === 0) {
                this.logger.warn('⚠️  No manufacturer addresses configured');
                this.logFooter();
                return {
                    isValid: false,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'manufacturer_address',
                            message: 'No manufacturer addresses configured for comparison.',
                            actual: parsedAddress,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Configure manufacturer addresses in organization records'],
                };
            }

            const normalizedParsed = normalizeString(parsedAddress)
                .toLowerCase()
                .replace(/[,.\s]/g, '');

            this.logger.log('\n🔍 COMPARISON:');
            this.logger.log(`   Parsed Address: "${parsedAddress}"`);
            this.logger.log(`   Normalized:     "${normalizedParsed}"`);

            // Check if any manufacturer address contains the parsed address or vice versa
            for (const mfg of manufacturers) {
                const mfgAddress = mfg.address;
                const normalizedMfg = normalizeString(mfgAddress)
                    .toLowerCase()
                    .replace(/[,.\s]/g, '');

                this.logger.log(`\n   Checking: "${mfg.organization_name}"`);
                this.logger.log(`   Address:  "${mfgAddress}"`);
                this.logger.log(`   Normalized: "${normalizedMfg}"`);

                // Check for substring match (addresses often have different formats)
                if (normalizedParsed.includes(normalizedMfg) || normalizedMfg.includes(normalizedParsed)) {
                    this.logger.log(`\n✅ ADDRESS MATCH (substring) with ${mfg.organization_name}`);
                    this.logFooter();
                    return {
                        isValid: true,
                        confidence: 'medium',
                        issues: [],
                        suggestions: [],
                    };
                }

                // Check similarity
                const similarity = calculateSimilarity(normalizedParsed, normalizedMfg);
                this.logger.log(`   Similarity: ${(similarity * 100).toFixed(1)}%`);

                if (similarity >= 0.8) {
                    this.logger.log(`\n✅ ADDRESS MATCH (similar) with ${mfg.organization_name}`);
                    this.logFooter();
                    return {
                        isValid: true,
                        confidence: 'medium',
                        issues: [
                            {
                                severity: 'info',
                                field: 'manufacturer_address',
                                message: `Address is similar to ${mfg.organization_name} address`,
                                expected: mfgAddress,
                                actual: parsedAddress,
                                autoFixable: false,
                            },
                        ],
                        suggestions: [`Standard address: "${mfgAddress}"`],
                    };
                }
            }

            this.logger.log('\n⚠️  NO ADDRESS MATCH - Could not verify address');
            this.logFooter();
            return {
                isValid: false,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'manufacturer_address',
                        message: 'Could not match address to any approved manufacturer addresses',
                        actual: parsedAddress,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    'Verify the address in the document',
                    'Address formatting may differ from organization records',
                    `Known addresses: ${manufacturers.map((m: any) => m.address).join('; ')}`,
                ],
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating manufacturer address: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('manufacturer_address', `Validation error: ${error.message}`);
        }
    }
}
