import { Expose } from 'class-transformer';

export class PvProcessConfigResponseDto {
    /**
     * Pharmacovigilance process configuration ID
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
     * Contact ID for pharmacovigilance notifications
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @Expose()
    pvNotificationContactId?: string;

    /**
     * Contact ID for periodic safety update reports (PSUR)
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @Expose()
    psurContactId?: string;

    /**
     * Contact ID for risk management plan (RMP) updates
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @Expose()
    rmpContactId?: string;

    /**
     * Are adverse event forms standardized?
     * @example true
     */
    @Expose()
    standardizedAeFormRequired?: boolean;

    /**
     * Reference to adverse event reporting form
     * @example 'AE-FORM-2024-v2.1'
     */
    @Expose()
    aeFormReference?: string;

    /**
     * Reporting timeline for serious adverse events
     * @example '15 days'
     */
    @Expose()
    saeReportingTimeline?: string;

    /**
     * Reporting timeline for non-serious adverse events
     * @example '90 days'
     */
    @Expose()
    aeReportingTimeline?: string;

    /**
     * Is automatic safety data exchange (ASDE) required?
     * @example false
     */
    @Expose()
    asdeRequired?: boolean;

    /**
     * Reference to pharmacovigilance system master file (PSMF)
     * @example 'PSMF-2024-001'
     */
    @Expose()
    psmfReference?: string;

    /**
     * Notes
     * @example 'Follow EU PV guidelines and local regulations'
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
