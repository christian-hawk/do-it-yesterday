import { IsNotEmpty, IsString, IsOptional, IsDateString, MaxLength, IsBoolean } from 'class-validator';

export class CreateClientInformationRecordRequestDto {
    /**
     * Document identifier for the client information record
     * @example 'QR-043-5'
     */
    @IsNotEmpty()
    @IsString()
    @MaxLength(50)
    documentNumber: string;

    /**
     * Name of the client organization
     * @example 'ACME Pharmaceuticals Canada Inc.'
     */
    @IsNotEmpty()
    @IsString()
    @MaxLength(255)
    clientName: string;

    /**
     * Physical address of the client organization
     * @example '123 Business Parkway, Suite 400, Toronto'
     */
    @IsOptional()
    @IsString()
    @MaxLength(500)
    clientAddress?: string;

    /**
     * Website URL of the client organization
     * @example 'www.acmepharma.com/canada/'
     */
    @IsOptional()
    @IsString()
    @MaxLength(255)
    clientWebsite?: string;

    /**
     * Effective date of this client information record (ISO 8601 format)
     * @example '2024-01-15'
     */
    @IsNotEmpty()
    @IsDateString()
    asOfDate: string;

    /**
     * Type of service provided by Q&C Services to this client
     * @example 'Quality Control Officer (QCO) services'
     */
    @IsOptional()
    @IsString()
    servicesProvidedByQc?: string;

    /**
     * General notes from overview section
     * @example 'Long-standing client with complex regulatory requirements'
     */
    @IsOptional()
    @IsString()
    generalOverviewNotes?: string;

    /**
     * Reference to Client Quality Manual document
     * @example 'QM-DOC-12345'
     */
    @IsOptional()
    @IsString()
    @MaxLength(255)
    qualityManualRef?: string;

    /**
     * Brand Manager information for the client
     * @example 'N/A'
     */
    @IsOptional()
    @IsString()
    @MaxLength(255)
    brandManager?: string;

    /**
     * Whether document control should be sent to client
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    documentControlToClient?: boolean;

    /**
     * Method of document delivery to client
     * @example 'Hard Copy'
     */
    @IsOptional()
    @IsString()
    @MaxLength(50)
    documentDeliveryMethod?: string;

    /**
     * Contact email for document control purposes
     * @example 'contact@example.com'
     */
    @IsOptional()
    @IsString()
    @MaxLength(255)
    documentControlContactEmail?: string;

    /**
     * Method of training delivery to client
     * @example 'Electronically'
     */
    @IsOptional()
    @IsString()
    @MaxLength(100)
    trainingDeliveryMethod?: string;

    /**
     * Who sends or arranges the training
     * @example 'QCO'
     */
    @IsOptional()
    @IsString()
    @MaxLength(255)
    trainingArrangedBy?: string;
} 