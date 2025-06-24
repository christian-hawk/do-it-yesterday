import { IsBoolean, IsOptional, IsString, IsUUID, IsNumber } from 'class-validator';

export class CreateHcLotReleaseConfigRequestDto {
    /**
     * Product ID reference
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsUUID()
    productId: string;

    /**
     * Who submits (Q&C, MAH, Client, Other)
     * @example 'Q&C'
     */
    @IsOptional()
    @IsString()
    submittedBy?: string;

    /**
     * Email for HC submission
     * @example 'cerb.lot_release@hc-sc.gc.ca'
     */
    @IsOptional()
    @IsString()
    submissionEmailTo?: string;

    /**
     * Can override lot release
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    canOverrideLotRelease?: boolean;

    /**
     * Product can ship
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    productCanShip?: boolean;

    /**
     * Days lot not shippable
     * @example 90
     */
    @IsOptional()
    @IsNumber()
    daysLotNotShippable?: number;

    /**
     * Notes for disposition
     * @example 'QC Review Required'
     */
    @IsOptional()
    @IsString()
    notesForDisposition?: string;

    /**
     * Notes on the process
     * @example 'Additional HC submission notes'
     */
    @IsOptional()
    @IsString()
    notes?: string;
} 