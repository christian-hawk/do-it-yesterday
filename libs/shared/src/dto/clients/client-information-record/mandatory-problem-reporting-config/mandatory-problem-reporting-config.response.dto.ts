import { Expose } from 'class-transformer';

export class MandatoryProblemReportingConfigResponseDto {
    /**
     * Mandatory problem reporting configuration ID
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @Expose()
    id: string;

    /**
     * Client Information Record ID
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @Expose()
    clientInformationRecordId: string;

    /**
     * Product ID reference
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @Expose()
    productId?: string;

    /**
     * QCO Contact ID for regulatory compliance
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @Expose()
    qcoContactId?: string;

    /**
     * Client regulatory contact ID
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @Expose()
    clientRegulatoryContactId?: string;

    /**
     * Quality Person (QP) contact ID
     * @example '123e4567-e89b-12d3-a456-426614174004'
     */
    @Expose()
    qpContactId?: string;

    /**
     * Reporting timeline in days
     * @example '15'
     */
    @Expose()
    reportingTimelineDays?: string;

    /**
     * Is incident investigation required?
     * @example true
     */
    @Expose()
    incidentInvestigationRequired?: boolean;

    /**
     * CAPA (Corrective and Preventive Action) required?
     * @example true
     */
    @Expose()
    capaRequired?: boolean;

    /**
     * Regulatory notification required?
     * @example true
     */
    @Expose()
    regulatoryNotificationRequired?: boolean;

    /**
     * Customer notification required?
     * @example false
     */
    @Expose()
    customerNotificationRequired?: boolean;

    /**
     * Reference to mandatory reporting form
     * @example 'MDR-FORM-2024-v1.2'
     */
    @Expose()
    reportingFormReference?: string;

    /**
     * Applicable regulatory standards
     * @example 'ISO 13485, 21 CFR 820'
     */
    @Expose()
    applicableStandards?: string;

    /**
     * Notes
     * @example 'Follow FDA MDR requirements and ISO 14971 risk management'
     */
    @Expose()
    notes?: string;

    /**
     * Creation timestamp
     * @example '2024-01-15T10:30:00Z'
     */
    @Expose()
    createdAt: Date;

    /**
     * Last update timestamp
     * @example '2024-01-15T10:30:00Z'
     */
    @Expose()
    updatedAt: Date;
}
