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
    ) {}

    /**
     * Get user's current signature
     */
    async getUserSignature(userId: string): Promise<UserSignatureResponseDto | null> {
        const signature = await this.signatureRepository.findOne({
            where: { userId, isCurrent: true },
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
     * Get a specific signature by ID (for historical references)
     */
    async getSignatureById(signatureId: string): Promise<UserSignatureResponseDto | null> {
        const signature = await this.signatureRepository.findOne({
            where: { id: signatureId },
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
     * Get signature history for a user
     */
    async getUserSignatureHistory(userId: string): Promise<UserSignatureResponseDto[]> {
        const signatures = await this.signatureRepository.find({
            where: { userId },
            order: { version: 'DESC' },
        });

        return Promise.all(
            signatures.map(async (signature) => {
                const signedUrl = await this.s3Service.getSignedDownloadUrl(signature.storageUri);
                return {
                    ...signature,
                    signedUrl,
                };
            }),
        );
    }

    /**
     * Create or update user signature (creates new version, preserves old ones)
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

        // Get current signature if exists
        const currentSignature = await this.signatureRepository.findOne({
            where: { userId, isCurrent: true },
        });

        // Get latest version number
        const latestSignature = await this.signatureRepository.findOne({
            where: { userId },
            order: { version: 'DESC' },
        });

        const isUpdate = !!currentSignature;
        const newVersion = latestSignature ? latestSignature.version + 1 : 1;

        // Upload to S3 using the signature upload method
        const uploadResult = await this.s3Service.uploadDocument({
            type: 'signature',
            file,
            documentId: `signature-${userId}-v${newVersion}`,
        });
        const storageUri = uploadResult.storageUri;

        // Use a transaction to ensure data consistency
        const queryRunner = this.signatureRepository.manager.connection.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // If there's a current signature, mark it as superseded
            if (currentSignature) {
                currentSignature.isCurrent = false;
                currentSignature.supersededAt = new Date();
                await queryRunner.manager.save(currentSignature);
            }

            // Create new signature record
            const newSignature = this.signatureRepository.create({
                userId,
                version: newVersion,
                storageUri,
                originalFilename: file.originalname,
                mimeType: file.mimetype,
                fileSize: file.size,
                isCurrent: true,
                supersededAt: null,
            });

            const saved = await queryRunner.manager.save(newSignature);

            // Update user's current_signature_id
            await queryRunner.manager.update('users', { id: userId }, { currentSignatureId: saved.id });

            await queryRunner.commitTransaction();

            // Create audit log
            await this.auditLogService.createAuditLog({
                actorUserId: userId,
                actorType: AuditActorType.USER,
                subjectType: 'USER_SIGNATURE',
                subjectId: saved.id,
                action: isUpdate ? AuditAction.USER_SIGNATURE_UPDATED : AuditAction.USER_SIGNATURE_CREATED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    version: newVersion,
                    filename: file.originalname,
                    fileSize: file.size,
                    previousVersion: currentSignature?.version,
                    previousSignatureId: currentSignature?.id,
                },
            });

            // Send notification
            await this.sendSignatureNotification(
                userId,
                isUpdate ? NotificationType.SIGNATURE_UPDATED : NotificationType.SIGNATURE_CREATED,
                isUpdate ? 'Signature Updated' : 'Signature Created',
                isUpdate
                    ? `Your signature has been successfully updated to version ${newVersion}. Previous versions are preserved for document integrity.`
                    : 'Your signature has been successfully created and can now be used in PDF documents.',
                { version: newVersion, filename: file.originalname },
            );

            // Generate signed URL
            const signedUrl = await this.s3Service.getSignedDownloadUrl(saved.storageUri);

            return {
                ...saved,
                signedUrl,
            };
        } catch (error) {
            await queryRunner.rollbackTransaction();
            // Delete uploaded file from S3 if transaction failed
            await this.s3Service.deleteDocument(storageUri);
            throw error;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Delete current signature (marks as not current, preserves history)
     * To permanently delete ALL signatures for a user, use deleteAllSignatures
     */
    async deleteSignature(userId: string, ipAddress: string): Promise<void> {
        const currentSignature = await this.signatureRepository.findOne({
            where: { userId, isCurrent: true },
        });

        if (!currentSignature) {
            throw new NotFoundException('No active signature found');
        }

        const queryRunner = this.signatureRepository.manager.connection.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Mark signature as not current
            currentSignature.isCurrent = false;
            currentSignature.supersededAt = new Date();
            await queryRunner.manager.save(currentSignature);

            // Update user's current_signature_id to null
            await queryRunner.manager.update('users', { id: userId }, { currentSignatureId: null });

            await queryRunner.commitTransaction();

            // Create audit log
            await this.auditLogService.createAuditLog({
                actorUserId: userId,
                actorType: AuditActorType.USER,
                subjectType: 'USER_SIGNATURE',
                subjectId: currentSignature.id,
                action: AuditAction.USER_SIGNATURE_DELETED,
                outcome: AuditOutcome.SUCCESS,
                ipAddress,
                userAgentId: null,
                requestId: null,
                correlationId: null,
                details: {
                    version: currentSignature.version,
                    filename: currentSignature.originalFilename,
                    note: 'Signature deactivated but preserved for historical documents',
                },
            });

            // Send notification
            await this.sendSignatureNotification(
                userId,
                NotificationType.SIGNATURE_DELETED,
                'Signature Deactivated',
                'Your active signature has been deactivated. Previous documents will retain their original signature. You can create a new signature anytime from your settings.',
                { version: currentSignature.version, filename: currentSignature.originalFilename },
            );
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Permanently delete all signatures for a user (use with caution)
     * This will break historical document references
     */
    async deleteAllSignatures(userId: string, ipAddress: string): Promise<void> {
        const signatures = await this.signatureRepository.find({
            where: { userId },
        });

        if (signatures.length === 0) {
            throw new NotFoundException('No signatures found');
        }

        // Delete all signature files from S3
        for (const signature of signatures) {
            await this.s3Service.deleteDocument(signature.storageUri);
        }

        // Delete all signatures from database
        await this.signatureRepository.remove(signatures);

        // Create audit log
        await this.auditLogService.createAuditLog({
            actorUserId: userId,
            actorType: AuditActorType.USER,
            subjectType: 'USER_SIGNATURE',
            subjectId: userId,
            action: AuditAction.USER_SIGNATURE_DELETED,
            outcome: AuditOutcome.SUCCESS,
            ipAddress,
            userAgentId: null,
            requestId: null,
            correlationId: null,
            details: {
                deletedCount: signatures.length,
                versions: signatures.map((s) => s.version),
                warning: 'All signatures permanently deleted - historical documents may be affected',
            },
        });

        this.logger.warn(`All signatures permanently deleted for user ${userId}`);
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

    /**
     * Get signature data for PDF generation (uses current signature)
     * Returns the signature UUID that should be stored with the document
     */
    async getSignatureDataForPdf(
        userId: string,
        signingReason: string = 'I approve this document',
    ): Promise<(SignatureDataForPdfDto & { signatureRecordId: string }) | null> {
        const signature = await this.signatureRepository.findOne({
            where: { userId, isCurrent: true },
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
        const hashInput = `${signature.id}-${signature.createdAt.toISOString()}-${signature.version}-${userId}`;
        // Using SHA-256 for cryptographic integrity (more secure than MD5)
        const signatureId = createHash('sha256').update(hashInput).digest('hex').toUpperCase();

        const signerName = user.email;

        return {
            signatureUrl: signedUrl,
            signerName,
            signerEmail: user.email,
            signingReason,
            signingTime,
            signatureId,
            version: signature.version,
            signatureRecordId: signature.id, // This should be stored with the document
        };
    }

    /**
     * Get signature data for a specific signature ID (for historical documents)
     */
    async getSignatureDataForPdfBySignatureId(
        signatureId: string,
        signingReason: string = 'I approve this document',
    ): Promise<SignatureDataForPdfDto | null> {
        const signature = await this.signatureRepository.findOne({
            where: { id: signatureId },
        });

        if (!signature) {
            return null;
        }

        // Get user details
        const user = await this.userRepository.findOne({
            where: { id: signature.userId },
        });

        if (!user) {
            return null;
        }

        const signedUrl = await this.s3Service.getSignedDownloadUrl(signature.storageUri);

        const signingTime = signature.createdAt; // Use the original creation time
        const hashInput = `${signature.id}-${signature.createdAt.toISOString()}-${signature.version}-${signature.userId}`;
        // Using SHA-256 for cryptographic integrity (more secure than MD5)
        const signatureIdHash = createHash('sha256').update(hashInput).digest('hex').toUpperCase();

        const signerName = user.email;

        return {
            signatureUrl: signedUrl,
            signerName,
            signerEmail: user.email,
            signingReason,
            signingTime,
            signatureId: signatureIdHash,
            version: signature.version,
        };
    }
}
