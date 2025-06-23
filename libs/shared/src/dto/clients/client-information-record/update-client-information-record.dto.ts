import { IsString, IsOptional, IsDateString, MaxLength } from 'class-validator';

export class UpdateClientInformationRecordDto {
    @IsOptional()
    @IsString()
    @MaxLength(50)
    documentNumber?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    clientName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    clientAddress?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    clientWebsite?: string;

    @IsOptional()
    @IsDateString()
    asOfDate?: string;

    @IsOptional()
    @IsString()
    servicesProvidedByQc?: string;

    @IsOptional()
    @IsString()
    generalOverviewNotes?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    qualityManualRef?: string;
} 