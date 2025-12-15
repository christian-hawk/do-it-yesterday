import { Injectable, Logger } from '@nestjs/common';
import { ClientInformationRecordRepository } from '../repositories';
import { CirVersionChangeRepository } from '../repositories/cir-version-change.repository';
import { ChangeType, ChangeCategory, CirVersionChangeEntity } from '../entities';
import { EntityManager } from 'typeorm';
import { AuditLogService } from '@qc/modules/audit/services';
import { AuditAction, AuditOutcome } from '@qc/modules/audit/enums';
import { S3Service } from '@qc/modules/common/services/s3.service';

export interface VersionUpgradeDecision {
    upgradeMajor: boolean; // true = major version upgrade, false = minor version upgrade
}

export interface VersionInfo {
    versionMajor: number;
    versionMinor: number;
    versionString: string;
}

@Injectable()
export class CirVersioningService {
    private readonly logger = new Logger(CirVersioningService.name);

    constructor(
        private readonly clientInformationRecordRepository: ClientInformationRecordRepository,
        private readonly cirVersionChangeRepository: CirVersionChangeRepository,
        private readonly auditLogService: AuditLogService,
        private readonly s3Service: S3Service,
    ) { }

    /**
     * Check if a document number already exists and return version info
     */
    async checkDocumentNumberExists(documentNumber: string): Promise<{
        exists: boolean;
        latestVersion?: VersionInfo;
        clientRecordId?: string;
    }> {
        const existing = await this.clientInformationRecordRepository.findOne({
            where: {
                documentNumber
            },
        });

        if (!existing) {
            return { exists: false };
        }

        return {
            exists: true,
            latestVersion: {
                versionMajor: existing.versionMajor,
                versionMinor: existing.versionMinor,
                versionString: existing.versionString,
            },
            clientRecordId: existing.id,
        };
    }

    /**
     * Calculate next version based on upgrade decision
     * Minor resets to 0 and major increments when minor reaches 10
     */
    calculateNextVersion(currentVersion: VersionInfo, upgradeMajor: boolean): VersionInfo {
        if (upgradeMajor) {
            return {
                versionMajor: currentVersion.versionMajor + 1,
                versionMinor: 0,
                versionString: `${currentVersion.versionMajor + 1}.0`,
            };
        } else {
            let nextMajor = currentVersion.versionMajor;
            let nextMinor = currentVersion.versionMinor + 1;


            return {
                versionMajor: nextMajor,
                versionMinor: nextMinor,
                versionString: `${nextMajor}.${nextMinor}`,
            };
        }
    }

    /**
     * Create a new version of a CIR
     * This marks the old version as not latest and creates a new record with incremented version
     */
    async createNewVersion(
        previousRecordId: string,
        newData: any,
        upgradeMajor: boolean,
        userId: string,
        manager: EntityManager,
    ): Promise<string> {
        // Get previous version using raw query
        const previousRecords = await manager.query(
            `SELECT id, version_major, version_minor, version_string, document_number 
             FROM client_information_records 
             WHERE id = $1 AND deleted_at IS NULL`,
            [previousRecordId],
        );

        if (!previousRecords || previousRecords.length === 0) {
            throw new Error(`Previous CIR version not found: ${previousRecordId}`);
        }

        const previousRecord = previousRecords[0];

        // Calculate next version
        const nextVersion = this.calculateNextVersion(
            {
                versionMajor: previousRecord.version_major,
                versionMinor: previousRecord.version_minor,
                versionString: previousRecord.version_string,
            },
            upgradeMajor,
        );

        // Create new version record (will be handled by the main service)
        this.logger.log(
            `Creating new version ${nextVersion.versionString} for document ${previousRecord.document_number}`,
        );

        return previousRecordId; // Return for reference
    }

    /**
     * Track changes between two versions
     */
    async trackChanges(
        newRecordId: string,
        oldData: any,
        newData: any,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
        manager: EntityManager,
    ): Promise<void> {
        const changes: Partial<CirVersionChangeEntity>[] = [];

        // Track basic info changes
        this.trackBasicInfoChanges(changes, oldData, newData, newRecordId, versionMajor, versionMinor, userId);

        // Track general overview changes
        await this.trackArrayChanges(
            changes,
            oldData.generalOverview || [],
            newData.generalOverview || [],
            'generalOverview',
            'General Overview',
            ChangeCategory.GENERAL_OVERVIEW,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track licensable activities changes
        await this.trackArrayChanges(
            changes,
            oldData.licensableActivities || [],
            newData.licensableActivities || [],
            'licensableActivities',
            'Licensable Activities',
            ChangeCategory.LICENSABLE_ACTIVITIES,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track product storage changes
        await this.trackArrayChanges(
            changes,
            oldData.productStorageConfigs || [],
            newData.productStorageConfigs || [],
            'productStorageConfigs',
            'Product Storage',
            ChangeCategory.PRODUCT_STORAGE,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track organization changes
        await this.trackOrganizationChanges(
            changes,
            oldData.organizations || [],
            newData.organizations || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track product changes
        await this.trackProductChanges(
            changes,
            oldData.products || [],
            newData.products || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track contact changes
        await this.trackContactChanges(
            changes,
            oldData.contacts || [],
            newData.contacts || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track process config changes
        await this.trackProcessConfigChanges(
            changes,
            oldData.processConfigs || {},
            newData.processConfigs || {},
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track warehouse changes
        await this.trackWarehouseChanges(
            changes,
            oldData.warehouse,
            newData.warehouse,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track warehouse product management changes
        await this.trackWarehouseProductManagementChanges(
            changes,
            oldData.warehouseProductManagement,
            newData.warehouseProductManagement,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackDocumentChanges(
            changes,
            oldData.document,
            newData.document,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Save all changes
        if (changes.length > 0) {
            this.logger.log(`Saving ${changes.length} changes for version ${versionMajor}.${versionMinor}:`,
                changes.map(c => ({ fieldName: c.fieldName, fieldLabel: c.fieldLabel, changeType: c.changeType })));
            await manager.save('cir_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} changes for version ${versionMajor}.${versionMinor}`);

            // Create high-level audit log entry for compliance
            try {
                // Group changes by category for summary
                const categorySummary = changes.reduce((acc, change) => {
                    const category = change.changeCategory || ChangeCategory.OTHER;
                    acc[category] = (acc[category] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>);

                await this.auditLogService.logUserAction(
                    userId || '',
                    'client_information_record',
                    newRecordId,
                    AuditAction.CIR_VERSION_UPDATED,
                    AuditOutcome.SUCCESS,
                    {
                        versionMajor,
                        versionMinor,
                        versionString: `${versionMajor}.${versionMinor}`,
                        changeCount: changes.length,
                        categorySummary,
                        hasBasicInfoChanges: changes.some(c => c.changeCategory === ChangeCategory.BASIC_INFO),
                        hasProductChanges: changes.some(c => c.changeCategory === ChangeCategory.PRODUCTS),
                        hasOrganizationChanges: changes.some(c => c.changeCategory === ChangeCategory.ORGANIZATIONS),
                        hasContactChanges: changes.some(c => c.changeCategory === ChangeCategory.CONTACTS),
                        hasProcessConfigChanges: changes.some(c => c.changeCategory === ChangeCategory.PROCESS_CONFIG),
                    },
                );
                this.logger.log(`Audit log created for CIR version ${versionMajor}.${versionMinor}`);
            } catch (auditError) {
                // Log error but don't fail the version tracking
                this.logger.error(`Failed to create audit log for version ${versionMajor}.${versionMinor}`, auditError);
            }
        } else {
            this.logger.log(`No changes detected for version ${versionMajor}.${versionMinor}`);
        }
    }

    /**
     * Track basic field changes
     */
    private trackBasicInfoChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldData: any,
        newData: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): void {
        const fieldsToTrack = [
            { key: 'clientName', label: 'Client Name' },
            { key: 'clientAddress', label: 'Client Address' },
            { key: 'clientWebsite', label: 'Client Website' },
            { key: 'asOfDate', label: 'As Of Date' },
            { key: 'servicesProvidedByQc', label: 'Services Provided by Q&C' },
            { key: 'generalOverviewNotes', label: 'General Overview Notes' },
            { key: 'documentControlToClient', label: 'Document Control to Client' },
            { key: 'sopTrainingDeliveryElectronically', label: 'SOP Training Delivery Electronically' },
            { key: 'sopTrainingDeliveryOnsite', label: 'SOP Training Delivery Onsite' },
            { key: 'sopTrainingArrangeBy', label: 'SOP Training Arranged By' },
        ];

        for (const field of fieldsToTrack) {
            const oldValue = oldData[field.key];
            const newValue = newData[field.key];

            if (this.hasChanged(oldValue, newValue)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: oldValue === undefined || oldValue === null ? ChangeType.CREATED : ChangeType.UPDATED,
                    fieldName: field.key,
                    fieldLabel: field.label,
                    oldValue: this.serializeValue(oldValue) || undefined,
                    newValue: this.serializeValue(newValue) || undefined,
                    changeCategory: ChangeCategory.BASIC_INFO,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }
    }

    /**
     * Track array changes (for related entities)
     */
    private async trackArrayChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldArray: any[],
        newArray: any[],
        fieldName: string,
        fieldLabel: string,
        category: ChangeCategory,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Filter out null/undefined values and convert arrays to comparable format
        const oldFiltered = (oldArray || []).filter((item) => item != null);
        const newFiltered = (newArray || []).filter((item) => item != null);

        const oldSet = new Set(oldFiltered.map((item) => this.getArrayItemKey(item)));
        const newSet = new Set(newFiltered.map((item) => this.getArrayItemKey(item)));

        // Find added items
        for (const item of newFiltered) {
            const key = this.getArrayItemKey(item);
            if (!oldSet.has(key)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName,
                    fieldLabel,
                    oldValue: undefined,
                    newValue: this.serializeValue(item) || undefined,
                    changeCategory: category,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find removed items
        for (const item of oldFiltered) {
            const key = this.getArrayItemKey(item);
            if (!newSet.has(key)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName,
                    fieldLabel,
                    oldValue: this.serializeValue(item) || undefined,
                    newValue: undefined,
                    changeCategory: category,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }
    }

    /**
     * Track organization changes
     */
    private async trackOrganizationChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldOrganizations: any[],
        newOrganizations: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Create maps for easier comparison
        const oldOrgMap = new Map(oldOrganizations.map(org => [org.id, org]));
        const newOrgMap = new Map(newOrganizations.map(org => [org.id, org]));

        // Find added organizations
        for (const newOrg of newOrganizations) {
            if (!oldOrgMap.has(newOrg.id)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `organization_${newOrg.id}`,
                    fieldLabel: `Organization: ${newOrg.name}`,
                    oldValue: undefined,
                    newValue: `${newOrg.name} (${newOrg.type})`,
                    changeCategory: ChangeCategory.ORGANIZATIONS,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find removed organizations
        for (const oldOrg of oldOrganizations) {
            if (!newOrgMap.has(oldOrg.id)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `organization_${oldOrg.id}`,
                    fieldLabel: `Organization: ${oldOrg.name}`,
                    oldValue: `${oldOrg.name} (${oldOrg.type})`,
                    newValue: undefined,
                    changeCategory: ChangeCategory.ORGANIZATIONS,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find updated organizations (same ID but different details)
        for (const newOrg of newOrganizations) {
            const oldOrg = oldOrgMap.get(newOrg.id);
            if (oldOrg) {
                // Check if name or type changed
                if (oldOrg.name !== newOrg.name || oldOrg.type !== newOrg.type) {
                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `organization_${newOrg.id}`,
                        fieldLabel: `Organization: ${oldOrg.name}`,
                        oldValue: `${oldOrg.name} (${oldOrg.type})`,
                        newValue: `${newOrg.name} (${newOrg.type})`,
                        changeCategory: ChangeCategory.ORGANIZATIONS,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }

    /**
     * Track product changes
     */
    private async trackProductChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldProducts: any[],
        newProducts: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Create maps for easier comparison
        const oldProductMap = new Map(oldProducts.map(prod => [prod.id, prod]));
        const newProductMap = new Map(newProducts.map(prod => [prod.id, prod]));

        // Find added products
        for (const newProd of newProducts) {
            if (!oldProductMap.has(newProd.id)) {
                const displayValue = newProd.mahName
                    ? `${newProd.name} (MAH: ${newProd.mahName})`
                    : newProd.name;

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `product_${newProd.id}`,
                    fieldLabel: `Product: ${newProd.name}`,
                    oldValue: undefined,
                    newValue: displayValue,
                    changeCategory: ChangeCategory.PRODUCTS,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find removed products
        for (const oldProd of oldProducts) {
            if (!newProductMap.has(oldProd.id)) {
                const displayValue = oldProd.mahName
                    ? `${oldProd.name} (MAH: ${oldProd.mahName})`
                    : oldProd.name;

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `product_${oldProd.id}`,
                    fieldLabel: `Product: ${oldProd.name}`,
                    oldValue: displayValue,
                    newValue: undefined,
                    changeCategory: ChangeCategory.PRODUCTS,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find updated products (same ID but different details)
        for (const newProd of newProducts) {
            const oldProd = oldProductMap.get(newProd.id);
            if (oldProd) {
                // Check if name, alternate name, or MAH changed
                if (oldProd.name !== newProd.name ||
                    oldProd.alternateName !== newProd.alternateName ||
                    oldProd.mahOrganizationId !== newProd.mahOrganizationId) {

                    const oldDisplayValue = oldProd.mahName
                        ? `${oldProd.name} (MAH: ${oldProd.mahName})`
                        : oldProd.name;
                    const newDisplayValue = newProd.mahName
                        ? `${newProd.name} (MAH: ${newProd.mahName})`
                        : newProd.name;

                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `product_${newProd.id}`,
                        fieldLabel: `Product: ${oldProd.name}`,
                        oldValue: oldDisplayValue,
                        newValue: newDisplayValue,
                        changeCategory: ChangeCategory.PRODUCTS,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }

    /**
     * Track contact changes
     */
    private async trackContactChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldContacts: any[],
        newContacts: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Create maps for easier comparison
        const oldContactMap = new Map(oldContacts.map(contact => [contact.id, contact]));
        const newContactMap = new Map(newContacts.map(contact => [contact.id, contact]));

        // Find added contacts
        for (const newContact of newContacts) {
            if (!oldContactMap.has(newContact.id)) {
                const displayValue = newContact.roleDescription
                    ? `${newContact.fullName} (${newContact.roleDescription})`
                    : newContact.fullName;

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `contact_${newContact.id}`,
                    fieldLabel: `Contact: ${newContact.fullName}`,
                    oldValue: undefined,
                    newValue: displayValue,
                    changeCategory: ChangeCategory.CONTACTS,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find removed contacts
        for (const oldContact of oldContacts) {
            if (!newContactMap.has(oldContact.id)) {
                const displayValue = oldContact.roleDescription
                    ? `${oldContact.fullName} (${oldContact.roleDescription})`
                    : oldContact.fullName;

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `contact_${oldContact.id}`,
                    fieldLabel: `Contact: ${oldContact.fullName}`,
                    oldValue: displayValue,
                    newValue: undefined,
                    changeCategory: ChangeCategory.CONTACTS,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find updated contacts (same ID but different details)
        for (const newContact of newContacts) {
            const oldContact = oldContactMap.get(newContact.id);
            if (oldContact) {
                // Check if any contact details changed
                if (oldContact.fullName !== newContact.fullName ||
                    oldContact.positionTitle !== newContact.positionTitle ||
                    oldContact.email !== newContact.email ||
                    oldContact.phone !== newContact.phone ||
                    oldContact.roleDescription !== newContact.roleDescription) {

                    const oldDisplayValue = oldContact.roleDescription
                        ? `${oldContact.fullName} (${oldContact.roleDescription}) - ${oldContact.email || 'N/A'}`
                        : `${oldContact.fullName} - ${oldContact.email || 'N/A'}`;
                    const newDisplayValue = newContact.roleDescription
                        ? `${newContact.fullName} (${newContact.roleDescription}) - ${newContact.email || 'N/A'}`
                        : `${newContact.fullName} - ${newContact.email || 'N/A'}`;

                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `contact_${newContact.id}`,
                        fieldLabel: `Contact: ${oldContact.fullName}`,
                        oldValue: oldDisplayValue,
                        newValue: newDisplayValue,
                        changeCategory: ChangeCategory.CONTACTS,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }

    /**
     * Track process config changes
     */
    private async trackProcessConfigChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldConfigs: any,
        newConfigs: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Define fields to track for each config type
        const configFieldMappings = {
            disposition: [
                { key: 'product_id', label: 'Product' },
                { key: 'qa_doc_package_provider_contact_id', label: 'QA Doc Package Provider Contact' },
                { key: 'receiving_docs_provider_contact_id', label: 'Receiving Docs Provider Contact' },
                { key: 'temp_data_logger_contact_id', label: 'Temp Data Logger Contact' },
                { key: 'sampling_required', label: 'Sampling Required' },
                { key: 'sampling_notes', label: 'Sampling Notes' },
                { key: 'packaging_inspection_by_qnc', label: 'Packaging Inspection by Q&C' },
                { key: 'packaging_inspection_by_qnc_comments', label: 'Packaging Inspection Comments' },
                { key: 'test_sample_requires_datalogger', label: 'Test Sample Requires Datalogger' },
                { key: 'test_sample_requires_datalogger_comments', label: 'Test Sample Datalogger Comments' },
                { key: 'sample_request_email_to', label: 'Sample Request Email To' },
                { key: 'sample_request_email_cc', label: 'Sample Request Email CC' },
                { key: 'release_notification_format', label: 'Release Notification Format' },
                { key: 'approval_email_to', label: 'Approval Email To' },
                { key: 'approval_email_cc', label: 'Approval Email CC' },
                { key: 'assessment_notes', label: 'Assessment Notes' },
                { key: 'notes', label: 'Notes' },
            ],
            complaints: [
                { key: 'intake_report_organization_id', label: 'Intake Report Organization' },
                { key: 'intake_report_phone', label: 'Intake Report Phone' },
                { key: 'intake_report_email', label: 'Intake Report Email' },
                { key: 'first_provided_to_email', label: 'First Provided To Email' },
                { key: 'qnc_receives_from_email', label: 'Q&C Receives From Email' },
                { key: 'qnc_sends_to_email', label: 'Q&C Sends To Email' },
                { key: 'reconciliation_required', label: 'Reconciliation Required' },
                { key: 'reconciliation_frequency', label: 'Reconciliation Frequency' },
                { key: 'investigation_report_from', label: 'Investigation Report From' },
                { key: 'notes', label: 'Notes' },
            ],
            pv: [
                { key: 'ae_assessment_organization_id', label: 'AE Assessment Organization' },
                { key: 'ae_reporting_email', label: 'AE Reporting Email' },
                { key: 'pms_organization_id', label: 'PMS Organization' },
                { key: 'pms_email', label: 'PMS Email' },
                { key: 'literature_search_organization_id', label: 'Literature Search Organization' },
                { key: 'notes', label: 'Notes' },
            ],
            recall: [
                { key: 'emergency_contact1_id', label: 'Emergency Contact 1' },
                { key: 'emergency_contact2_id', label: 'Emergency Contact 2' },
                { key: 'reporting_to_hc_contact_id', label: 'Reporting to HC Contact' },
                { key: 'follow_up_to_hc_contact_id', label: 'Follow-up to HC Contact' },
                { key: 'notes', label: 'Notes' },
            ],
            returns: [
                { key: 'has_no_return_policy', label: 'Has No Return Policy' },
                { key: 'uses_warehouse_returns_form', label: 'Uses Warehouse Returns Form' },
                { key: 'no_return_policy_comments', label: 'No Return Policy Comments' },
                { key: 'warehouse_returns_form_comments', label: 'Warehouse Returns Form Comments' },
                { key: 'notes', label: 'Notes' },
            ],
            destruction: [
                { key: 'warehouse_detail_id', label: 'Warehouse Detail' },
                { key: 'approved_by_qnc_only', label: 'Approved by Q&C Only' },
                { key: 'approved_by_qnc_and_client', label: 'Approved by Q&C and Client' },
                { key: 'warehouse_damage_report_ref', label: 'Warehouse Damage Report Ref' },
                { key: 'product_on_hold_report_details', label: 'Product on Hold Report Details' },
                { key: 'short_dated_report_details', label: 'Short Dated Report Details' },
                { key: 'certificate_of_destruction_req', label: 'Certificate of Destruction Required' },
                { key: 'notes', label: 'Notes' },
            ],
        };

        const configLabels = {
            disposition: 'Disposition Process',
            complaints: 'Complaints Process',
            pv: 'PV Process',
            recall: 'Recall Process',
            returns: 'Returns Process',
            destruction: 'Destruction Process',
        };

        for (const configType of Object.keys(configFieldMappings)) {
            const oldConfig = oldConfigs[configType];
            const newConfig = newConfigs[configType];

            // Config added
            if (!oldConfig && newConfig) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `process_config_${configType}`,
                    fieldLabel: configLabels[configType],
                    oldValue: undefined,
                    newValue: 'Configuration added',
                    changeCategory: ChangeCategory.PROCESS_CONFIG,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
            // Config removed
            else if (oldConfig && !newConfig) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `process_config_${configType}`,
                    fieldLabel: configLabels[configType],
                    oldValue: 'Configuration removed',
                    newValue: undefined,
                    changeCategory: ChangeCategory.PROCESS_CONFIG,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
            // Config updated - compare field by field
            else if (oldConfig && newConfig) {
                const fields = configFieldMappings[configType];
                for (const field of fields) {
                    const oldValue = oldConfig[field.key];
                    const newValue = newConfig[field.key];

                    if (this.hasChanged(oldValue, newValue)) {
                        changes.push({
                            clientInformationRecordId: recordId,
                            versionMajor,
                            versionMinor,
                            changeType: ChangeType.UPDATED,
                            fieldName: `${configType}_${field.key}`,
                            fieldLabel: `${configLabels[configType]} - ${field.label}`,
                            oldValue: this.serializeValue(oldValue),
                            newValue: this.serializeValue(newValue),
                            changeCategory: ChangeCategory.PROCESS_CONFIG,
                            createdBy: userId,
                        } as Partial<CirVersionChangeEntity>);
                    }
                }
            }
        }
    }

    /**
     * Track warehouse changes
     */
    private async trackWarehouseChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldWarehouse: any,
        newWarehouse: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Define warehouse fields to track
        const warehouseFields = [
            { key: 'organization_id', label: 'Organization' },
            { key: 'warehouse_name', label: 'Warehouse Name' },
            { key: 'storage_type', label: 'Storage Type' },
            { key: 'warehouse_address', label: 'Warehouse Address' },
            { key: 'warehouse_website', label: 'Warehouse Website' },
            { key: 'warehouse_contact_id', label: 'Warehouse Contact' },
            { key: 'client_importer_del_annex', label: 'Client Importer DEL Annex' },
            { key: 'has_own_qms', label: 'Has Own QMS' },
            { key: 'uses_qnc_qms', label: 'Uses Q&C QMS' },
            { key: 'temp_monitoring_vendor', label: 'Temp Monitoring Vendor' },
            { key: 'temp_monitoring_report_frequency', label: 'Temp Monitoring Report Frequency' },
            { key: 'temp_monitoring_automated_alerts', label: 'Temp Monitoring Automated Alerts' },
            { key: 'temp_monitoring_client_downloads', label: 'Temp Monitoring Client Downloads' },
            { key: 'temp_monitoring_self_inspection', label: 'Temp Monitoring Self Inspection' },
            { key: 'sanitation_performed_by', label: 'Sanitation Performed By' },
            { key: 'sanitation_self_inspection_freq', label: 'Sanitation Self Inspection Frequency' },
            { key: 'pest_control_vendor', label: 'Pest Control Vendor' },
            { key: 'pest_control_self_inspection_freq', label: 'Pest Control Self Inspection Frequency' },
            { key: 'temperature_controlled', label: 'Temperature Controlled' },
            { key: 'temperature_range', label: 'Temperature Range' },
            { key: 'gmp_certified', label: 'GMP Certified' },
            { key: 'gmp_certification_number', label: 'GMP Certification Number' },
            { key: 'gdp_certified', label: 'GDP Certified' },
            { key: 'gdp_certification_number', label: 'GDP Certification Number' },
            { key: 'special_handling_requirements', label: 'Special Handling Requirements' },
            { key: 'notes', label: 'Notes' },
        ];

        // Warehouse added
        if (!oldWarehouse && newWarehouse) {
            changes.push({
                clientInformationRecordId: recordId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.ADDED,
                fieldName: 'warehouse',
                fieldLabel: 'Warehouse',
                oldValue: undefined,
                newValue: newWarehouse.warehouse_name || 'Warehouse added',
                changeCategory: ChangeCategory.OTHER,
                createdBy: userId,
            } as Partial<CirVersionChangeEntity>);
        }
        // Warehouse removed
        else if (oldWarehouse && !newWarehouse) {
            changes.push({
                clientInformationRecordId: recordId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.REMOVED,
                fieldName: 'warehouse',
                fieldLabel: 'Warehouse',
                oldValue: oldWarehouse.warehouse_name || 'Warehouse existed',
                newValue: undefined,
                changeCategory: ChangeCategory.OTHER,
                createdBy: userId,
            } as Partial<CirVersionChangeEntity>);
        }
        // Warehouse updated - compare field by field
        else if (oldWarehouse && newWarehouse) {
            for (const field of warehouseFields) {
                const oldValue = oldWarehouse[field.key];
                const newValue = newWarehouse[field.key];

                if (this.hasChanged(oldValue, newValue)) {
                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `warehouse_${field.key}`,
                        fieldLabel: `Warehouse - ${field.label}`,
                        oldValue: this.serializeValue(oldValue),
                        newValue: this.serializeValue(newValue),
                        changeCategory: ChangeCategory.OTHER,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }

    /**
     * Track warehouse product management changes
     */
    private async trackWarehouseProductManagementChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldWPM: any,
        newWPM: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Define warehouse product management fields to track
        const wpmFields = [
            { key: 'status_control_primary', label: 'Status Control Primary' },
            { key: 'wms_system_name', label: 'WMS System Name' },
            { key: 'placard_control_ref', label: 'Placard Control Ref' },
            { key: 'new_product_setup_process', label: 'New Product Setup Process' },
            { key: 'storage_ambient15_30_c', label: 'Storage Ambient 15-30°C' },
            { key: 'storage_ambient15_25_c', label: 'Storage Ambient 15-25°C' },
            { key: 'storage_cold_chain2_8_c', label: 'Storage Cold Chain 2-8°C' },
            { key: 'storage_aerosol_cage', label: 'Storage Aerosol Cage' },
            { key: 'storage_controlled_drug_cage', label: 'Storage Controlled Drug Cage' },
            { key: 'product_tracking_unit', label: 'Product Tracking Unit' },
            { key: 'wms_screenshot_on_receipt', label: 'WMS Screenshot on Receipt' },
            { key: 'wms_screenshot_on_disposition', label: 'WMS Screenshot on Disposition' },
        ];


        // WPM updated - compare field by field
        if (oldWPM && newWPM) {
            for (const field of wpmFields) {
                const oldValue = oldWPM[field.key];
                const newValue = newWPM[field.key];

                if (this.hasChanged(oldValue, newValue)) {
                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `wpm_${field.key}`,
                        fieldLabel: `WPM - ${field.label}`,
                        oldValue: this.serializeValue(oldValue),
                        newValue: this.serializeValue(newValue),
                        changeCategory: ChangeCategory.OTHER,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }

    /**
     * Track document changes (filename and storage_uri)
     */
    async trackDocumentChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldDocument: any,
        newDocument: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Track filename change

        changes.push({
            clientInformationRecordId: recordId,
            versionMajor,
            versionMinor,
            changeType: oldDocument?.filename ? ChangeType.UPDATED : ChangeType.CREATED,
            fieldName: 'document_filename',
            fieldLabel: 'Document Filename',
            oldValue: oldDocument?.filename || undefined,
            newValue: newDocument?.filename || undefined,
            changeCategory: ChangeCategory.BASIC_INFO,
            createdBy: userId,
        } as Partial<CirVersionChangeEntity>);

        changes.push({
            clientInformationRecordId: recordId,
            versionMajor,
            versionMinor,
            changeType: oldDocument?.storageUri ? ChangeType.UPDATED : ChangeType.CREATED,
            fieldName: 'document_storage_uri',
            fieldLabel: 'Document Storage URI',
            oldValue: oldDocument?.storageUri || undefined,
            newValue: newDocument?.storageUri || undefined,
            changeCategory: ChangeCategory.BASIC_INFO,
            createdBy: userId,
        } as Partial<CirVersionChangeEntity>);
    }

    /**
     * Get unique key for array item comparison
     */
    private getArrayItemKey(item: any): string {
        if (!item) return 'null';
        if (item.overviewType) return item.overviewType;
        if (item.activityType) return item.activityType;
        if (item.storageType) return item.storageType;
        if (item.id) return item.id;
        return JSON.stringify(item);
    }

    /**
     * Check if value has changed
     */
    private hasChanged(oldValue: any, newValue: any): boolean {
        if (oldValue === newValue) return false;
        if (oldValue === null && newValue === undefined) return false;
        if (oldValue === undefined && newValue === null) return false;
        if (oldValue === '' && newValue === null) return false;
        if (oldValue === null && newValue === '') return false;
        return true;
    }

    /**
     * Serialize value for storage
     */
    private serializeValue(value: any): string | null {
        if (value === null || value === undefined) return null;
        if (typeof value === 'string') return value;
        if (typeof value === 'boolean') return value.toString();
        if (typeof value === 'number') return value.toString();
        if (value instanceof Date) return value.toISOString();
        return JSON.stringify(value);
    }

    /**
     * Get all versions for a document number from cir_version_changes
     */
    async getVersionHistory(documentNumber: string): Promise<any[]> {
        // First, get the client information record by document number
        const cirRecord = await this.clientInformationRecordRepository.findOne({
            where: { documentNumber },
        });

        if (!cirRecord) {
            return [];
        }

        // Get all version changes for this record
        const versionChanges = await this.cirVersionChangeRepository.find({
            where: { clientInformationRecordId: cirRecord.id },
            order: {
                versionMajor: 'DESC',
                versionMinor: 'DESC',
                createdAt: 'DESC',
            },
            relations: ['creator'],
        });

        // Group by version and get unique versions
        const versionMap = new Map<string, any>();

        for (const change of versionChanges) {
            const versionKey = `${change.versionMajor}.${change.versionMinor}`;

            if (!versionMap.has(versionKey)) {
                versionMap.set(versionKey, {
                    versionMajor: change.versionMajor,
                    versionMinor: change.versionMinor,
                    versionString: `${change.versionMajor}.${change.versionMinor}`,
                    versionCreatedAt: change.createdAt,
                    versionCreatedBy: change.createdBy,
                    creatorEmail: change.creator?.email,
                    changeCount: 0,
                    changes: [],
                });
            }

            const versionData = versionMap.get(versionKey);
            versionData.changeCount++;

            // Generate signed URL for document_storage_uri fields
            let oldValue = change.oldValue;
            let newValue = change.newValue;

            if (change.fieldName === 'document_storage_uri') {
                try {
                    if (oldValue) {
                        oldValue = await this.s3Service.getSignedDownloadUrl(oldValue, 3600);
                    }
                    if (newValue) {
                        newValue = await this.s3Service.getSignedDownloadUrl(newValue, 3600);
                    }
                } catch (error) {
                    this.logger.error(`Failed to generate signed URL for document_storage_uri: ${error.message}`);
                    // Keep original values if signing fails
                }
            }

            versionData.changes.push({
                changeType: change.changeType,
                fieldName: change.fieldName,
                fieldLabel: change.fieldLabel,
                oldValue: oldValue,
                newValue: newValue,
                changeCategory: change.changeCategory,
            });
        }

        // Log the grouped versions
        const result = Array.from(versionMap.values()).sort((a, b) => {
            if (a.versionMajor !== b.versionMajor) {
                return b.versionMajor - a.versionMajor;
            }
            return b.versionMinor - a.versionMinor;
        });

        return result;
    }

    /**
     * Get changes for a specific version
     */
    async getVersionChanges(clientRecordId: string, versionMajor: number, versionMinor: number): Promise<CirVersionChangeEntity[]> {
        return this.cirVersionChangeRepository.findByVersion(clientRecordId, versionMajor, versionMinor);
    }

    /**
     * Get all changes grouped by version for a document
     */
    async getChangesByDocumentNumber(documentNumber: string): Promise<any> {
        return this.cirVersionChangeRepository.findChangesByVersionGrouped(documentNumber);
    }
}
