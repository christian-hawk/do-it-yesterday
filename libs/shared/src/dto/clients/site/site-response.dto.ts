import { Expose, Type } from 'class-transformer';

export class SiteResponseDto {
    @Expose()
    id: string;

    @Expose()
    siteName: string;

    @Expose()
    address: string;

    @Expose()
    country: string;

    @Expose()
    hasDel: boolean;

    @Expose()
    hasNhpSiteLicence: boolean;

    @Expose()
    hasMdel: boolean;

    @Expose()
    isMra: boolean;

    @Expose()
    notes: string;

    @Expose()
    @Type(() => Date)
    createdAt: Date;

    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 