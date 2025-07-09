import { IsEmail, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreatePvProcessConfigRequestDto {
    /**
     * AE Assessment Organization ID
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    aeAssessmentOrganizationId?: string;

    /**
     * Email for AE reporting
     * @example 'ae.reports@example.com'
     */
    @IsOptional()
    @IsEmail()
    aeReportingEmail?: string;

    /**
     * PMS Organization ID
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @IsOptional()
    @IsUUID()
    pmsOrganizationId?: string;

    /**
     * Email for PMS activities
     * @example 'pms@example.com'
     */
    @IsOptional()
    @IsEmail()
    pmsEmail?: string;

    /**
     * Literature Search Organization ID
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @IsOptional()
    @IsUUID()
    literatureSearchOrganizationId?: string;

    /**
     * Notes on PV process
     * @example 'Q&C not involved for AE assessment'
     */
    @IsOptional()
    @IsString()
    notes?: string;
}
