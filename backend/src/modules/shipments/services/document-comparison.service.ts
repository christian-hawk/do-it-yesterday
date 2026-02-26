import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { ShipmentDocumentEntity } from '../entities/shipment-document.entity';
import { DocumentParsedFieldEntity } from '../entities/document-parsed-field.entity';

export interface DispositionFieldComparison {
    field: string;
    doc1Value: any;
    doc2Value: any;
    status: 'identical' | 'different' | 'missing_in_doc1' | 'missing_in_doc2';
    difference?: string;
    doc1Confidence?: number;
    doc2Confidence?: number;
}

export interface DispositionComparisonResult {
    fieldComparisons: DispositionFieldComparison[];
    aiSummary: string;
    keyDifferences: string[];
    recommendations: string[];
    document1?: {
        id: string;
        filename: string;
        type: string;
        storageUri: string | null;
        confidence: number | null;
    };
    document2?: {
        id: string;
        filename: string;
        type: string;
        storageUri: string | null;
        confidence: number | null;
    };
}

@Injectable()
export class DocumentComparisonService {
    private readonly logger = new Logger(DocumentComparisonService.name);
    private genAI: GoogleGenerativeAI;
    private model: any;

    constructor(
        @InjectRepository(ShipmentDocumentEntity)
        private readonly shipmentDocumentsRepository: Repository<ShipmentDocumentEntity>,
        @InjectRepository(DocumentParsedFieldEntity)
        private readonly parsedFieldsRepository: Repository<DocumentParsedFieldEntity>,
        private readonly configService: ConfigService,
    ) {
        const apiKey = this.configService.get<string>('GEMINI_API_KEY');
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
        } else {
            this.logger.warn('GEMINI_API_KEY not configured - AI summaries will use fallback');
        }
    }

    /**
     * Compare multiple disposition documents from a shipment
     */
    async compareDocuments(
        shipmentId: string,
        documentIds: string[],
    ): Promise<DispositionComparisonResult> {
        if (documentIds.length !== 2) {
            throw new BadRequestException('Exactly 2 documents must be provided for comparison');
        }

        // Fetch documents with their parsed fields
        const documents = await this.shipmentDocumentsRepository.find({
            where: {
                id: In(documentIds),
                shipmentId,
            },
            relations: ['fields'],
        });

        if (documents.length !== 2) {
            throw new NotFoundException('One or more documents not found in the specified shipment');
        }

        const [doc1, doc2] = documents;

        // For disposition documents, skip field-by-field comparison
        // Focus on document-level metadata comparison instead
        const fieldComparisons: DispositionFieldComparison[] = [];

        // Generate AI summary based on document metadata
        const aiSummary = await this.generateAISummary(doc1, doc2, fieldComparisons);

        return {
            fieldComparisons,
            aiSummary: aiSummary.summary,
            keyDifferences: aiSummary.keyDifferences,
            recommendations: aiSummary.recommendations,
            document1: {
                id: doc1.id,
                filename: doc1.filename,
                type: doc1.type,
                storageUri: doc1.storageUri,
                confidence: doc1.confidence,
            },
            document2: {
                id: doc2.id,
                filename: doc2.filename,
                type: doc2.type,
                storageUri: doc2.storageUri,
                confidence: doc2.confidence,
            },
        };
    }

    /**
     * Compare parsed fields between two documents
     */
    private compareFields(
        fields1: DocumentParsedFieldEntity[],
        fields2: DocumentParsedFieldEntity[],
    ): DispositionFieldComparison[] {
        const comparisons: DispositionFieldComparison[] = [];
        const fieldKeys = new Set([
            ...fields1.map((f) => f.fieldKey),
            ...fields2.map((f) => f.fieldKey),
        ]);

        for (const fieldKey of fieldKeys) {
            const field1 = fields1.find((f) => f.fieldKey === fieldKey);
            const field2 = fields2.find((f) => f.fieldKey === fieldKey);

            if (!field1) {
                comparisons.push({
                    field: this.formatFieldName(fieldKey),
                    doc1Value: null,
                    doc2Value: this.getFieldValue(field2!),
                    status: 'missing_in_doc1',
                    doc2Confidence: field2?.confidence ?? undefined,
                });
            } else if (!field2) {
                comparisons.push({
                    field: this.formatFieldName(fieldKey),
                    doc1Value: this.getFieldValue(field1),
                    doc2Value: null,
                    status: 'missing_in_doc2',
                    doc1Confidence: field1.confidence ?? undefined,
                });
            } else {
                const val1 = this.getFieldValue(field1);
                const val2 = this.getFieldValue(field2);
                const identical = this.areValuesEqual(val1, val2);

                comparisons.push({
                    field: this.formatFieldName(fieldKey),
                    doc1Value: val1,
                    doc2Value: val2,
                    status: identical ? 'identical' : 'different',
                    difference: identical ? undefined : this.describeDifference(val1, val2),
                    doc1Confidence: field1.confidence ?? undefined,
                    doc2Confidence: field2.confidence ?? undefined,
                });
            }
        }

        return comparisons.sort((a, b) => a.field.localeCompare(b.field));
    }

    /**
     * Get the value from a parsed field (handles multiple value types)
     */
    private getFieldValue(field: DocumentParsedFieldEntity): any {
        if (field.valueText !== null) return field.valueText;
        if (field.valueNumber !== null) return field.valueNumber;
        if (field.valueBoolean !== null) return field.valueBoolean;
        if (field.valueDate !== null) return field.valueDate;
        return null;
    }

    /**
     * Compare two values for equality
     */
    private areValuesEqual(val1: any, val2: any): boolean {
        if (val1 === val2) return true;
        if (val1 == null && val2 == null) return true;
        if (val1 == null || val2 == null) return false;

        // Handle date comparisons
        if (val1 instanceof Date && val2 instanceof Date) {
            return val1.getTime() === val2.getTime();
        }

        // Handle string comparisons (case-insensitive, trimmed)
        if (typeof val1 === 'string' && typeof val2 === 'string') {
            return val1.trim().toLowerCase() === val2.trim().toLowerCase();
        }

        // Handle number comparisons with tolerance
        if (typeof val1 === 'number' && typeof val2 === 'number') {
            return Math.abs(val1 - val2) < 0.0001;
        }

        return false;
    }

    /**
     * Describe the difference between two values
     */
    private describeDifference(val1: any, val2: any): string {
        if (val1 == null) return 'Value missing in Document 1';
        if (val2 == null) return 'Value missing in Document 2';

        if (typeof val1 === 'number' && typeof val2 === 'number') {
            const diff = val2 - val1;
            return `Difference of ${diff > 0 ? '+' : ''}${diff.toFixed(2)}`;
        }

        return `Doc1: "${val1}", Doc2: "${val2}"`;
    }

    /**
     * Format field key to human-readable name
     */
    private formatFieldName(fieldKey: string): string {
        return fieldKey
            .replace(/_/g, ' ')
            .replace(/([A-Z])/g, ' $1')
            .trim()
            .split(' ')
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    /**
     * Generate AI-powered summary using Bedrock
     */
    private async generateAISummary(
        doc1: ShipmentDocumentEntity,
        doc2: ShipmentDocumentEntity,
        comparisons: DispositionFieldComparison[],
    ): Promise<{
        summary: string;
        keyDifferences: string[];
        recommendations: string[];
    }> {
        try {
            const hasFields = comparisons.length > 0;
            const differences = comparisons.filter(
                (c) => c.status === 'different' || c.status === 'missing_in_doc1' || c.status === 'missing_in_doc2',
            );

            let prompt = '';
            if (hasFields) {
                // Field-by-field comparison available
                prompt = `You are analyzing two disposition documents from a quality control shipment.

Document 1: ${doc1.filename} (Type: ${doc1.type})
Document 2: ${doc2.filename} (Type: ${doc2.type})

Field-by-field comparison results:
${JSON.stringify(differences, null, 2)}

Please provide:
1. A brief summary (2-3 sentences) of the comparison
2. A list of 3-5 key differences that matter most for quality control
3. Recommendations for resolving discrepancies or next steps

Format your response as JSON:
{
  "summary": "...",
  "keyDifferences": ["...", "..."],
  "recommendations": ["...", "..."]
}`;
            } else {
                // No structured fields, analyze document metadata
                prompt = `You are analyzing two disposition documents from a quality control shipment.

Document 1:
- Filename: ${doc1.filename}
- Type: ${doc1.type}
- Confidence: ${doc1.confidence ? (doc1.confidence * 100).toFixed(1) + '%' : 'N/A'}
- Parsed At: ${doc1.parsedAt || 'N/A'}

Document 2:
- Filename: ${doc2.filename}
- Type: ${doc2.type}
- Confidence: ${doc2.confidence ? (doc2.confidence * 100).toFixed(1) + '%' : 'N/A'}
- Parsed At: ${doc2.parsedAt || 'N/A'}

Note: These documents do not have structured field data extracted. They may be images, scanned PDFs, or unstructured documents.

Please provide:
1. A brief summary (2-3 sentences) comparing these documents based on their metadata and types
2. Key observations about the document types and what should be reviewed manually
3. Recommendations for manual review or next steps

Format your response as JSON:
{
  "summary": "...",
  "keyDifferences": ["...", "..."],
  "recommendations": ["...", "..."]
}`;
            }

            // Check if Gemini is configured
            if (!this.model) {
                throw new Error('Gemini API not configured');
            }

            // Call Gemini API
            const result = await this.model.generateContent(prompt);
            const responseText = result.response.text();

            // Parse JSON response (remove markdown code blocks if present)
            let cleanedResponse = responseText.trim();
            if (cleanedResponse.startsWith('```json')) {
                cleanedResponse = cleanedResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '');
            } else if (cleanedResponse.startsWith('```')) {
                cleanedResponse = cleanedResponse.replace(/```\n?/g, '');
            }

            // Extract JSON from response
            const jsonMatch = cleanedResponse.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    summary: parsed.summary || 'No significant differences found between the documents.',
                    keyDifferences: Array.isArray(parsed.keyDifferences) ? parsed.keyDifferences : [],
                    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
                };
            }

            throw new Error('Failed to parse AI response');
        } catch (error) {
            this.logger.error(`Failed to generate AI summary: ${error.message}`, error.stack);

            // Fallback to basic summary
            const differentCount = comparisons.filter((c) => c.status === 'different').length;
            const missingCount = comparisons.filter(
                (c) => c.status === 'missing_in_doc1' || c.status === 'missing_in_doc2',
            ).length;

            return {
                summary: `Compared ${comparisons.length} fields between the two documents. Found ${differentCount} differences and ${missingCount} missing fields.`,
                keyDifferences: comparisons
                    .filter((c) => c.status !== 'identical')
                    .slice(0, 5)
                    .map((c) => `${c.field}: ${c.difference || 'Value mismatch'}`),
                recommendations: [
                    'Review all highlighted differences carefully',
                    'Verify missing fields are intentional',
                    'Consider re-processing documents if confidence scores are low',
                ],
            };
        }
    }
}
