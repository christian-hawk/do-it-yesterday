import { Expose, Type } from 'class-transformer';

export class AnnualActivitiesConfigResponseDto {
    @Expose()
    id: string;

    @Expose()
    clientInformationRecordId: string;

    @Expose()
    aprRequired: boolean;

    @Expose()
    aprCoordinatorContactId: string;

    @Expose()
    aprReportingPeriod: string;

    @Expose()
    selfInspectionRequired: boolean;

    @Expose()
    selfInspectionCoordinatorContactId: string;

    @Expose()
    selfInspectionFrequency: string;

    @Expose()
    qaReviewRequired: boolean;

    @Expose()
    qaReviewCoordinatorContactId: string;

    @Expose()
    qaReviewFrequency: string;

    @Expose()
    annualReportHcRequired: boolean;

    @Expose()
    hcAnnualReportContactId: string;

    @Expose()
    hcAnnualReportRequirements: string;

    @Expose()
    notes: string;

    @Expose()
    @Type(() => Date)
    createdAt: Date;

    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 