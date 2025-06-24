import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateMandatoryProblemReportingConfigRequestDto {
    /**
     * Product ID reference
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    productId?: string;

    /**
     * QCO Contact ID for regulatory compliance
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @IsOptional()
    @IsUUID()
    qcoContactId?: string;

    /**
     * Client regulatory contact ID
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @IsOptional()
    @IsUUID()
    clientRegulatoryContactId?: string;

    /**
     * Quality Person (QP) contact ID
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @IsOptional()
    @IsUUID()
    qpContactId?: string;

    /**
     * Reporting timeline in days
     * @example 15
     */
    @IsOptional()
    @IsString()
    reportingTimelineDays?: string;

    /**
     * Is incident investigation required?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    incidentInvestigationRequired?: boolean;

    /**
     * CAPA (Corrective and Preventive Action) required?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    capaRequired?: boolean;

    /**
     * Regulatory notification required?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    regulatoryNotificationRequired?: boolean;

    /**
     * Customer notification required?
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    customerNotificationRequired?: boolean;

    /**
     * Reference to mandatory reporting form
     * @example 'MDR-FORM-2024-v1.2'
     */
    @IsOptional()
    @IsString()
    reportingFormReference?: string;

    /**
     * Applicable regulatory standards
     * @example 'ISO 13485, 21 CFR 820'
     */
    @IsOptional()
    @IsString()
    applicableStandards?: string;

    /**
     * Notes
     * @example 'Follow FDA MDR requirements and ISO 14971 risk management'
     */
    @IsOptional()
    @IsString()
    notes?: string;
}
