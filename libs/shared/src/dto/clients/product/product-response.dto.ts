import { Expose, Type } from 'class-transformer';

export class ProductResponseDto {
    @Expose()
    id: string;

    @Expose()
    productName: string;

    @Expose()
    alternateName: string;

    @Expose()
    mahOrganizationId: string;

    @Expose()
    discontinuationNotes: string;

    @Expose()
    approvalLaunchNotes: string;

    @Expose()
    clientRecordId: string;

    @Expose()
    @Type(() => Date)
    createdAt: Date;

    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 