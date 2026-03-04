import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';

export interface FieldComparison {
    field: string;
    doc1Value: any;
    doc2Value: any;
    status: 'identical' | 'different' | 'missing_in_doc1' | 'missing_in_doc2';
    difference?: string;
}

export interface ComparisonResult {
    fieldComparisons: FieldComparison[];
    aiSummary: string;
    keyDifferences: string[];
    recommendations: string[];
}

@Injectable()
export class GeminiService {
    private genAI: GoogleGenerativeAI;
    private model: any;

    constructor(private configService: ConfigService) {
        const apiKey = this.configService.get<string>('GEMINI_API_KEY');
        if (!apiKey) {
            throw new Error('GEMINI_API_KEY is not configured');
        }
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    }

    /**
     * Generate a comprehensive comparison analysis between multiple documents
     */
    async compareDocuments(documents: any[]): Promise<ComparisonResult> {
        // Generate field-by-field comparisons
        const fieldComparisons = this.generateFieldComparisons(documents);

        // Generate AI summary using Gemini
        const aiAnalysis = await this.generateAISummary(documents, fieldComparisons);

        return {
            fieldComparisons,
            aiSummary: aiAnalysis.summary,
            keyDifferences: aiAnalysis.keyDifferences,
            recommendations: aiAnalysis.recommendations,
        };
    }

    /**
     * Generate field-by-field comparisons between documents
     */
    private generateFieldComparisons(documents: any[]): FieldComparison[] {
        if (documents.length < 2) {
            return [];
        }

        const comparisons: FieldComparison[] = [];
        const compareableFields = [
            'documentNumber',
            'specificationType',
            'revision',
            'revisionDate',
            'effectiveDate',
            'description',
            'relatedSpecQty',
            'isMaster',
            'isCurrentVersion',
            'regulatoryReviewRequired',
            'sourceOrganizationName',
        ];

        // For now, compare first document with all others
        const baseDoc = documents[0];

        for (const field of compareableFields) {
            const comparison: FieldComparison = {
                field: this.formatFieldName(field),
                doc1Value: baseDoc[field],
                doc2Value: documents[1][field],
                status: 'identical',
            };

            // Check if values are different
            if (this.areValuesDifferent(baseDoc[field], documents[1][field])) {
                comparison.status = 'different';
                comparison.difference = this.describeDifference(field, baseDoc[field], documents[1][field]);
            }

            comparisons.push(comparison);
        }

        return comparisons;
    }

    /**
     * Generate AI-powered summary using Gemini
     */
    private async generateAISummary(
        documents: any[],
        fieldComparisons: FieldComparison[],
    ): Promise<{
        summary: string;
        keyDifferences: string[];
        recommendations: string[];
    }> {
        const prompt = this.buildComparisonPrompt(documents, fieldComparisons);

        try {
            const result = await this.model.generateContent(prompt);
            const response = result.response.text();

            // Parse the structured response
            return this.parseAIResponse(response);
        } catch (error) {
            console.error('Error generating AI summary:', error);
            return {
                summary: 'Unable to generate AI summary at this time.',
                keyDifferences: [],
                recommendations: [],
            };
        }
    }

    /**
     * Build a detailed prompt for Gemini
     */
    private buildComparisonPrompt(documents: any[], fieldComparisons: FieldComparison[]): string {
        const docSummaries = documents
            .map((doc, idx) => {
                return `
Document ${idx + 1}:
- Document Number: ${doc.documentNumber || 'N/A'}
- Type: ${doc.specificationType || 'N/A'}
- Product: ${doc.productName || 'N/A'}
- Revision: ${doc.revision || 'N/A'}
- Revision Date: ${doc.revisionDate ? new Date(doc.revisionDate).toLocaleDateString() : 'N/A'}
- Description: ${doc.description || 'N/A'}
- Source Organization: ${doc.sourceOrganizationName || 'N/A'}
- Is Master: ${doc.isMaster ? 'Yes' : 'No'}
- Is Current Version: ${doc.isCurrentVersion ? 'Yes' : 'No'}
- Regulatory Review Required: ${doc.regulatoryReviewRequired ? 'Yes' : 'No'}
`;
            })
            .join('\n');

        const differences = fieldComparisons
            .filter((c) => c.status === 'different')
            .map((c) => `- ${c.field}: ${c.difference}`)
            .join('\n');

        return `You are a compliance and quality assurance expert analyzing document specifications for pharmaceutical/medical products.

Compare the following documents and provide a comprehensive analysis:

${docSummaries}

Field-by-Field Differences Detected:
${differences || 'No significant differences detected.'}

Please provide your analysis in the following JSON format:
{
  "summary": "A 2-3 sentence overview of the comparison, highlighting the most important findings",
  "keyDifferences": ["List 3-5 most critical differences that could impact compliance, quality, or operations"],
  "recommendations": ["List 2-4 actionable recommendations based on the differences found"]
}

Focus on:
1. Changes that could affect product quality, safety, or regulatory compliance
2. Version control and document currency issues
3. Discrepancies in specifications, quantities, or processes
4. Organizational or approval workflow differences

Respond ONLY with valid JSON, no additional text.`;
    }

    /**
     * Parse AI response and extract structured data
     */
    private parseAIResponse(response: string): {
        summary: string;
        keyDifferences: string[];
        recommendations: string[];
    } {
        try {
            // Remove markdown code blocks if present
            let cleanedResponse = response.trim();
            if (cleanedResponse.startsWith('```json')) {
                cleanedResponse = cleanedResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (cleanedResponse.startsWith('```')) {
                cleanedResponse = cleanedResponse.replace(/```\n?/g, '');
            }

            const parsed = JSON.parse(cleanedResponse);
            return {
                summary: parsed.summary || 'No summary provided.',
                keyDifferences: Array.isArray(parsed.keyDifferences) ? parsed.keyDifferences : [],
                recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
            };
        } catch (error) {
            console.error('Error parsing AI response:', error);
            return {
                summary: response.substring(0, 500),
                keyDifferences: [],
                recommendations: [],
            };
        }
    }

    /**
     * Check if two values are different
     */
    private areValuesDifferent(val1: any, val2: any): boolean {
        // Handle null/undefined
        if (val1 == null && val2 == null) return false;
        if (val1 == null || val2 == null) return true;

        // Handle dates
        if (val1 instanceof Date && val2 instanceof Date) {
            return val1.getTime() !== val2.getTime();
        }

        // Handle strings/numbers/booleans
        return String(val1) !== String(val2);
    }

    /**
     * Describe the difference between two values
     */
    private describeDifference(field: string, val1: any, val2: any): string {
        const formatValue = (val: any) => {
            if (val == null) return 'Not specified';
            if (val instanceof Date) return val.toLocaleDateString();
            if (typeof val === 'boolean') return val ? 'Yes' : 'No';
            return String(val);
        };

        return `Changed from "${formatValue(val1)}" to "${formatValue(val2)}"`;
    }

    /**
     * Sanitize a value before embedding it in an LLM prompt to prevent prompt injection.
     * Escapes double quotes, strips newlines/carriage returns, and truncates to a safe length.
     */
    private sanitizePromptInput(value: string, maxLength = 500): string {
        return value
            .replace(/\r?\n|\r/g, ' ') // collapse newlines → space (no new instruction lines)
            .replace(/"/g, '\\"') // escape double quotes
            .slice(0, maxLength); // cap length to limit injection surface
    }

    /**
     * Batch validate multiple test results against specifications using a single LLM call.
     * Much more efficient than individual calls - processes all tests in one request.
     */
    async batchSemanticCompareTestResults(
        testCases: Array<{
            specification: string;
            coaSpecification?: string;
            result: string;
            units?: string;
            testId?: string; // Optional identifier to match request to response
        }>,
    ): Promise<
        Array<{
            testId?: string;
            matches: boolean;
            confidence: 'high' | 'medium' | 'low';
            reasoning: string;
            specificationMatches?: boolean;
            specificationReasoning?: string;
        }>
    > {
        if (testCases.length === 0) {
            return [];
        }

        const hasCoaSpecs = testCases.some((tc) => tc.coaSpecification);

        const prompt = `You are a pharmaceutical quality control expert. Validate multiple test results against their specifications in a single batch.

Test Cases:
${testCases
    .map(
        (tc, idx) =>
            `${idx + 1}. MPD Specification: "${this.sanitizePromptInput(tc.specification)}"${tc.coaSpecification ? `\n   COA Specification: "${this.sanitizePromptInput(tc.coaSpecification)}"` : ''}
   Result: "${this.sanitizePromptInput(tc.result)}"${tc.units ? `\n   Units: "${this.sanitizePromptInput(tc.units)}"` : ''}`,
    )
    .join('\n\n')}

Rules:
- **"Similar to" specifications** define exclusive allowed outcomes:
  - If specification says "Similar to [X] or [Y]", ONLY X or Y are acceptable
  - Results must match one of the explicitly listed allowed outcomes
  - Example: "Similar to greenish-yellow or brown" → only "greenish-yellow" or "brown" pass, "red" FAILS

- **Numeric ranges**: Different formatting of the same range are equivalent:
  - "6.8 7.8" = "6.8 - 7.8" = "6.8-7.8" = "6.8 to 7.8" (all represent the same range)
  - A single value within a range meets the specification (e.g., "7.2" meets "6.8 - 7.8")
  - "NMT 100" means "not more than 100", "NLT 50" means "not less than 50"

- **Color ranges**: (e.g., "light yellow to brown") require the result to fall within that range:
  - "dark red" does NOT meet "light yellow to brown"
  - "yellow" DOES meet "light yellow to brown"

- **Absence/negative terms** are equivalent:
  - "absent", "none detected", "not detected", "ND", "negative", "nil" all match each other

- **Compliance terms** indicate the requirement is met:
  - "complies", "conforms", "passes", "meets specification" all mean the requirement is met

- **Formatting variations** of the same value are equivalent:
  - "Clear colorless" = "Clear, colorless" = "clear/colorless"
  - Spacing, punctuation, and capitalization differences don't matter if the meaning is the same

- **Be strict** about actual values:
  - Pharmaceutical compliance requires the result to be within the stated specification
  - Out-of-range values should not pass even if close

Respond with a JSON array (no markdown) with one object per test case, in the same order:
[
  {
    "matches": true or false,
    "confidence": "high" or "medium" or "low",
    "reasoning": "one-sentence explanation"${
        hasCoaSpecs
            ? `,
    "specificationMatches": true or false (whether COA specification is semantically equivalent to MPD specification; omit if no COA specification provided),
    "specificationReasoning": "one-sentence explanation of why the specifications match or differ"`
            : ''
    }
  },
  ...
]`;

        const llmResult = await this.model.generateContent(prompt);
        const responseText = llmResult.response.text().trim();

        let cleaned = responseText;
        if (cleaned.startsWith('```')) {
            cleaned = cleaned
                .replace(/```(?:json)?\n?/g, '')
                .replace(/```\n?/g, '')
                .trim();
        }

        const parsed = JSON.parse(cleaned);
        if (!Array.isArray(parsed)) {
            throw new Error('LLM response is not an array');
        }

        // Map responses back with testId if provided
        return testCases.map((tc, idx) => {
            const result = parsed[idx] || { matches: false, confidence: 'low', reasoning: 'No response' };
            return {
                testId: tc.testId,
                matches: Boolean(result.matches),
                confidence: (['high', 'medium', 'low'] as const).includes(result.confidence)
                    ? result.confidence
                    : 'medium',
                reasoning: String(result.reasoning || ''),
                specificationMatches:
                    tc.coaSpecification !== undefined ? Boolean(result.specificationMatches) : undefined,
                specificationReasoning:
                    tc.coaSpecification !== undefined ? String(result.specificationReasoning || '') : undefined,
            };
        });
    }

    /**
     * Semantically compare a test result against a specification using LLM.
     * Used for textual specs (colours, appearances, etc.) that rule-based logic cannot reliably judge.
     */
    async semanticCompareTestResult(
        specification: string,
        result: string,
        units?: string,
        coaSpecification?: string,
    ): Promise<{
        matches: boolean;
        confidence: 'high' | 'medium' | 'low';
        reasoning: string;
        specificationMatches?: boolean;
        specificationReasoning?: string;
    }> {
        const prompt = `You are a pharmaceutical quality control expert. Determine whether the test result meets the specification.

MPD Specification: "${this.sanitizePromptInput(specification)}"${coaSpecification ? `\nCOA Specification: "${this.sanitizePromptInput(coaSpecification)}"` : ''}
Result: "${this.sanitizePromptInput(result)}"${units ? `\nUnits: "${this.sanitizePromptInput(units)}"` : ''}

Rules:
- **"Similar to" specifications** define exclusive allowed outcomes:
  - If specification says "Similar to [X] or [Y]", ONLY X or Y are acceptable
  - Results must match one of the explicitly listed allowed outcomes
  - Example: "Similar to greenish-yellow or brown" → only "greenish-yellow" or "brown" pass, "red" FAILS

- Colour ranges (e.g. "light yellow to brown") require the result to fall within that range — "dark red" does NOT meet "light yellow to brown".
- Absence/negative terms are equivalent: "absent", "none detected", "not detected", "ND", "negative" all match each other.
- "Complies", "conforms", "passes" mean the requirement is met.
- Be strict: pharmaceutical compliance requires the result to be within the stated specification.

Respond ONLY with valid JSON (no markdown):
{
  "matches": true or false,
  "confidence": "high" or "medium" or "low",
  "reasoning": "one-sentence explanation"${
      coaSpecification
          ? `,
  "specificationMatches": true or false (whether COA specification is semantically equivalent to MPD specification),
  "specificationReasoning": "one-sentence explanation"`
          : ''
  }
}`;

        const llmResult = await this.model.generateContent(prompt);
        const responseText = llmResult.response.text().trim();

        let cleaned = responseText;
        if (cleaned.startsWith('```')) {
            cleaned = cleaned
                .replace(/```(?:json)?\n?/g, '')
                .replace(/```\n?/g, '')
                .trim();
        }

        const parsed = JSON.parse(cleaned);
        return {
            matches: Boolean(parsed.matches),
            confidence: (['high', 'medium', 'low'] as const).includes(parsed.confidence) ? parsed.confidence : 'medium',
            reasoning: String(parsed.reasoning || ''),
            specificationMatches: coaSpecification !== undefined ? Boolean(parsed.specificationMatches) : undefined,
            specificationReasoning:
                coaSpecification !== undefined ? String(parsed.specificationReasoning || '') : undefined,
        };
    }

    /**
     * Format field name for display
     */
    private formatFieldName(field: string): string {
        return field
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, (str) => str.toUpperCase())
            .trim();
    }
}
