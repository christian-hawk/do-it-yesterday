import { IsBoolean, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateDispositionProcessConfigRequestDto {
    /**
     * Product ID reference
     * @example '123e4567-e89b-12d3-a456-426614174000'
     */
    @IsOptional()
    @IsUUID()
    productId?: string;

    /**
     * QA Doc Package Provider Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174001'
     */
    @IsOptional()
    @IsUUID()
    qaDocPackageProviderContactId?: string;

    /**
     * Receiving Docs Provider Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174002'
     */
    @IsOptional()
    @IsUUID()
    receivingDocsProviderContactId?: string;

    /**
     * Temp Data Logger Contact ID
     * @example '123e4567-e89b-12d3-a456-426614174003'
     */
    @IsOptional()
    @IsUUID()
    tempDataLoggerContactId?: string;

    /**
     * Requires client action plan
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    requiresClientActionPlan?: boolean;

    /**
     * Requires QCO disposition
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    requiresQcoDisposition?: boolean;

    /**
     * Requires client disposition
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    requiresClientDisposition?: boolean;

    /**
     * Is sampling required?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    samplingRequired?: boolean;

    /**
     * Notes related to sampling
     * @example 'Sampling notes'
     */
    @IsOptional()
    @IsString()
    samplingNotes?: string;

    /**
     * Is packaging inspection performed by Q&C?
     * @example true
     */
    @IsOptional()
    @IsBoolean()
    packagingInspectionByQnc?: boolean;

    /**
     * Does test sample require datalogger?
     * @example false
     */
    @IsOptional()
    @IsBoolean()
    testSampleRequiresDatalogger?: boolean;

    /**
     * Email for sample requests
     * @example 'samples@example.com'
     */
    @IsOptional()
    @IsString()
    sampleRequestEmailTo?: string;

    /**
     * CC emails for sample requests
     * @example 'cc1@example.com, cc2@example.com'
     */
    @IsOptional()
    @IsString()
    sampleRequestEmailCc?: string;

    /**
     * Subject line format
     * @example 'Release Notification: {ProductName}'
     */
    @IsOptional()
    @IsString()
    releaseNotificationFormat?: string;

    /**
     * Email for approvals
     * @example 'approval@example.com'
     */
    @IsOptional()
    @IsString()
    approvalEmailTo?: string;

    /**
     * CC emails for approvals
     * @example 'cc1@example.com, cc2@example.com'
     */
    @IsOptional()
    @IsString()
    approvalEmailCc?: string;

    /**
     * Notes on disposition/assessment process
     * @example 'General assessment notes'
     */
    @IsOptional()
    @IsString()
    assessmentNotes?: string;

    /**
     * Notes
     * @example 'Follow SOP-123'
     */
    @IsOptional()
    @IsString()
    notes?: string;
}
