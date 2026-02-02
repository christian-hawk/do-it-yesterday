import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { SchemaConverterService } from './schema-converter.service';

export interface MLProcessingRequest {
    documentId: string;
    storageUri: string;
    documentType: string;
    callbackUrl: string;
}

export interface MLProcessingResponse {
    jobId: string;
    status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'; // ai-processors uses uppercase
    message?: string;
}

@Injectable()
export class MLPipelineService {
    private readonly logger = new Logger(MLPipelineService.name);
    private mlEndpoint: string;
    private backendUrl: string;

    constructor(
        private configService: ConfigService,
        private httpService: HttpService,
        private schemaConverter: SchemaConverterService,
    ) {
        const mlEndpoint = this.configService.get<string>('ML_PIPELINE_ENDPOINT');
        if (!mlEndpoint) {
            throw new Error('ML_PIPELINE_ENDPOINT environment variable is required');
        }
        this.mlEndpoint = mlEndpoint;

        const backendUrl = this.configService.get<string>('BACKEND_URL');
        if (!backendUrl) {
            throw new Error('BACKEND_URL environment variable is required');
        }
        this.backendUrl = backendUrl;

        this.logger.log(`MLPipelineService initialized with endpoint: ${this.mlEndpoint}`);
    }

    /**
     * Send document to ML pipeline for processing
     */
    async processDocument(request: MLProcessingRequest): Promise<MLProcessingResponse> {
        try {
            // For now, return mock response if ML endpoint is not configured
            if (this.mlEndpoint.includes('localhost:5000')) {
                this.logger.warn('ML endpoint not configured, returning mock response');
                return this.getMockResponse(request);
            }

            // Load schema for the document type
            const schema = await this.schemaConverter.loadSchema(request.documentType);

            const payload = {
                file_url: request.storageUri, // Lambda expects 'file_url' (snake_case)
                extraction_schema: schema, // Lambda expects 'extraction_schema'
                callback_url: request.callbackUrl, // Lambda expects 'callback_url' (snake_case)
            };

            this.logger.log(`Sending request to ML endpoint: ${this.mlEndpoint}`);
            this.logger.log(`Payload summary: file_url="${payload.file_url}", callback_url="${payload.callback_url}"`);
            this.logger.log(
                `Schema structure: ${JSON.stringify(payload.extraction_schema, null, 2).substring(0, 500)}...`,
            );

            // Lambda expects: { file_url, extraction_schema, callback_url }
            const response = await firstValueFrom(
                this.httpService.post<MLProcessingResponse>(this.mlEndpoint, payload),
            );

            this.logger.log(`Document sent to ML pipeline: ${request.documentId}, Job ID: ${response.data.jobId}`);
            return response.data;
        } catch (error) {
            this.logger.error(`Failed to send document to ML pipeline: ${error.message}`, error.stack);

            // Log response details if available
            if (error.response) {
                this.logger.error(`Response status: ${error.response.status}`);
                this.logger.error(`Response data: ${JSON.stringify(error.response.data)}`);
            }

            // Fallback to mock response on error
            this.logger.warn('Falling back to mock response due to ML pipeline error');
            return this.getMockResponse(request);
        }
    }

    /**
     * Send document to ML pipeline with a custom schema (e.g., schema enriched with dynamic context)
     * Use this when you need to inject runtime data into the schema before sending to ML
     */
    async processDocumentWithCustomSchema(
        request: MLProcessingRequest,
        customSchema: object,
    ): Promise<MLProcessingResponse> {
        try {
            // For now, return mock response if ML endpoint is not configured
            if (this.mlEndpoint.includes('localhost:5000')) {
                this.logger.warn('ML endpoint not configured, returning mock response');
                return this.getMockResponse(request);
            }

            const payload = {
                file_url: request.storageUri,
                extraction_schema: customSchema, // Use provided custom schema
                callback_url: request.callbackUrl,
            };

            this.logger.log(`Sending request to ML endpoint with custom schema: ${this.mlEndpoint}`);
            this.logger.log(`Payload summary: file_url="${payload.file_url}", callback_url="${payload.callback_url}"`);
            this.logger.log(
                `Schema structure: ${JSON.stringify(payload.extraction_schema, null, 2).substring(0, 500)}...`,
            );

            const response = await firstValueFrom(
                this.httpService.post<MLProcessingResponse>(this.mlEndpoint, payload),
            );

            this.logger.log(`Document sent to ML pipeline: ${request.documentId}, Job ID: ${response.data.jobId}`);
            return response.data;
        } catch (error) {
            this.logger.error(`Failed to send document to ML pipeline: ${error.message}`, error.stack);

            if (error.response) {
                this.logger.error(`Response status: ${error.response.status}`);
                this.logger.error(`Response data: ${JSON.stringify(error.response.data)}`);
            }

            this.logger.warn('Falling back to mock response due to ML pipeline error');
            return this.getMockResponse(request);
        }
    }

    /**
     * Load base schema for a document type and allow caller to enrich it
     * Useful for adding dynamic context data to schemas
     */
    async loadAndEnrichSchema(documentType: string, enrichmentData: object): Promise<object> {
        const baseSchema = await this.schemaConverter.loadSchema(documentType);
        return {
            ...baseSchema,
            ...enrichmentData,
        };
    }

    /**
     * Get callback URL for ML pipeline to call when processing is done
     */
    getCallbackUrl(shipmentId: string, documentId: string, oldDocumentId?: string): string {
        const base = `${this.backendUrl}/api/v1/shipments/${shipmentId}/documents/${documentId}/ml-callback`;
        if (!oldDocumentId) {
            return base;
        }
        return `${base}?oldDocumentId=${encodeURIComponent(oldDocumentId)}`;
    }

    /**
     * Generate mock response for testing
     */
    private getMockResponse(request: MLProcessingRequest): MLProcessingResponse {
        const jobId = `mock-job-${Date.now()}-${Math.random().toString(36).substring(7)}`;

        return {
            jobId,
            status: 'PENDING', // ai-processors format
            message: 'Mock job queued - ML pipeline not configured',
        };
    }

    /**
     * Validate ML callback payload (ai-processors format)
     */
    validateCallbackPayload(payload: any): boolean {
        return (
            payload &&
            typeof payload.jobId === 'string' &&
            typeof payload.status === 'string' &&
            ['COMPLETED', 'FAILED'].includes(payload.status) // ai-processors uses uppercase
        );
    }
}
