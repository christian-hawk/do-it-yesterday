import { IsNotEmpty, IsString, IsOptional, IsBoolean, IsUUID, MaxLength } from 'class-validator';

export class CreateAnnualActivitiesConfigDto {
    @IsNotEmpty()
    @IsUUID()
    clientInformationRecordId: string;

    @IsOptional()
    @IsBoolean()
    aprRequired?: boolean;

    @IsOptional()
    @IsUUID()
    aprCoordinatorContactId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    aprReportingPeriod?: string;

    @IsOptional()
    @IsBoolean()
    selfInspectionRequired?: boolean;

    @IsOptional()
    @IsUUID()
    selfInspectionCoordinatorContactId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    selfInspectionFrequency?: string;

    @IsOptional()
    @IsBoolean()
    qaReviewRequired?: boolean;

    @IsOptional()
    @IsUUID()
    qaReviewCoordinatorContactId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    qaReviewFrequency?: string;

    @IsOptional()
    @IsBoolean()
    annualReportHcRequired?: boolean;

    @IsOptional()
    @IsUUID()
    hcAnnualReportContactId?: string;

    @IsOptional()
    @IsString()
    hcAnnualReportRequirements?: string;

    @IsOptional()
    @IsString()
    notes?: string;
} 