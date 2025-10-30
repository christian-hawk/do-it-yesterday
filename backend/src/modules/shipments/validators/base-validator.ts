import { Logger } from '@nestjs/common';
import {
    ValidationResult,
    ValidationIssue,
    ValidationOptions,
} from '../interfaces/validation.interface';
import {
    calculateSimilarity,
    normalizeString,
} from '../utils/fuzzy-matching.util';

/**
 * Base validator class with common functionality
 * All specific validators should extend this class
 */
export abstract class BaseValidator {
    protected readonly logger: Logger;

    constructor(loggerContext: string) {
        this.logger = new Logger(loggerContext);
    }

    /**
     * Log validation header
     */
    protected logHeader(title: string): void {
        this.logger.log('\n' + '='.repeat(80));
        this.logger.log(title);
        this.logger.log('='.repeat(80));
    }

    /**
     * Log validation footer
     */
    protected logFooter(): void {
        this.logger.log('='.repeat(80));
    }

    /**
     * Create error result helper
     */
    protected createErrorResult(field: string, message: string): ValidationResult {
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
     * Create success result helper
     */
    protected createSuccessResult(): ValidationResult {
        return {
            isValid: true,
            confidence: 'high',
            issues: [],
            suggestions: [],
        };
    }

    /**
     * Create result with warning
     */
    protected createWarningResult(
        field: string,
        message: string,
        suggestions: string[] = [],
        actual?: any,
        expected?: any,
    ): ValidationResult {
        return {
            isValid: false,
            confidence: 'low',
            issues: [
                {
                    severity: 'warning',
                    field,
                    message,
                    actual,
                    expected,
                    autoFixable: false,
                },
            ],
            suggestions,
        };
    }

    /**
     * Perform fuzzy matching between two strings and return result
     */
    protected performFuzzyMatch(
        field: string,
        parsedValue: string,
        expectedValue: string,
        context: string,
    ): ValidationResult {
        const normalizedParsed = normalizeString(parsedValue);
        const normalizedExpected = normalizeString(expectedValue);

        this.logger.log('\n🔍 COMPARISON:');
        this.logger.log(`   Parsed Field: "${parsedValue}"`);
        this.logger.log(`   Normalized:   "${normalizedParsed}"`);
        this.logger.log(`   Expected:     "${expectedValue}"`);
        this.logger.log(`   Normalized:   "${normalizedExpected}"`);

        // Exact match
        if (normalizedParsed === normalizedExpected) {
            this.logger.log('\n✅ EXACT MATCH');
            this.logFooter();
            return this.createSuccessResult();
        }

        // Substring match
        if (normalizedParsed.includes(normalizedExpected) || normalizedExpected.includes(normalizedParsed)) {
            this.logger.log('\n✅ SUBSTRING MATCH');
            this.logFooter();
            return {
                isValid: true,
                confidence: 'medium',
                issues: [],
                suggestions: [],
            };
        }

        // Similarity check
        const similarity = calculateSimilarity(normalizedParsed, normalizedExpected);
        this.logger.log(`\n   Similarity: ${(similarity * 100).toFixed(1)}%`);

        if (similarity >= 0.8) {
            this.logger.log('✅ HIGH SIMILARITY MATCH (≥80%)');
            this.logFooter();
            return {
                isValid: true,
                confidence: 'high',
                issues: [
                    {
                        severity: 'info',
                        field,
                        message: `${context} "${parsedValue}" is similar to "${expectedValue}"`,
                        expected: expectedValue,
                        actual: parsedValue,
                        autoFixable: true,
                    },
                ],
                suggestions: [`Consider using: "${expectedValue}"`],
            };
        }

        if (similarity >= 0.6) {
            this.logger.log('⚠️  MEDIUM SIMILARITY (60-80%)');
            this.logFooter();
            return {
                isValid: true,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field,
                        message: `${context} "${parsedValue}" is similar but not exact match to "${expectedValue}"`,
                        expected: expectedValue,
                        actual: parsedValue,
                        autoFixable: false,
                    },
                ],
                suggestions: [`Verify against expected: "${expectedValue}"`],
            };
        }

        // No match
        this.logger.log('❌ NO MATCH');
        this.logFooter();
        return {
            isValid: false,
            confidence: 'high',
            issues: [
                {
                    severity: 'error',
                    field,
                    message: `${context} "${parsedValue}" does not match "${expectedValue}"`,
                    expected: expectedValue,
                    actual: parsedValue,
                    autoFixable: false,
                },
            ],
            suggestions: [
                `Verify the ${field} in the document`,
                `Expected: "${expectedValue}"`,
            ],
        };
    }

    /**
     * Find best match from a list of candidates
     */
    protected findBestMatch(
        parsedValue: string,
        candidates: string[],
    ): { match: string | null; similarity: number } {
        if (candidates.length === 0) {
            return { match: null, similarity: 0 };
        }

        const normalizedParsed = normalizeString(parsedValue);

        // Check for exact match first
        for (const candidate of candidates) {
            if (normalizeString(candidate) === normalizedParsed) {
                return { match: candidate, similarity: 1.0 };
            }
        }

        // Find best fuzzy match
        let bestMatch: string | null = null;
        let bestSimilarity = 0;

        for (const candidate of candidates) {
            const similarity = calculateSimilarity(normalizedParsed, normalizeString(candidate));
            if (similarity > bestSimilarity) {
                bestSimilarity = similarity;
                bestMatch = candidate;
            }
        }

        return { match: bestMatch, similarity: bestSimilarity };
    }

    /**
     * Create result based on fuzzy match against multiple candidates
     */
    protected createFuzzyMatchResult(
        field: string,
        parsedValue: string,
        candidates: string[],
        context: string,
        noMatchMessage: string,
    ): ValidationResult {
        const { match, similarity } = this.findBestMatch(parsedValue, candidates);

        if (!match) {
            return this.createErrorResult(field, noMatchMessage);
        }

        this.logger.log(`\n🎯 Best Match: "${match}" at ${(similarity * 100).toFixed(1)}%`);

        // Exact match
        if (similarity === 1.0) {
            this.logger.log('✅ EXACT MATCH FOUND');
            this.logFooter();
            return this.createSuccessResult();
        }

        // High confidence (≥85%)
        if (similarity >= 0.85) {
            this.logger.log('✅ HIGH CONFIDENCE FUZZY MATCH (≥85%)');
            this.logFooter();
            return {
                isValid: true,
                confidence: 'high',
                issues: [
                    {
                        severity: 'info',
                        field,
                        message: `${context} "${parsedValue}" closely matches "${match}"`,
                        expected: match,
                        actual: parsedValue,
                        autoFixable: true,
                    },
                ],
                suggestions: [`Consider using standard name: "${match}"`],
            };
        }

        // Medium confidence (70-85%)
        if (similarity >= 0.7) {
            this.logger.log('⚠️  MEDIUM CONFIDENCE MATCH (70-85%)');
            this.logFooter();
            return {
                isValid: false,
                confidence: 'medium',
                issues: [
                    {
                        severity: 'warning',
                        field,
                        message: `${context} "${parsedValue}" might be "${match}" but requires verification`,
                        expected: match,
                        actual: parsedValue,
                        autoFixable: false,
                    },
                ],
                suggestions: [
                    `Most similar: "${match}"`,
                    `All candidates: ${candidates.join(', ')}`,
                ],
            };
        }

        // Low confidence
        this.logger.log('❌ NO MATCH - Similarity too low');
        this.logFooter();
        return {
            isValid: false,
            confidence: 'high',
            issues: [
                {
                    severity: 'error',
                    field,
                    message: `${context} "${parsedValue}" does not match any expected values`,
                    actual: parsedValue,
                    autoFixable: false,
                },
            ],
            suggestions: [
                `Expected values: ${candidates.join(', ')}`,
                'Verify the value in the document',
            ],
        };
    }
}
