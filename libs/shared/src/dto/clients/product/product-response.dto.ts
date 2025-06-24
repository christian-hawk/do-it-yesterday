import { Expose, Type } from 'class-transformer';

export class ProductResponseDto {
    /**
     * Unique identifier for the product
     * @example 'a1b2c3d4-e5f6-7890-1234-567890abcdef'
     */
    @Expose()
    id: string;

    /**
     * Official name of the product
     * @example 'MediProduct'
     */
    @Expose()
    productName: string;

    /**
     * Alternate name or research code for the product
     * @example 'MPD-123'
     */
    @Expose()
    alternateName: string;

    /**
     * Marketing Authorization Holder organization ID
     * @example 'a1b2c3d4-e5f6-7890-1234-567890abcdef'
     */
    @Expose()
    mahOrganizationId: string;

    /**
     * Notes on product discontinuation or status
     * @example 'Product discontinued as of Q2 2024 due to regulatory changes'
     */
    @Expose()
    discontinuationNotes: string;

    /**
     * Notes on Health Canada approval and launch dates
     * @example 'HC approval received March 2023, launched May 2023'
     */
    @Expose()
    approvalLaunchNotes: string;

    /**
     * Timestamp when the record was created
     * @example '2024-01-15T10:30:00.000Z'
     */
    @Expose()
    @Type(() => Date)
    createdAt: Date;

    /**
     * Timestamp when the record was last updated
     * @example '2024-01-15T15:45:00.000Z'
     */
    @Expose()
    @Type(() => Date)
    updatedAt: Date;
} 