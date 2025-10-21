import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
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

        this.s3Client = new S3Client({
            region: this.region,
        });

        this.logger.log(`S3Service initialized with region: ${this.region}, documents bucket: ${this.documentsBucket}`);
    }

    /**
     * Upload a document to S3
     */
    async uploadDocument(
        file: Express.Multer.File,
        shipmentId: string,
        documentId: string,
    ): Promise<{ storageUri: string; sha256: string }> {
        const key = `shipments/${shipmentId}/${documentId}/${file.originalname}`;

        // Calculate SHA256 hash
        const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

        try {
            await this.s3Client.send(
                new PutObjectCommand({
                    Bucket: this.documentsBucket,
                    Key: key,
                    Body: file.buffer,
                    ContentType: file.mimetype,
                    Metadata: {
                        shipmentId,
                        documentId,
                        originalName: file.originalname,
                        sha256,
                    },
                }),
            );

            const storageUri = `s3://${this.documentsBucket}/${key}`;
            this.logger.log(`Uploaded document to S3: ${storageUri}`);

            return { storageUri, sha256 };
        } catch (error) {
            this.logger.error(`Failed to upload document to S3: ${error.message}`, error.stack);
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
            await this.s3Client.send(
                new PutObjectCommand({
                    Bucket: this.exportsBucket,
                    Key: key,
                    Body: csvContent,
                    ContentType: 'text/csv',
                    Metadata: {
                        shipmentId,
                    },
                }),
            );

            const storageUri = `s3://${this.exportsBucket}/${key}`;
            this.logger.log(`Uploaded CSV export to S3: ${storageUri}`);

            return storageUri;
        } catch (error) {
            this.logger.error(`Failed to upload CSV export to S3: ${error.message}`, error.stack);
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
