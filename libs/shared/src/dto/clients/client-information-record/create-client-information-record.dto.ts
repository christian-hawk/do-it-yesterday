import { IsNotEmpty, IsString, IsOptional, IsDateString, MaxLength } from 'class-validator';

export class CreateClientInformationRecordDto {
    @IsNotEmpty()
    @IsString()
    @MaxLength(50)
    documentNumber: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    clientName: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    clientAddress?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    clientWebsite?: string;

    @IsNotEmpty()
    @IsDateString()
    asOfDate: string;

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