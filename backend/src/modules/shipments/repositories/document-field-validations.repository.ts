import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { DocumentFieldValidationEntity } from '../entities/document-field-validation.entity';
import { ValidationSeverity } from '../interfaces/validation.interface';

/**
 * Repository for document field validations
 * Handles storage and retrieval of validation results
 */
@Injectable()
export class DocumentFieldValidationsRepository extends Repository<DocumentFieldValidationEntity> {
    constructor(private dataSource: DataSource) {
        super(DocumentFieldValidationEntity, dataSource.createEntityManager());
    }

    /**
     * Get all validations for a document
     */
    async findByDocumentId(documentId: string): Promise<DocumentFieldValidationEntity[]> {
        return this.find({
            where: { documentId },
            order: { validatedAt: 'DESC' },
        });
    }

    /**
     * Get validations for a shipment (across all documents)
     */
    async findByShipmentId(shipmentId: string): Promise<DocumentFieldValidationEntity[]> {
        return this.createQueryBuilder('validation')
            .innerJoin('validation.document', 'document')
            .where('document.shipmentId = :shipmentId', { shipmentId })
            .orderBy('validation.validatedAt', 'DESC')
            .getMany();
    }

    /**
     * Get validation counts by severity for a document
     */
    async getValidationCountsByDocument(documentId: string): Promise<{
        total: number;
        errors: number;
        warnings: number;
        info: number;
        passed: number;
        failed: number;
    }> {
        const validations = await this.findByDocumentId(documentId);

        return {
            total: validations.length,
            errors: validations.filter((v) => v.severity === 'error').length,
            warnings: validations.filter((v) => v.severity === 'warning').length,
            info: validations.filter((v) => v.severity === 'info').length,
            passed: validations.filter((v) => v.isValid).length,
            failed: validations.filter((v) => !v.isValid).length,
        };
    }

    /**
     * Get validation counts for entire shipment
     */
    async getValidationCountsByShipment(shipmentId: string): Promise<{
        total: number;
        errors: number;
        warnings: number;
        info: number;
        passed: number;
        failed: number;
    }> {
        const validations = await this.findByShipmentId(shipmentId);

        return {
            total: validations.length,
            errors: validations.filter((v) => v.severity === 'error').length,
            warnings: validations.filter((v) => v.severity === 'warning').length,
            info: validations.filter((v) => v.severity === 'info').length,
            passed: validations.filter((v) => v.isValid).length,
            failed: validations.filter((v) => !v.isValid).length,
        };
    }

    /**
     * Delete all validations for a document (for re-validation)
     */
    async deleteByDocumentId(documentId: string): Promise<void> {
        await this.delete({ documentId });
    }

    /**
     * Get latest validation for a specific field
     */
    async findLatestByField(documentId: string, fieldKey: string): Promise<DocumentFieldValidationEntity | null> {
        return this.findOne({
            where: { documentId, fieldKey },
            order: { validatedAt: 'DESC' },
        });
    }

    /**
     * Check if document has any blocking errors
     */
    async hasBlockingErrors(documentId: string): Promise<boolean> {
        const count = await this.count({
            where: {
                documentId,
                severity: 'error',
                isValid: false,
            },
        });

        return count > 0;
    }

    /**
     * Check if shipment has any blocking errors
     */
    async shipmentHasBlockingErrors(shipmentId: string): Promise<boolean> {
        const result = await this.createQueryBuilder('validation')
            .innerJoin('validation.document', 'document')
            .where('document.shipmentId = :shipmentId', { shipmentId })
            .andWhere('validation.severity = :severity', { severity: 'error' })
            .andWhere('validation.isValid = :isValid', { isValid: false })
            .getCount();

        return result > 0;
    }
}
