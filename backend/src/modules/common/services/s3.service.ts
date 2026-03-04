import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import * as https from 'https';
import * as crypto from 'crypto';

@Injectable()
export class S3Service {
    private readonly logger = new Logger(S3Service.name);
    private s3Client: S3Client;
    private documentsBucket: string;
    private exportsBucket: string;
    private region: string;

    constructor(private configService: ConfigService) {
        this.region = this.configService.get<string>('AWS_REGION') || 'eu-central-1';
        this.documentsBucket = this.configService.get<string>('AWS_S3_DOCUMENTS_BUCKET') || 'dev-qc-pdf-parser';
        this.exportsBucket = this.configService.get<string>('AWS_S3_EXPORTS_BUCKET') || 'dev-qc-exports';

        // Create HTTPS agent with proper keep-alive settings to prevent stale connections
        const httpsAgent = new https.Agent({
            keepAlive: true,
            keepAliveMsecs: 1000, // Send keep-alive probe every 1 second
            maxSockets: 50,
            maxFreeSockets: 10,
            timeout: 60000, // Socket timeout
        });

        // Check if we're using LocalStack (endpoint URL set)
        const endpointUrl = this.configService.get<string>('AWS_ENDPOINT_URL');

        this.s3Client = new S3Client({
            region: this.region,
            maxAttempts: 5, // Increase retry attempts from default 3 to 5
            requestHandler: new NodeHttpHandler({
                httpsAgent,
                connectionTimeout: 30000, // 30 seconds connection timeout
                socketTimeout: 60000, // 60 seconds socket timeout
            }),
            // Use path-style URLs for LocalStack compatibility
            ...(endpointUrl && {
                endpoint: endpointUrl,
                forcePathStyle: true
            }),
        });

        this.logger.log(`S3Service initialized with region: ${this.region}, documents bucket: ${this.documentsBucket}`);
    }

    /**
     * Internal helper to upload any content to S3
     */
    private async putObjectToBucket(
        bucket: string,
        key: string,
        body: Buffer | string,
        contentType: string,
        metadata?: Record<string, string>,
    ): Promise<void> {
        await this.s3Client.send(
            new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                Body: body as any,
                ContentType: contentType,
                Metadata: metadata,
            }),
        );
    }

    private computeSha256(buffer: Buffer): string {
        return crypto.createHash('sha256').update(buffer).digest('hex');
    }

    async uploadPdfBuffer(options: {
        key: string;
        buffer: Buffer;
        metadata?: Record<string, string>;
    }): Promise<{ storageUri: string; sha256: string }> {
        const { key, buffer, metadata } = options;
        const sha256 = this.computeSha256(buffer);

        const finalMetadata = metadata ? { ...metadata, sha256 } : { sha256 };
        await this.putObjectToBucket(this.documentsBucket, key, buffer, 'application/pdf', finalMetadata);

        const storageUri = `s3://${this.documentsBucket}/${key}`;
        this.logger.log(`Uploaded PDF buffer to S3: ${storageUri}`);
        return { storageUri, sha256 };
    }

    /**
     * Upload a document to S3 (unified API with backward compatibility)
     *
     * Back-compat signature (shipments):
     *  uploadDocument(file, shipmentId, documentId)
     *
     * Unified signature (preferred):
     *  uploadDocument({ type: 'shipment'|'cir'|'mpd', file, shipmentId?, clientRecordId?, documentId })
     */
    async uploadDocument(
        file: Express.Multer.File,
        shipmentId: string,
        documentId: string,
    ): Promise<{ storageUri: string; sha256: string }>;
    async uploadDocument(
        options:
            | { type: 'shipment'; file: Express.Multer.File; shipmentId: string; documentId: string }
            | { type: 'cir'; file: Express.Multer.File; clientRecordId: string | null; documentId: string }
            | { type: 'mpd'; file: Express.Multer.File; documentId: string }
            | { type: 'approved-carrier'; file: Express.Multer.File; clientRecordId: string; documentId: string }
            | { type: 'finished-product-specification'; file: Express.Multer.File; productId: string; documentId: string }
            | { type: 'sample-request-summary'; file: Express.Multer.File; productId: string; documentId: string }
            | { type: 'signature'; file: Express.Multer.File; documentId: string },
    ): Promise<{ storageUri: string; sha256: string }>;
    async uploadDocument(
        arg1: any,
        arg2?: any,
        arg3?: any,
    ): Promise<{ storageUri: string; sha256: string }> {
        try {
            // Legacy signature: (file, shipmentId, documentId)
            if (arg1?.buffer && typeof arg2 === 'string' && typeof arg3 === 'string') {
                const file: Express.Multer.File = arg1;
                const shipmentId: string = arg2;
                const documentId: string = arg3;
                const key = `shipments/${shipmentId}/${documentId}/${file.originalname}`;
                const sha256 = this.computeSha256(file.buffer);
                await this.putObjectToBucket(this.documentsBucket, key, file.buffer, file.mimetype, {
                    shipmentId,
                    documentId,
                    originalName: file.originalname,
                    sha256,
                });
                const storageUri = `s3://${this.documentsBucket}/${key}`;
                this.logger.log(`Uploaded document to S3: ${storageUri}`);
                return { storageUri, sha256 };
            }

            // Unified signature
            const options = arg1 as
                | { type: 'shipment'; file: Express.Multer.File; shipmentId: string; documentId: string }
                | { type: 'cir'; file: Express.Multer.File; clientRecordId: string | null; documentId: string }
                | { type: 'mpd'; file: Express.Multer.File; documentId: string }
                | { type: 'approved-carrier'; file: Express.Multer.File; clientRecordId: string; documentId: string }
                | { type: 'finished-product-specification'; file: Express.Multer.File; productId: string; documentId: string }
                | { type: 'sample-request-summary'; file: Express.Multer.File; productId: string; documentId: string }
                | { type: 'signature'; file: Express.Multer.File; documentId: string };

            const { file } = options as any;
            let key = '';
            let metadata: Record<string, string> = {};

            if (options.type === 'shipment') {
                key = `shipments/${options.shipmentId}/${options.documentId}/${file.originalname}`;
                metadata = {
                    shipmentId: options.shipmentId,
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else if (options.type === 'cir') {
                const pathPrefix = options.clientRecordId
                    ? `client-information-records/${options.clientRecordId}/${options.documentId}`
                    : `client-information-records/pending/${options.documentId}`;
                key = `${pathPrefix}/${file.originalname}`;
                metadata = {
                    clientRecordId: options.clientRecordId || '',
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else if (options.type === 'mpd') {
                key = `${options.documentId}/${file.originalname}`;
                metadata = {
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else if (options.type === 'approved-carrier') {
                key = `approved-carriers/${options.clientRecordId}/${options.documentId}/${file.originalname}`;
                metadata = {
                    clientRecordId: options.clientRecordId,
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else if (options.type === 'finished-product-specification') {
                key = `finished-product-specifications/${options.productId}/${options.documentId}/${file.originalname}`;
                metadata = {
                    productId: options.productId,
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else if (options.type === 'sample-request-summary') {
                key = `sample-request-summaries/${options.productId}/${options.documentId}/${file.originalname}`;
                metadata = {
                    productId: options.productId,
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else if (options.type === 'signature') {
                key = `signatures/${options.documentId}/${file.originalname}`;
                metadata = {
                    documentId: options.documentId,
                    originalName: file.originalname,
                };
            } else {
                throw new Error('Invalid uploadDocument options.type');
            }

            const sha256 = this.computeSha256(file.buffer);
            await this.putObjectToBucket(this.documentsBucket, key, file.buffer, file.mimetype, {
                ...metadata,
                sha256,
            });
            const storageUri = `s3://${this.documentsBucket}/${key}`;
            this.logger.log(`Uploaded document to S3: ${storageUri}`);
            return { storageUri, sha256 };
        } catch (error) {
            const isNetworkError = error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND';
            const errorContext = {
                message: error.message,
                code: error.code,
                attempts: error.$metadata?.attempts,
                totalRetryDelay: error.$metadata?.totalRetryDelay,
            };

            if (isNetworkError) {
                this.logger.error(
                    `Network error uploading to S3 (${error.code}). This is usually transient - retry may succeed.`,
                    JSON.stringify(errorContext),
                );
            } else {
                this.logger.error(`Failed to upload document to S3: ${error.message}`, error.stack);
            }
            throw error;
        }
    }

    /**
     * Get a signed URL for downloading a document (valid for 1 hour by default)
     */
    async getSignedDownloadUrl(storageUri: string, expiresIn = 3600): Promise<string> {
        try {
            const { bucket, key } = this.parseS3Uri(storageUri);

            // Extract filename from the key (last segment)
            const filename = key.split('/').pop() || 'document.pdf';

            const url = await getSignedUrl(
                this.s3Client,
                new GetObjectCommand({
                    Bucket: bucket,
                    Key: key,
                    ResponseContentDisposition: `attachment; filename="${filename}"`,
                }),
                { expiresIn },
            );

            return url;
        } catch (error) {
            this.logger.error(`Failed to generate signed URL: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Upload CSV export to S3
     */
    async uploadExport(csvContent: string, shipmentId: string): Promise<string> {
        const key = `exports/${shipmentId}/disposition-${Date.now()}.csv`;

        try {
            await this.putObjectToBucket(this.exportsBucket, key, csvContent, 'text/csv', { shipmentId });

            const storageUri = `s3://${this.exportsBucket}/${key}`;
            this.logger.log(`Uploaded CSV export to S3: ${storageUri}`);

            return storageUri;
        } catch (error) {
            const isNetworkError = error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT' || error.code === 'ENOTFOUND';
            const errorContext = {
                message: error.message,
                code: error.code,
                attempts: error.$metadata?.attempts,
                totalRetryDelay: error.$metadata?.totalRetryDelay,
            };

            if (isNetworkError) {
                this.logger.error(
                    `Network error uploading CSV to S3 (${error.code}). This is usually transient - retry may succeed.`,
                    JSON.stringify(errorContext),
                );
            } else {
                this.logger.error(`Failed to upload CSV export to S3: ${error.message}`, error.stack);
            }
            throw error;
        }
    }

    /**
     * Delete a document from S3
     */
    async deleteDocument(storageUri: string): Promise<void> {
        try {
            const { bucket, key } = this.parseS3Uri(storageUri);

            await this.s3Client.send(
                new DeleteObjectCommand({
                    Bucket: bucket,
                    Key: key,
                }),
            );

            this.logger.log(`Deleted document from S3: ${storageUri}`);
        } catch (error) {
            this.logger.error(`Failed to delete document from S3: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Download a file from S3 as a Buffer
     */
    async downloadFileBuffer(storageUri: string): Promise<Buffer> {
        const { bucket, key } = this.parseS3Uri(storageUri);

        const response = await this.s3Client.send(
            new GetObjectCommand({
                Bucket: bucket,
                Key: key,
            }),
        );

        const byteArray = await response.Body?.transformToByteArray();
        if (!byteArray) {
            throw new Error('Empty response from S3');
        }

        return Buffer.from(byteArray);
    }

    /**
     * Download JSON from S3 (for ML pipeline results)
     */
    async downloadJson(storageUri: string): Promise<any> {
        try {
            const { bucket, key } = this.parseS3Uri(storageUri);

            const response = await this.s3Client.send(
                new GetObjectCommand({
                    Bucket: bucket,
                    Key: key,
                }),
            );

            // Convert stream to string
            const bodyContents = await response.Body?.transformToString();
            if (!bodyContents) {
                throw new Error('Empty response from S3');
            }

            const json = JSON.parse(bodyContents);
            this.logger.log(`Downloaded JSON from S3: ${storageUri}`);

            return json;
        } catch (error) {
            this.logger.error(`Failed to download JSON from S3: ${error.message}`, error.stack);
            throw error;
        }
    }

    /**
     * Parse S3 URI (s3://bucket/key) into bucket and key
     */
    private parseS3Uri(storageUri: string): { bucket: string; key: string } {
        const match = storageUri.match(/^s3:\/\/([^\/]+)\/(.+)$/);
        if (!match) {
            throw new Error(`Invalid S3 URI format: ${storageUri}`);
        }

        const [, bucket, key] = match;
        return { bucket, key };
    }

    /**
     * Get S3 URI without generating signed URL (for passing to ML pipeline)
     */
    getS3Uri(storageUri: string): string {
        return storageUri;
    }


    /**
     * Get documents bucket name
     */
    getDocumentsBucket(): string {
        return this.documentsBucket;
    }
}
