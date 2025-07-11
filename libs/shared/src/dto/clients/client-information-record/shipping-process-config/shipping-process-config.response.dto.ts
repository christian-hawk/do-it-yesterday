import { Expose } from 'class-transformer';

export class ShippingProcessConfigResponseDto {
    /**
     * Shipping process configuration ID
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
     * Shipping direction (INBOUND or OUTBOUND)
     * @example 'INBOUND'
     */
    @Expose()
    shippingDirection: string;

    /**
     * Shipping couriers used
     * @example 'Lynden Logistics'
     */
    @Expose()
    shippingCouriers?: string;

    /**
     * Client Logistics Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @Expose()
    clientLogisticsContactId?: string;

    /**
     * Shipment notification email
     * @example 'derry.ofarrell@jazzpharma.com'
     */
    @Expose()
    shipmentNotificationEmail?: string;

    /**
     * Advance notification requirements
     * @example 'Standard advance notification required'
     */
    @Expose()
    advanceNotificationReq?: string;

    /**
     * Delivery schedule restrictions
     * @example 'Monday-Friday business hours'
     */
    @Expose()
    deliveryScheduleRestrictions?: string;

    /**
     * Special handling instructions
     * @example 'Follow cold chain requirements for temperature-sensitive products'
     */
    @Expose()
    specialHandlingInstructions?: string;

    /**
     * Notes
     * @example 'Jazz logistics managed through Lynden'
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
     * @example '2024-01-15T14:45:00Z'
     */
    @Expose()
    updatedAt: Date;
}
