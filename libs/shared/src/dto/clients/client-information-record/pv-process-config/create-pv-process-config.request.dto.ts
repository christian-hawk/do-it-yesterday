import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreatePvProcessConfigRequestDto {
    /**
     * Contact ID for pharmacovigilance notifications
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    pvNotificationContactId?: string;

    /**
     * Contact ID for periodic safety update reports (PSUR)
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @IsOptional()
    @IsUUID()
    psurContactId?: string;

    /**
     * Contact ID for risk management plan (RMP) updates
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @IsOptional()
    @IsUUID()
    rmpContactId?: string;

    /**
     * Are adverse event forms standardized?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    standardizedAeFormRequired?: boolean;

    /**
     * Reference to adverse event reporting form
     * @example 'AE-FORM-2024-v2.1'
     */
    @IsOptional()
    @IsString()
    aeFormReference?: string;

    /**
     * Reporting timeline for serious adverse events
     * @example '15 days'
     */
    @IsOptional()
    @IsString()
    saeReportingTimeline?: string;

    /**
     * Reporting timeline for non-serious adverse events
     * @example '90 days'
     */
    @IsOptional()
    @IsString()
    aeReportingTimeline?: string;

    /**
     * Is automatic safety data exchange (ASDE) required?
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    asdeRequired?: boolean;

    /**
     * Reference to pharmacovigilance system master file (PSMF)
     * @example 'PSMF-2024-001'
     */
    @IsOptional()
    @IsString()
    psmfReference?: string;

    /**
     * Notes
     * @example 'Follow EU PV guidelines and local regulations'
     */
    @IsOptional()
    @IsString()
    notes?: string;
}
