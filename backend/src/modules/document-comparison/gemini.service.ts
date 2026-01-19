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
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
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
                comparison.difference = this.describeDifference(
                    field,
                    baseDoc[field],
                    documents[1][field],
                );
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
        const docSummaries = documents.map((doc, idx) => {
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
        }).join('\n');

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
     * Format field name for display
     */
    private formatFieldName(field: string): string {
        return field
            .replace(/([A-Z])/g, ' $1')
            .replace(/^./, (str) => str.toUpperCase())
            .trim();
    }
}
