import { Expose, Type } from 'class-transformer';
import { GeneralOverviewResponseDto } from './general-overview.response.dto';
import { LicensableActivityResponseDto } from './licensable-activity.response.dto';
import { ServicesProvidedType, StorageType } from '../../../enums';

export class DocumentApprovalResponseDto {
    @Expose()
    id: string;

    @Expose()
    clientInformationRecordId: string;

    @Expose()
    signedBy?: string;

    @Expose()
    signerName?: string;

    @Expose()
    signingReason?: string;

    @Expose()
    @Type(() => Date)
    signingTime?: Date;

    @Expose()
    signatureHash?: string;

    @Expose()
    @Type(() => Date)
    createdAt: Date;

    @Expose()
    @Type(() => Date)
    updatedAt: Date;
}

export class ClientInformationRecordResponseDto {
    /**
     * Unique identifier for the client information record
     * @example 'a1b2c3d4-e5f6-7890-1234-567890abcdef'
     */
    @Expose()
    id: string;

    /**
     * Document identifier for the client information record
     * @example 'QR-043-5'
     */
    @Expose()
    documentNumber: string;

    /**
     * Name of the client organization
     * @example 'ACME Pharmaceuticals Canada Inc.'
     */
    @Expose()
    clientName: string;

    /**
     * Physical address of the client organization
     * @example '123 Business Parkway, Suite 400, Toronto'
     */
    @Expose()
    clientAddress: string;

    /**
     * Website URL of the client organization
     * @example 'www.acmepharma.com/canada/'
     */
    @Expose()
    clientWebsite: string;

    /**
     * Effective date of this client information record
     * @example '2024-01-15T00:00:00.000Z'
     */
    @Expose()
    @Type(() => Date)
    asOfDate: Date;

    /**
     * Type of service provided by Q&C Services to this client
     * @example 'QCO_SERVICES'
     */
    @Expose()
    servicesProvidedByQc: ServicesProvidedType;

    /**
     * General notes from overview section
     * @example 'Q&C SOPs & systems are used for all quality activities including disposition, complaint handling, and pharmacovigilance.'
     */
    @Expose()
    generalOverviewNotes: string;

    /**
     * Reference to Client Quality Manual document
     * @example 'QM-DOC-12345'
     */
    @Expose()
    qualityManualRef: string;

    /**
     * Product storage type from General Overview section
     * @example 'THIRD_PARTY_WAREHOUSE'
     */
    @Expose()
    productStorageType: StorageType;

    /**
     * Brand Manager information for the client
     * @example 'N/A'
     */
    @Expose()
    brandManager: string;

    /**
     * Whether document control should be sent to client
     * @example true
     */
    @Expose()
    documentControlToClient: boolean;

    /**
     * Method of document delivery to client
     * @example 'Hard Copy'
     */
    @Expose()
    documentDeliveryMethod: string;

    /**
     * Contact email for document control purposes
     * @example 'contact@example.com'
     */
    @Expose()
    documentControlContactEmail: string;

    /**
     * Method of training delivery to client
     * @example 'Electronically'
     */
    @Expose()
    trainingDeliveryMethod: string;

    /**
     * Who sends or arranges the training
     * @example 'QCO'
     */
    @Expose()
    trainingArrangedBy: string;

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

    /**
     * General overview items selected for this client
     */
    @Expose()
    @Type(() => GeneralOverviewResponseDto)
    generalOverview?: GeneralOverviewResponseDto[];

    /**
     * Licensable activities selected for this client
     */
    @Expose()
    @Type(() => LicensableActivityResponseDto)
    licensableActivities?: LicensableActivityResponseDto[];
} 