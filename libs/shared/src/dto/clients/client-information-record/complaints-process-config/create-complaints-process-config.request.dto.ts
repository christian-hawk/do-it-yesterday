import { IsString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class CreateComplaintsProcessConfigRequestDto {
    /**
     * Whether QCO is the responsible party for complaints
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    qcoIsResponsibleParty?: boolean;

    /**
     * Phone number for intake reports
     * @example '+1-800-555-0123'
     */
    @IsOptional()
    @IsString()
    @MaxLength(50)
    intakeReportPhone?: string;

    /**
     * Whether reconciliation is required for complaints
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    reconciliationRequired?: boolean;

    /**
     * Source of investigation reports
     * @example 'Client QA Department'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    investigationReportFrom?: string;

    /**
     * Additional notes about complaints process configuration
     * @example 'Follow SOP-COMP-001 for complaint handling'
     */
    @IsOptional()
    @IsString()
    notes?: string;
} 