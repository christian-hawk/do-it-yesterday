import { IsNotEmpty, IsString, IsOptional, MaxLength } from 'class-validator';

export class CreateWarehouseDetailsDto {
    @IsNotEmpty()
    @IsString()
    clientInformationRecordId: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    warehouseName: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    warehouseAddress?: string;

    @IsNotEmpty()
    @IsString()
    storageType: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    tempMonitoringVendor?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    tempMonitoringReportFrequency?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    sanitationPerformedBy?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    sanitationSelfInspectionFreq?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    pestControlVendor?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    pestControlSelfInspectionFreq?: string;

    @IsOptional()
    @IsString()
    notes?: string;
} 