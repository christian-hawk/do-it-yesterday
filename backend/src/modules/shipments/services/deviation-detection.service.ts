import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import {
    DeviationDetectionEntity,
    DeviationDetectionResult,
    AnalysisType,
} from '../entities/deviation-detection.entity';
import { ShipmentDocumentEntity } from '../entities/shipment-document.entity';
import { DocumentParsedFieldEntity } from '../entities/document-parsed-field.entity';

interface DocumentWithFields {
    id: string;
    type: string;
    filename: string;
    confidence: number | null;
    updatedAt: Date;
    parseStatus: string | null;
    fields: DocumentParsedFieldEntity[];
}

@Injectable()
export class DeviationDetectionService {
    private readonly logger = new Logger(DeviationDetectionService.name);
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;

    constructor(
        @InjectRepository(DeviationDetectionEntity)
        private readonly deviationDetectionRepository: Repository<DeviationDetectionEntity>,
        @InjectRepository(ShipmentDocumentEntity)
        private readonly shipmentDocumentsRepository: Repository<ShipmentDocumentEntity>,
        @InjectRepository(DocumentParsedFieldEntity)
        private readonly parsedFieldsRepository: Repository<DocumentParsedFieldEntity>,
        private readonly configService: ConfigService,
    ) {
        const apiKey = this.configService.get<string>('GEMINI_API_KEY');
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
            this.logger.log('Gemini AI initialized for deviation detection');
        } else {
            this.logger.warn('GEMINI_API_KEY not configured - deviation detection will use fallback');
        }
    }

    /**
     * Check if detection is needed and run if necessary.
     * Called after ML callback processing.
     */
    async analyzeShipmentIfNeeded(
        shipmentId: string,
        analysisType: AnalysisType = 'cross_document',
    ): Promise<DeviationDetectionEntity | null> {
        this.logger.log(`Checking if ${analysisType} detection is needed for shipment ${shipmentId}`);

        const documents = await this.getDocumentsWithFields(shipmentId);

        if (documents.length < 1) {
            this.logger.log(`Skipping deviation detection for ${shipmentId} - no parsed documents`);
            return null;
        }

        const currentHash = this.generateDocumentsHash(documents, analysisType);

        // Check for existing detection with same hash and type (cache hit)
        const existing = await this.deviationDetectionRepository.findOne({
            where: { shipmentId, documentsHash: currentHash, analysisType, status: 'completed' },
            order: { createdAt: 'DESC' },
        });

        if (existing) {
            this.logger.log(`Cache hit for ${analysisType} detection on shipment ${shipmentId}`);
            return existing;
        }

        // Run new analysis
        return this.runAnalysis(shipmentId, documents, currentHash, analysisType);
    }

    /**
     * Force re-analysis regardless of cache.
     */
    async forceAnalyzeShipment(
        shipmentId: string,
        analysisType: AnalysisType = 'cross_document',
    ): Promise<DeviationDetectionEntity | null> {
        this.logger.log(`Forcing ${analysisType} detection for shipment ${shipmentId}`);

        const documents = await this.getDocumentsWithFields(shipmentId);

        if (documents.length < 1) {
            this.logger.log(`Cannot run deviation detection for ${shipmentId} - no parsed documents`);
            return null;
        }

        const currentHash = this.generateDocumentsHash(documents, analysisType);
        return this.runAnalysis(shipmentId, documents, currentHash, analysisType);
    }

    /**
     * Get latest detection results for a shipment by analysis type.
     */
    async getDetectionResults(
        shipmentId: string,
        analysisType?: AnalysisType,
    ): Promise<DeviationDetectionEntity | DeviationDetectionEntity[] | null> {
        if (analysisType) {
            return this.deviationDetectionRepository.findOne({
                where: { shipmentId, analysisType },
                order: { createdAt: 'DESC' },
            });
        }

        // Return both types if no specific type requested
        const results = await this.deviationDetectionRepository.find({
            where: { shipmentId },
            order: { createdAt: 'DESC' },
        });

        // Group by analysis type and return latest of each
        const mentionsResult = results.find((r) => r.analysisType === 'mentions');
        const crossDocResult = results.find((r) => r.analysisType === 'cross_document');

        return {
            mentions: mentionsResult || null,
            crossDocument: crossDocResult || null,
        } as any;
    }

    /**
     * Get documents with their parsed fields for a shipment.
     */
    private async getDocumentsWithFields(shipmentId: string): Promise<DocumentWithFields[]> {
        const documents = await this.shipmentDocumentsRepository.find({
            where: { shipmentId, parseStatus: 'Parsed' },
            order: { createdAt: 'ASC' },
        });

        const documentsWithFields: DocumentWithFields[] = [];

        for (const doc of documents) {
            const fields = await this.parsedFieldsRepository.find({
                where: { documentId: doc.id },
            });

            documentsWithFields.push({
                id: doc.id,
                type: doc.type,
                filename: doc.filename,
                confidence: doc.confidence,
                updatedAt: doc.updatedAt,
                parseStatus: doc.parseStatus,
                fields,
            });
        }

        return documentsWithFields;
    }

    /**
     * Generate SHA-256 hash from document IDs, timestamps, parseStatus and analysis type for cache invalidation.
     */
    private generateDocumentsHash(documents: DocumentWithFields[], analysisType: AnalysisType): string {
        const hashInput =
            analysisType +
            '|' +
            documents
                .sort((a, b) => a.id.localeCompare(b.id))
                .map((d) => `${d.id}:${d.updatedAt?.toISOString() || ''}:${d.parseStatus}`)
                .join('|');

        return crypto.createHash('sha256').update(hashInput).digest('hex');
    }

    /**
     * Run the deviation detection analysis using Gemini.
     */
    private async runAnalysis(
        shipmentId: string,
        documents: DocumentWithFields[],
        documentsHash: string,
        analysisType: AnalysisType,
    ): Promise<DeviationDetectionEntity> {
        // Create detection record in pending state
        const detection = this.deviationDetectionRepository.create({
            shipmentId,
            analysisType,
            documentsHash,
            documentsAnalyzed: documents.map((d) => ({
                id: d.id,
                type: d.type,
                filename: d.filename,
            })),
            deviationsFound: [],
            status: 'processing',
        });

        await this.deviationDetectionRepository.save(detection);
        this.logger.log(`Created ${analysisType} detection record ${detection.id} for shipment ${shipmentId}`);

        try {
            if (!this.model) {
                // Fallback if Gemini is not configured
                detection.status = 'completed';
                detection.aiSummary = 'Deviation detection is not available - Gemini API not configured.';
                detection.deviationsFound = [];
                detection.confidence = null;
                detection.analyzedAt = new Date();
                await this.deviationDetectionRepository.save(detection);
                return detection;
            }

            const prompt =
                analysisType === 'mentions'
                    ? this.buildMentionsDetectionPrompt(documents)
                    : this.buildCrossDocumentDetectionPrompt(documents);

            this.logger.log(`Sending ${analysisType} detection prompt to Gemini for shipment ${shipmentId}`);

            const result = await this.model.generateContent(prompt);
            const response = result.response.text();

            const parsed = this.parseDeviationResponse(response, analysisType);

            detection.status = 'completed';
            detection.aiSummary = parsed.summary;
            detection.deviationsFound = parsed.deviations;
            detection.confidence = parsed.overallConfidence;
            detection.analyzedAt = new Date();

            await this.deviationDetectionRepository.save(detection);
            this.logger.log(
                `${analysisType} detection completed for shipment ${shipmentId}: found ${parsed.deviations.length} items`,
            );

            return detection;
        } catch (error) {
            this.logger.error(
                `${analysisType} detection failed for shipment ${shipmentId}: ${error.message}`,
                error.stack,
            );

            detection.status = 'failed';
            detection.errorMessage = error.message;
            detection.analyzedAt = new Date();
            await this.deviationDetectionRepository.save(detection);

            return detection;
        }
    }

    /**
     * Build prompt for finding deviation MENTIONS within documents.
     */
    private buildMentionsDetectionPrompt(documents: DocumentWithFields[]): string {
        const documentSummaries = documents
            .map((doc, idx) => {
                const fields = doc.fields || [];
                const fieldsSummary = fields
                    .filter((f) => f.valueText || f.valueNumber || f.valueDate)
                    .map((f) => {
                        const value = f.valueText || f.valueNumber || f.valueDate;
                        return `  - ${f.fieldKey}: ${value}`;
                    })
                    .join('\n');

                return `
DOCUMENT ${idx + 1}: ${doc.type} (${doc.filename})
Parsed Fields:
${fieldsSummary || '  No parsed fields'}
`;
            })
            .join('\n---\n');

        return `You are a pharmaceutical quality control expert analyzing shipping documents.
Your task is to find any DEVIATION MENTIONS or REFERENCES within the documents themselves.

Look for:
- Deviation numbers (e.g., "DEV-2024-001", "Deviation #123", "DN-456")
- References to quality events, non-conformances, or exceptions
- Mentions of rework, reprocessing, or corrective actions
- References to OOS (Out of Specification) results
- CAPA (Corrective and Preventive Action) references
- Any text indicating a deviation was opened, closed, or is in progress

DOCUMENTS TO ANALYZE:
${documentSummaries}

For each deviation mention found, extract:
- type: "deviation_mention"
- severity: Based on context (critical | high | medium | low)
- title: The deviation number or brief identifier
- description: Context around where the deviation is mentioned
- documentsInvolved: Which document number(s) contain this mention
- deviationNumber: The actual deviation number if found (e.g., "DEV-2024-001")
- deviationStatus: Status if mentioned (Open, Closed, In Progress, etc.)
- dateOpened: Date opened if mentioned
- dateClosed: Date closed if mentioned
- recommendation: Any recommended follow-up action
- confidence: Your confidence in this detection (0.0 to 1.0)

Respond ONLY with valid JSON in this format:
{
  "summary": "Summary of deviation mentions found (2-3 sentences)",
  "overallConfidence": 0.85,
  "deviations": [
    {
      "type": "deviation_mention",
      "severity": "medium",
      "title": "DEV-2024-001",
      "description": "Document references deviation DEV-2024-001 related to temperature excursion during transport",
      "documentsInvolved": ["1"],
      "deviationNumber": "DEV-2024-001",
      "deviationStatus": "Closed",
      "dateOpened": "2024-01-15",
      "dateClosed": "2024-02-20",
      "recommendation": "Verify deviation closure documentation is complete",
      "confidence": 0.95
    }
  ]
}

If no deviation mentions are found, return:
{
  "summary": "No deviation mentions found in the analyzed documents.",
  "overallConfidence": 0.95,
  "deviations": []
}

IMPORTANT: Only report actual deviation mentions/references found in the text. Do not fabricate deviations.`;
    }

    /**
     * Build prompt for finding inconsistencies BETWEEN documents (cross-document analysis).
     */
    private buildCrossDocumentDetectionPrompt(documents: DocumentWithFields[]): string {
        const documentSummaries = documents
            .map((doc, idx) => {
                const fields = doc.fields || [];
                const fieldsSummary = fields
                    .filter((f) => f.valueText || f.valueNumber || f.valueDate)
                    .map((f) => {
                        const value = f.valueText || f.valueNumber || f.valueDate;
                        return `  - ${f.fieldKey}: ${value}`;
                    })
                    .join('\n');

                return `
DOCUMENT ${idx + 1}: ${doc.type} (${doc.filename})
Confidence: ${doc.confidence ? (doc.confidence * 100).toFixed(1) + '%' : 'N/A'}
Parsed Fields:
${fieldsSummary || '  No parsed fields'}
`;
            })
            .join('\n---\n');

        return `You are a pharmaceutical quality control expert analyzing shipping documents for a product batch.
Your task is to identify inconsistencies, mismatches, or compliance issues BETWEEN the documents.

DOCUMENTS TO ANALYZE:
${documentSummaries}

ANALYZE FOR THE FOLLOWING ISSUES:
1. DATA_MISMATCH: Same field has different values across documents (e.g., lot number, product name, quantities)
2. MISSING_DATA: Critical fields present in one document but missing in another
3. COMPLIANCE_ISSUE: Values that don't meet regulatory requirements or internal standards
4. VERSION_DISCREPANCY: Different revision/version numbers, outdated documents
5. SPECIFICATION_DEVIATION: Values outside expected ranges or specifications

For each issue found, provide:
- type: One of the types above (lowercase with underscore)
- severity: critical | high | medium | low
- title: Brief description (max 50 chars)
- description: Detailed explanation
- documentsInvolved: Which document numbers contain this issue
- fieldsInvolved: Which field keys are involved
- expectedValue: What value was expected (if applicable)
- actualValue: What value was found (if applicable)
- recommendation: How to resolve this issue
- confidence: Your confidence in this detection (0.0 to 1.0)

Respond ONLY with valid JSON in this format:
{
  "summary": "Overall summary of the analysis (2-3 sentences)",
  "overallConfidence": 0.85,
  "deviations": [
    {
      "type": "data_mismatch",
      "severity": "high",
      "title": "Lot Number Mismatch",
      "description": "The Certificate of Analysis shows lot ABC123 but Receiving Report shows ABC124",
      "documentsInvolved": ["1", "2"],
      "fieldsInvolved": ["lotNumber", "lot_number"],
      "expectedValue": "ABC123",
      "actualValue": "ABC124",
      "recommendation": "Verify correct lot number with supplier",
      "confidence": 0.95
    }
  ]
}

If no issues are found, return:
{
  "summary": "No inconsistencies detected. All documents are consistent.",
  "overallConfidence": 0.95,
  "deviations": []
}

IMPORTANT: Be thorough but avoid false positives. Only flag genuine inconsistencies.`;
    }

    /**
     * Parse the Gemini response into structured results.
     */
    private parseDeviationResponse(
        response: string,
        analysisType: AnalysisType,
    ): {
        summary: string;
        overallConfidence: number;
        deviations: DeviationDetectionResult[];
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

            const deviations: DeviationDetectionResult[] = (parsed.deviations || []).map((d: any) => ({
                id: uuidv4(),
                type: d.type || (analysisType === 'mentions' ? 'deviation_mention' : 'compliance_issue'),
                severity: d.severity || 'medium',
                title: d.title || 'Unknown',
                description: d.description || '',
                documentsInvolved: Array.isArray(d.documentsInvolved) ? d.documentsInvolved : [],
                fieldsInvolved: Array.isArray(d.fieldsInvolved) ? d.fieldsInvolved : undefined,
                expectedValue: d.expectedValue || undefined,
                actualValue: d.actualValue || undefined,
                recommendation: d.recommendation || undefined,
                confidence: typeof d.confidence === 'number' ? d.confidence : 0.5,
                // Deviation mention specific fields
                deviationNumber: d.deviationNumber || undefined,
                deviationStatus: d.deviationStatus || undefined,
                dateOpened: d.dateOpened || undefined,
                dateClosed: d.dateClosed || undefined,
            }));

            return {
                summary: parsed.summary || 'Analysis completed.',
                overallConfidence: typeof parsed.overallConfidence === 'number' ? parsed.overallConfidence : 0.5,
                deviations,
            };
        } catch (error) {
            this.logger.error('Error parsing deviation detection response:', error);
            return {
                summary: 'Error parsing AI response. Please try again.',
                overallConfidence: 0,
                deviations: [],
            };
        }
    }
}
