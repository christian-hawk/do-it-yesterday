import { IsString, IsOptional, IsBoolean, IsUUID, MaxLength } from 'class-validator';

export class CreateAnnualActivitiesConfigRequestDto {
    /**
     * Whether Annual Product Review (APR) is required
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    aprRequired?: boolean;

    /**
     * Contact ID for the APR coordinator
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    aprCoordinatorContactId?: string;

    /**
     * Reporting period for Annual Product Review
     * @example 'Annually'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    aprReportingPeriod?: string;

    /**
     * Whether self-inspection is required
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    selfInspectionRequired?: boolean;

    /**
     * Contact ID for the self-inspection coordinator
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @IsOptional()
    @IsUUID()
    selfInspectionCoordinatorContactId?: string;

    /**
     * Frequency of self-inspections
     * @example 'Quarterly'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    selfInspectionFrequency?: string;

    /**
     * Whether QA review is required
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    qaReviewRequired?: boolean;

    /**
     * Contact ID for the QA review coordinator
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @IsOptional()
    @IsUUID()
    qaReviewCoordinatorContactId?: string;

    /**
     * Frequency of QA reviews
     * @example 'Annually'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    qaReviewFrequency?: string;

    /**
     * Whether annual report to Health Canada is required
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    annualReportHcRequired?: boolean;

    /**
     * Contact ID for Health Canada annual report
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @IsOptional()
    @IsUUID()
    hcAnnualReportContactId?: string;

    /**
     * Requirements for Health Canada annual report
     * @example 'Submit by March 31st each year'
     */
    @IsOptional()
    @IsString()
    hcAnnualReportRequirements?: string;

    /**
     * Additional notes about annual activities configuration
     * @example 'Client follows standard APR schedule'
     */
    @IsOptional()
    @IsString()
    notes?: string;
} 