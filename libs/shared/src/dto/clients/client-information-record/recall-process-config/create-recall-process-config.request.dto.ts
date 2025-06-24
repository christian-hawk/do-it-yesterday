import { IsString, IsOptional, IsUUID } from 'class-validator';

export class CreateRecallProcessConfigRequestDto {
    /**
     * Emergency Contact 1 ID
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    emergencyContact1Id?: string;

    /**
     * Emergency Contact 2 ID
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @IsOptional()
    @IsUUID()
    emergencyContact2Id?: string;

    /**
     * Reporting to HC Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @IsOptional()
    @IsUUID()
    reportingToHcContactId?: string;

    /**
     * Follow-up to HC Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @IsOptional()
    @IsUUID()
    followUpToHcContactId?: string;

    /**
     * Notes
     * @example 'Emergency recall procedures'
     */
    @IsOptional()
    @IsString()
    notes?: string;
} 