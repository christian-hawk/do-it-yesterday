import { IsBoolean, IsOptional, IsString, IsUUID, IsIn } from 'class-validator';

export class CreateShippingProcessConfigRequestDto {
    /**
     * Warehouse detail ID - link to warehouse
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    warehouseDetailId?: string;

    /**
     * Product ID - link to product this config applies to
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    productId?: string;

    /**
     * Shipping direction (INBOUND or OUTBOUND)
     * @example 'INBOUND'
     */
    @IsString()
    shippingDirection: string;

    /**
     * Shipping couriers used
     * @example 'Lynden Logistics'
     */
    @IsOptional()
    @IsString()
    shippingCouriers?: string;

    /**
     * Client Logistics Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    clientLogisticsContactId?: string;

    /**
     * Shipment notification email
     * @example 'derry.ofarrell@jazzpharma.com'
     */
    @IsOptional()
    @IsString()
    shipmentNotificationEmail?: string;

    /**
     * Advance notification requirements
     * @example 'Standard advance notification required'
     */
    @IsOptional()
    @IsString()
    advanceNotificationReq?: string;

    /**
     * Delivery schedule restrictions
     * @example 'Monday-Friday business hours'
     */
    @IsOptional()
    @IsString()
    deliveryScheduleRestrictions?: string;

    /**
     * Special handling instructions
     * @example 'Follow cold chain requirements for temperature-sensitive products'
     */
    @IsOptional()
    @IsString()
    specialHandlingInstructions?: string;

    /**
     * Notes
     * @example 'Jazz logistics managed through Lynden'
     */
    @IsOptional()
    @IsString()
    notes?: string;

    /**
     * Is controlled temperature shipping used?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    controlledTempShippingUsed?: boolean;

    /**
     * Type of container/vehicle (e.g. Topa Thermal, CSafe RKN, Credo Cubes)
     * @example 'Topa Thermal containers, CSafe RKN units'
     */
    @IsOptional()
    @IsString()
    containerOrVehicleType?: string;

    /**
     * Are temperature data loggers used?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    tempDataLoggersUsed?: boolean;

    /**
     * Type of logger (e.g. LIBERO CB, Sensitech)
     * @example 'LIBERO CB'
     */
    @IsOptional()
    @IsString()
    loggerType?: string;

    /**
     * Logger location (Internal, External for inbound)
     * @example 'Internal'
     */
    @IsOptional()
    @IsString()
    @IsIn(['Internal', 'External'])
    loggerLocation?: string;

    /**
     * Is heated service required?
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    heatedServiceRequired?: boolean;

    /**
     * Date range for heated service
     * @example 'December-February'
     */
    @IsOptional()
    @IsString()
    heatedServiceDateRange?: string;

    /**
     * Protect from freezing required (for Outbound)
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    protectFromFreezingRequired?: boolean;

    /**
     * Transportation provider name (e.g., DHL Global Forwarding, FedEx Custom Critical, ATS)
     * @example 'DHL Global Forwarding'
     */
    @IsOptional()
    @IsString()
    transportationProviderName?: string;
}
