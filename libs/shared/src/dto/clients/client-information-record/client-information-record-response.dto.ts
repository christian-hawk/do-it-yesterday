import { Expose, Type } from 'class-transformer';

export class ClientInformationRecordResponseDto {
    @Expose()
    id: string;

    @Expose()
    documentNumber: string;

    @Expose()
    clientName: string;

    @Expose()
    clientAddress: string;

    @Expose()
    clientWebsite: string;

    @Expose()
    @Type(() => Date)
    asOfDate: Date;

    @Expose()
    servicesProvidedByQc: string;

    @Expose()
    generalOverviewNotes: string;

    @Expose()
    qualityManualRef: string;

    @Expose()
    @Type(() => Date)
    createdAt: Date;

    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 