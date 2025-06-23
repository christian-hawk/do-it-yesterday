import { Expose, Type } from 'class-transformer';
import { OrganizationType } from '../../../enums/clients';

export class OrganizationResponseDto {
    @Expose()
    id: string;

    @Expose()
    organizationName: string;

    @Expose()
    address: string;

    @Expose()
    organizationType: OrganizationType;

    @Expose()
    delNumber: string;

    @Expose()
    nhpSiteLicence: string;

    @Expose()
    mdelNumber: string;

    @Expose()
    dealersLicence: string;

    @Expose()
    notes: string;

    @Expose()
    clientRecordId: string;

    @Expose()
    @Type(() => Date)
    createdAt: Date;

    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 