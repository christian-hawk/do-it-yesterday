import { IsString, IsOptional, IsBoolean, IsUUID, MaxLength, ValidateIf } from 'class-validator';

export class CreateComplaintsProcessConfigRequestDto {
    @IsOptional()
    @ValidateIf((o) => o.intakeReportOrganizationId !== '' && o.intakeReportOrganizationId != null)
    @IsUUID()
    intakeReportOrganizationId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    intakeReportEmail?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    intakeReportPhone?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    firstProvidedToEmail?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    qncReceivesFromEmail?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    qncSendsToEmail?: string;

    @IsOptional()
    @IsBoolean()
    reconciliationRequired?: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    reconciliationFrequency?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    investigationReportFrom?: string;

    @IsOptional()
    @IsString()
    notes?: string;
}
