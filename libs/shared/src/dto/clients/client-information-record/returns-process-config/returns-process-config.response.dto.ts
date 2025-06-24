import { Expose } from 'class-transformer';

export class ReturnsProcessConfigResponseDto {
    /**
     * Returns process configuration ID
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
     * Warehouse detail ID reference
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @Expose()
    warehouseDetailId?: string;

    /**
     * No return policy for sterile products?
     * @example true
     */
    @Expose()
    noReturnPolicyForSterile?: boolean;

    /**
     * Allow return to stock?
     * @example false
     */
    @Expose()
    allowReturnToStock?: boolean;

    /**
     * Returns form used reference
     * @example 'RETURN-FORM-2024-v1.1'
     */
    @Expose()
    returnsFormUsedRef?: string;

    /**
     * Notes
     * @example 'Follow client return policy document'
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
