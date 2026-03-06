import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BaseValidator } from './base-validator';
import {
    ValidationResult,
    ValidationOptions,
} from '../interfaces/validation.interface';
import { calculateSimilarity, normalizeString } from '../utils/fuzzy-matching.util';

/**
 * Validator for cross-document validations
 * Handles carrier approval, lot number consistency, and inspection conditions
 */
@Injectable()
export class DocumentValidator extends BaseValidator {
    constructor() {
        super('DocumentValidator');
    }

    /**
     * Validate carrier/transport details against Approved Carriers Form in CIR
     */
    async validateCarrierApproval(
        clientId: string,
        parsedCarrier: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('🚛 CARRIER APPROVAL VALIDATION');

        try {
            this.logger.log(`👤 Customer ID: ${clientId}`);
            this.logger.log(`🚛 Parsed Carrier: "${parsedCarrier}"`);

            // Query approved carriers from shipping_process_configs for this client
            this.logger.log('\n📋 Querying CIR for approved carriers...');
            const approvedCarriers = await entityManager.query(
                `SELECT DISTINCT transportation_provider_name
                 FROM shipping_process_configs spc
                 JOIN warehouse_details wd ON spc.warehouse_detail_id = wd.id
                 WHERE wd.client_information_record_id = $1
                   AND spc.transportation_provider_name IS NOT NULL
                   AND spc.deleted_at IS NULL
                   AND wd.deleted_at IS NULL`,
                [clientId],
            );

            this.logger.log(`✅ Found ${approvedCarriers.length} approved carrier(s) in CIR`);

            if (approvedCarriers.length === 0) {
                this.logger.warn('⚠️  No approved carriers configured in CIR');
                this.logFooter();
                return this.createWarningResult(
                    'carrier',
                    'No approved carriers configured in CIR for this client.',
                    ['Configure approved carriers in the Client Information Record'],
                    parsedCarrier,
                );
            }

            // Extract carrier names
            const approvedCarrierNames: string[] = approvedCarriers.map((c: any) => c.transportation_provider_name);

            this.logger.log('\n   CIR Approved Carriers:');
            approvedCarrierNames.forEach((name, idx) => {
                this.logger.log(`   ${idx + 1}. "${name}" (normalized: "${normalizeString(name)}")`);
            });

            // Use base class method for fuzzy matching
            return this.createFuzzyMatchResult(
                'carrier',
                parsedCarrier,
                approvedCarrierNames,
                'Carrier',
                'Carrier is not in the approved carriers list for this client',
            );
        } catch (error: any) {
            this.logger.error(`❌ Error validating carrier approval: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('carrier', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate batch/lot numbers across documents in the same shipment
     */
    async validateLotNumberConsistency(
        shipmentId: string,
        documentId: string,
        parsedLotNumber: string,
        entityManager: EntityManager,
        options?: ValidationOptions,
    ): Promise<ValidationResult> {
        this.logHeader('🏷️  CROSS-DOCUMENT LOT NUMBER VALIDATION');

        try {
            this.logger.log(`📄 Document ID: ${documentId}`);
            this.logger.log(`📦 Shipment ID: ${shipmentId}`);
            this.logger.log(`🏷️  Parsed Lot Number: "${parsedLotNumber}"`);

            // Get all lot numbers associated with this shipment from the lots table
            this.logger.log('\n📋 Querying shipment lots table...');
            const shipmentLots = await entityManager.query(
                `SELECT DISTINCT lot_number FROM lots WHERE shipment_id = $1`,
                [shipmentId],
            );

            this.logger.log(`✅ Found ${shipmentLots.length} lot(s) in lots table`);
            shipmentLots.forEach((row: any, idx: number) => {
                this.logger.log(`   ${idx + 1}. "${row.lot_number}"`);
            });

            // Also check for lot numbers in other documents of the same shipment
            this.logger.log('\n📄 Querying lot numbers from other documents...');
            const otherDocumentLots = await entityManager.query(
                `SELECT DISTINCT dpf.value_text as lot_number, sd.type, sd.id as doc_id
                 FROM document_parsed_fields dpf
                 JOIN shipment_documents sd ON dpf.document_id = sd.id
                 WHERE sd.shipment_id = $1
                   AND dpf.document_id != $2
                   AND (dpf.field_key LIKE '%lot%' OR dpf.field_key LIKE '%batch%')
                   AND dpf.value_text IS NOT NULL`,
                [shipmentId, documentId],
            );

            this.logger.log(`✅ Found ${otherDocumentLots.length} lot number field(s) in other documents`);

            // Separate shipment lots (from lots table) and document lots
            const shipmentLotNumbers = new Set<string>();
            const allKnownLots = new Set<string>();

            shipmentLots.forEach((row: any) => {
                if (row.lot_number) {
                    const normalized = normalizeString(row.lot_number);
                    shipmentLotNumbers.add(normalized);
                    allKnownLots.add(normalized);
                }
            });

            otherDocumentLots.forEach((row: any) => {
                if (row.lot_number) {
                    allKnownLots.add(normalizeString(row.lot_number));
                }
            });

            this.logger.log(`\n🔍 COMPARISON:`);
            this.logger.log(`   Parsed Field: "${parsedLotNumber}"`);
            this.logger.log(`   Normalized:   "${normalizeString(parsedLotNumber)}"`);
            this.logger.log(`   Shipment Lots (${shipmentLotNumbers.size}): ${Array.from(shipmentLotNumbers).join(', ') || 'NONE'}`);
            this.logger.log(`   All Known Lots (${allKnownLots.size}): ${Array.from(allKnownLots).join(', ') || 'NONE'}`);

            // Check if parsed lot number matches any known lot numbers
            const normalizedParsed = normalizeString(parsedLotNumber);

            // If no shipment lot numbers exist yet, this is the first document
            if (shipmentLotNumbers.size === 0 && allKnownLots.size === 0) {
                this.logger.log('\n✅ FIRST LOT NUMBER - No existing lots to compare');
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [],
                    suggestions: ['This is the first lot number recorded for this shipment'],
                };
            }

            // Check if it matches shipment lot numbers (from lots table)
            if (shipmentLotNumbers.has(normalizedParsed)) {
                this.logger.log('\n✅ EXACT MATCH - Lot number matches shipment lot number');
                this.logFooter();
                return this.createSuccessResult();
            }

            // Check if it matches any document lot numbers
            if (allKnownLots.has(normalizedParsed)) {
                this.logger.log('\n✅ EXACT MATCH - Lot number matches existing records');
                this.logFooter();
                return this.createSuccessResult();
            }

            // Check for partial matches or fuzzy similarity
            this.logger.log('\n🔎 No exact match, checking partial/fuzzy matches...');
            const partialMatches = Array.from(allKnownLots).filter(
                (knownLot) =>
                    normalizedParsed.includes(knownLot) ||
                    knownLot.includes(normalizedParsed) ||
                    calculateSimilarity(normalizedParsed, knownLot) >= 0.8,
            );

            if (partialMatches.length > 0) {
                this.logger.log('✅ PARTIAL MATCH - Similar to existing lot number');
                this.logFooter();
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'info',
                            field: 'lot_number',
                            message: `Lot number "${parsedLotNumber}" is similar to existing: ${partialMatches.join(', ')}`,
                            actual: parsedLotNumber,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Verify if this is the same lot with different formatting'],
                };
            }

            // Different lot number - raise warning
            const existingLotsArray = Array.from(allKnownLots);
            const shipmentLotsArray = Array.from(shipmentLotNumbers);

            // Determine if it's a shipment lot mismatch or just different from other documents
            const isShipmentLotMismatch = shipmentLotNumbers.size > 0 && !shipmentLotNumbers.has(normalizedParsed);

            this.logger.log('⚠️  MISMATCH - Different lot number (possible multiple lots in shipment)');
            this.logFooter();

            if (isShipmentLotMismatch) {
                return {
                    isValid: false,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'lot_number',
                            message: `Lot number "${parsedLotNumber}" is different from shipment lot number`,
                            expected: shipmentLotsArray.join(', '),
                            actual: parsedLotNumber,
                            autoFixable: false,
                        },
                    ],
                    suggestions: [
                        `Shipment lot number: ${shipmentLotsArray.join(', ')}`,
                        'Verify if this shipment contains multiple lots',
                        'Check for data entry errors',
                        'Confirm lot number from original document',
                    ],
                };
            }

            return {
                isValid: false,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field: 'lot_number',
                        message: `Lot number "${parsedLotNumber}" differs from existing lot numbers in this shipment`,
                        expected: existingLotsArray.join(', '),
                        actual: parsedLotNumber,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    `Existing lot numbers: ${existingLotsArray.join(', ')}`,
                    'Verify if this shipment contains multiple lots',
                    'Check for data entry errors',
                    'Confirm lot number from original document',
                ],
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating lot number: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('lot_number', `Validation error: ${error.message}`);
        }
    }

    /**
     * AI-based validation of inspection and condition checks
     */
    validateInspectionConditions(
        inspectionNotes: string,
        options?: ValidationOptions,
    ): ValidationResult {
        try {
            if (!inspectionNotes || inspectionNotes.trim().length === 0) {
                return {
                    isValid: true,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'inspection_notes',
                            message: 'No inspection notes provided',
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Consider adding inspection notes for better tracking'],
                };
            }

            // Keywords that indicate potential issues
            const concernKeywords = [
                'damage',
                'damaged',
                'broken',
                'leak',
                'leaking',
                'temperature',
                'excursion',
                'tamper',
                'seal broken',
                'unsealed',
                'contamination',
                'contaminated',
                'moisture',
                'wet',
                'torn',
                'crushed',
                'dent',
                'dented',
                'miss',
                'missing',
                'incorrect',
                'wrong',
                'expired',
                'discolored',
                'discoloured',
                'odor',
                'odour',
                'smell',
            ];

            // Positive keywords indicating everything is okay
            const positiveKeywords = [
                'good condition',
                'acceptable',
                'passed',
                'satisfactory',
                'intact',
                'no damage',
                'no issues',
                'approved',
            ];

            const normalizedNotes = inspectionNotes.toLowerCase();

            // Check for concern keywords
            const foundConcerns = concernKeywords.filter((keyword) => normalizedNotes.includes(keyword));

            // Check for positive indicators
            const hasPositiveIndicators = positiveKeywords.some((keyword) => normalizedNotes.includes(keyword));

            // If concerns found and no positive indicators
            if (foundConcerns.length > 0 && !hasPositiveIndicators) {
                return {
                    isValid: false,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'warning',
                            field: 'inspection_notes',
                            message: `Inspection notes contain potential concern keywords: ${foundConcerns.join(', ')}`,
                            actual: inspectionNotes,
                            autoFixable: false,
                        },
                    ],
                    suggestions: [
                        'Review inspection notes with consultant',
                        'Verify if issues require disposition process',
                        'Document any corrective actions taken',
                    ],
                };
            }

            // If concerns found but also positive indicators (mixed)
            if (foundConcerns.length > 0 && hasPositiveIndicators) {
                return {
                    isValid: true,
                    confidence: 'medium',
                    issues: [
                        {
                            severity: 'info',
                            field: 'inspection_notes',
                            message: `Inspection notes mention: ${foundConcerns.join(', ')} but also indicate resolution`,
                            actual: inspectionNotes,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Review to ensure concerns were properly addressed'],
                };
            }

            // Check for very short notes
            if (inspectionNotes.trim().length < 10) {
                return {
                    isValid: true,
                    confidence: 'low',
                    issues: [
                        {
                            severity: 'info',
                            field: 'inspection_notes',
                            message: 'Inspection notes are very brief',
                            actual: inspectionNotes,
                            autoFixable: false,
                        },
                    ],
                    suggestions: ['Consider adding more detailed inspection notes'],
                };
            }

            // All good - no concerns found
            return {
                isValid: true,
                confidence: hasPositiveIndicators ? 'high' : 'medium',
                issues: [],
                suggestions: hasPositiveIndicators ? [] : ['Consider adding explicit approval statement'],
            };
        } catch (error: any) {
            this.logger.error(`Error validating inspection conditions: ${error.message}`, error.stack);
            return this.createErrorResult('inspection_notes', `Validation error: ${error.message}`);
        }
    }

    /**
     * Validate certification standards mentioned in CoC
     */
    validateCertificationStandards(
        certificationStandards: string | string[],
        documentId: string,
        options?: ValidationOptions,
    ): ValidationResult {
        this.logHeader('📜 COC CERTIFICATION STANDARDS VALIDATION');

        try {
            // Convert to array if single string
            const standards = Array.isArray(certificationStandards) ? certificationStandards : [certificationStandards];

            this.logger.log(`📄 Document ID: ${documentId}`);
            this.logger.log(`📋 Certification Standards Found: ${standards.length}`);
            standards.forEach((std, idx) => {
                this.logger.log(`   ${idx + 1}. "${std}"`);
            });

            // Common/expected standards
            const recognizedStandards = [
                'GMP',
                'cGMP',
                'ISO 9001',
                'ISO 13485',
                'FDA',
                'Health Canada',
                'CE Mark',
                'GDP',
                'ISO 14001',
            ];

            const foundRecognized: string[] = [];
            const unrecognized: string[] = [];

            standards.forEach((std) => {
                const normalized = normalizeString(std).toUpperCase();
                const isRecognized = recognizedStandards.some((recognized) =>
                    normalized.includes(normalizeString(recognized).toUpperCase()),
                );

                if (isRecognized) {
                    foundRecognized.push(std);
                } else {
                    unrecognized.push(std);
                }
            });

            this.logger.log('\n🔍 ANALYSIS:');
            this.logger.log(`   Recognized Standards: ${foundRecognized.length}`);
            foundRecognized.forEach((std) => this.logger.log(`      ✓ ${std}`));

            if (unrecognized.length > 0) {
                this.logger.log(`   Other Standards: ${unrecognized.length}`);
                unrecognized.forEach((std) => this.logger.log(`      • ${std}`));
            }

            this.logger.log('\n✅ CERTIFICATION STANDARDS LOGGED');
            this.logFooter();

            return {
                isValid: true,
                confidence: 'high',
                issues: [],
                suggestions:
                    unrecognized.length > 0 ? [`Non-standard certifications mentioned: ${unrecognized.join(', ')}`] : [],
            };
        } catch (error: any) {
            this.logger.error(`❌ Error validating certification standards: ${error.message}`, error.stack);
            this.logFooter();
            return this.createErrorResult('certification_standards', `Validation error: ${error.message}`);
        }
    }
}
