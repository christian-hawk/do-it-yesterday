import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserSignatureEntity } from '../entities/user-signature.entity';
import { UserEntity } from '../entities/user.entity';
import { UserSignatureResponseDto, SignatureDataForPdfDto } from '../dto/user-signature.dto';
import { S3Service } from '@qc/modules/common/services';
import { AuditLogService } from '@qc/modules/audit/services';
import { AuditAction, AuditActorType, AuditOutcome } from '@qc/modules/audit/enums';
import { NotificationService } from '@qc/modules/notifications/services';
import { NotificationType, NotificationCategory, NotificationPriority } from '@qc/modules/notifications/enums';
import { createHash } from 'node:crypto';

@Injectable()
export class UserSignatureService {
    private readonly logger = new Logger(UserSignatureService.name);

    constructor(
        @InjectRepository(UserSignatureEntity)
        private readonly signatureRepository: Repository<UserSignatureEntity>,
        @InjectRepository(UserEntity)
        private readonly userRepository: Repository<UserEntity>,
        private readonly s3Service: S3Service,
        private readonly auditLogService: AuditLogService,
        private readonly notificationService: NotificationService,
    ) { }

    /**
     * Get user's signature (only one per user)
     */
    async getUserSignature(userId: string): Promise<UserSignatureResponseDto | null> {
        const signature = await this.signatureRepository.findOne({
            where: { userId },
        });

        if (!signature) {
            return null;
        }

        // Generate signed URL for the signature
        const signedUrl = await this.s3Service.getSignedDownloadUrl(signature.storageUri);

        return {
            ...signature,
            signedUrl,
        };
    }

    /**
     * Create or update user signature
     */
    async createOrUpdateSignature(
        userId: string,
        file: Express.Multer.File,
        ipAddress: string,
    ): Promise<UserSignatureResponseDto> {
        // Validate file type
        if (!file.mimetype.startsWith('image/')) {
            throw new BadRequestException('Only image files are allowed');
        }

        // Validate file size (5MB max)
        if (file.size > 5 * 1024 * 1024) {
            throw new BadRequestException('File size must not exceed 5MB');
        }

        // Check if user already has a signature
        const existingSignature = await this.signatureRepository.findOne({
            where: { userId },
        });

        const isUpdate = !!existingSignature;
        const newVersion = existingSignature ? existingSignature.version + 1 : 1;

        // Upload to S3 using the signature upload method
        const uploadResult = await this.s3Service.uploadDocument({
            type: 'signature',
            file,
            documentId: `signature-${userId}-v${newVersion}`,
        });
        const storageUri = uploadResult.storageUri;

        if (isUpdate) {
            // Delete old signature from S3
            await this.s3Service.deleteDocument(existingSignature.storageUri);

            // Update existing signature
            existingSignature.version = newVersion;
            existingSignature.storageUri = storageUri;
            existingSignature.originalFilename = file.originalname;
            existingSignature.mimeType = file.mimetype;
            existingSignature.fileSize = file.size;

            const updated = await this.signatureRepository.save(existingSignature);

            // Create audit log for update
            await this.auditLogService.createAuditLog({
                actorUserId: userId,
                actorType: AuditActorType.USER,
                subjectType: 'USER_SIGNATURE',
                subjectId: updated.id,
                action: AuditAction.USER_SIGNATURE_UPDATED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    version: newVersion,
                    filename: file.originalname,
                    fileSize: file.size,
                },
            });

            // Send notification for signature update
            await this.sendSignatureNotification(
                userId,
                NotificationType.SIGNATURE_UPDATED,
                'Signature Updated',
                `Your signature has been successfully updated to version ${newVersion}.`,
                { version: newVersion, filename: file.originalname },
            );

            // Generate signed URL
            const signedUrl = await this.s3Service.getSignedDownloadUrl(updated.storageUri);

            return {
                ...updated,
                signedUrl,
            };
        } else {
            // Create new signature
            const signature = this.signatureRepository.create({
                userId,
                version: newVersion,
                storageUri,
                originalFilename: file.originalname,
                mimeType: file.mimetype,
                fileSize: file.size,
            });

            const saved = await this.signatureRepository.save(signature);

            // Create audit log for creation
            await this.auditLogService.createAuditLog({
                actorUserId: userId,
                actorType: AuditActorType.USER,
                subjectType: 'USER_SIGNATURE',
                subjectId: saved.id,
                action: AuditAction.USER_SIGNATURE_CREATED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    version: newVersion,
                    filename: file.originalname,
                    fileSize: file.size,
                },
            });

            // Send notification for signature creation
            await this.sendSignatureNotification(
                userId,
                NotificationType.SIGNATURE_CREATED,
                'Signature Created',
                'Your signature has been successfully created and can now be used in PDF documents.',
                { version: newVersion, filename: file.originalname },
            );

            // Generate signed URL
            const signedUrl = await this.s3Service.getSignedDownloadUrl(saved.storageUri);

            return {
                ...saved,
                signedUrl,
            };
        }
    }

    /**
     * Delete user signature
     */
    async deleteSignature(userId: string, ipAddress: string): Promise<void> {
        const signature = await this.signatureRepository.findOne({
            where: { userId },
        });

        if (!signature) {
            throw new NotFoundException('Signature not found');
        }

        const subjectId = signature.id;
        // Delete from S3
        await this.s3Service.deleteDocument(signature.storageUri);

        // Delete from database
        await this.signatureRepository.remove(signature);

        // Create audit log
        await this.auditLogService.createAuditLog({
            actorUserId: userId,
            actorType: AuditActorType.USER,
            subjectType: 'USER_SIGNATURE',
            subjectId: subjectId,
            action: AuditAction.USER_SIGNATURE_DELETED,
            outcome: AuditOutcome.SUCCESS,
            ipAddress,
            userAgentId: null,
            requestId: null,
            correlationId: null,
            details: {
                version: signature.version,
                filename: signature.originalFilename,
            },
        });

        // Send notification for signature deletion
        await this.sendSignatureNotification(
            userId,
            NotificationType.SIGNATURE_DELETED,
            'Signature Deleted',
            'Your signature has been deleted. You can create a new signature anytime from your settings.',
            { version: signature.version, filename: signature.originalFilename },
        );
    }

    /**
     * Send notification for signature events
     */
    private async sendSignatureNotification(
        userId: string,
        type: NotificationType,
        title: string,
        message: string,
        metadata: Record<string, any>,
    ): Promise<void> {
        try {
            await this.notificationService.create({
                userId,
                type,
                category: NotificationCategory.SYSTEM_SECURITY,
                priority: NotificationPriority.NORMAL,
                title,
                message,
                metadata,
            });
            this.logger.log(`Notification sent for ${type} to user ${userId}`);
        } catch (error) {
            // Don't throw - notification failure shouldn't block signature operation
            this.logger.error(`Failed to send notification for ${type}: ${error.message}`, {
                userId,
                type,
            });
        }
    }

    async getSignatureDataForPdf(userId: string, signingReason: string = 'I approve this document'): Promise<SignatureDataForPdfDto | null> {
        const signature = await this.signatureRepository.findOne({
            where: { userId },
        });

        if (!signature) {
            return null;
        }

        // Get user details
        const user = await this.userRepository.findOne({
            where: { id: userId },
        });

        if (!user) {
            return null;
        }

        const signedUrl = await this.s3Service.getSignedDownloadUrl(signature.storageUri);

        const signingTime = new Date();
        const hashInput = `${signature.id}-${signature.updatedAt.toISOString()}-${signature.version}-${userId}`;
        const signatureId = createHash('md5').update(hashInput).digest('hex').toUpperCase();

        const signerName = user.email;

        return {
            signatureUrl: signedUrl,
            signerName,
            signerEmail: user.email,
            signingReason,
            signingTime,
            signatureId,
            version: signature.version,
        };
    }
}
