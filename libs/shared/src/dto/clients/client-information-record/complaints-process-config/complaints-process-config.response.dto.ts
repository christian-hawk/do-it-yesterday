import { Expose, Type } from 'class-transformer';

export class ComplaintsProcessConfigResponseDto {
    /**
     * Unique identifier for the complaints process configuration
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
     * Whether QCO is the responsible party for complaints
     * @example true
     */
    @Expose()
    qcoIsResponsibleParty: boolean;

    /**
     * Phone number for intake reports
     * @example '+1-800-555-0123'
     */
    @Expose()
    intakeReportPhone: string;

    /**
     * Whether reconciliation is required for complaints
     * @example true
     */
    @Expose()
    reconciliationRequired: boolean;

    /**
     * Source of investigation reports
     * @example 'Client QA Department'
     */
    @Expose()
    investigationReportFrom: string;

    /**
     * Additional notes about complaints process configuration
     * @example 'Follow SOP-COMP-001 for complaint handling'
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
