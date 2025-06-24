import { Expose, Type } from 'class-transformer';

export class AnnualActivitiesConfigResponseDto {
    /**
     * Unique identifier for the annual activities configuration
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @Expose()
    id: string;

    /**
     * Reference to the client information record
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @Expose()
    clientInformationRecordId: string;

    /**
     * Whether Annual Product Review (APR) is required
     * @example true
     */
    @Expose()
    aprRequired: boolean;

    /**
     * Contact ID for the APR coordinator
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @Expose()
    aprCoordinatorContactId: string;

    /**
     * Reporting period for Annual Product Review
     * @example 'Annually'
     */
    @Expose()
    aprReportingPeriod: string;

    /**
     * Whether self-inspection is required
     * @example true
     */
    @Expose()
    selfInspectionRequired: boolean;

    /**
     * Contact ID for the self-inspection coordinator
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @Expose()
    selfInspectionCoordinatorContactId: string;

    /**
     * Frequency of self-inspections
     * @example 'Quarterly'
     */
    @Expose()
    selfInspectionFrequency: string;

    /**
     * Whether QA review is required
     * @example true
     */
    @Expose()
    qaReviewRequired: boolean;

    /**
     * Contact ID for the QA review coordinator
     * @example '123e4567-e89b-12d3-a456-426614174004'
     */
    @Expose()
    qaReviewCoordinatorContactId: string;

    /**
     * Frequency of QA reviews
     * @example 'Annually'
     */
    @Expose()
    qaReviewFrequency: string;

    /**
     * Whether annual report to Health Canada is required
     * @example true
     */
    @Expose()
    annualReportHcRequired: boolean;

    /**
     * Contact ID for Health Canada annual report
     * @example '123e4567-e89b-12d3-a456-426614174005'
     */
    @Expose()
    hcAnnualReportContactId: string;

    /**
     * Requirements for Health Canada annual report
     * @example 'Submit by March 31st each year'
     */
    @Expose()
    hcAnnualReportRequirements: string;

    /**
     * Additional notes about annual activities configuration
     * @example 'Client follows standard APR schedule'
     */
    @Expose()
    notes: string;

    /**
     * Timestamp when the record was created
     * @example '2024-01-15T10:30:00.000Z'
     */
    @Expose()
    @Type(() => Date)
    createdAt: Date;

    /**
     * Timestamp when the record was last updated
     * @example '2024-01-15T15:45:00.000Z'
     */
    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 