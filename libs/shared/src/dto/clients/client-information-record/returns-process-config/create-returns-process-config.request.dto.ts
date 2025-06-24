import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateReturnsProcessConfigRequestDto {
    /**
     * Warehouse detail ID reference
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    warehouseDetailId?: string;

    /**
     * No return policy for sterile products?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    noReturnPolicyForSterile?: boolean;

    /**
     * Allow return to stock?
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    allowReturnToStock?: boolean;

    /**
     * Returns form used reference
     * @example 'RETURN-FORM-2024-v1.1'
     */
    @IsOptional()
    @IsString()
    returnsFormUsedRef?: string;

    /**
     * Notes
     * @example 'Follow client return policy document'
     */
    @IsOptional()
    @IsString()
    notes?: string;
}
