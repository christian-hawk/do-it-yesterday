import { Injectable, Logger } from '@nestjs/common';
import { ClientInformationRecordRepository } from '../repositories/client-information-record.repository';
import { CirVersionChangeRepository } from '../repositories/cir-version-change.repository';
import { ChangeType, ChangeCategory, CirVersionChangeEntity } from '../entities/cir-version-change.entity';
import { EntityManager } from 'typeorm';
import { AuditLogService } from '@qc/modules/audit/services';
import { AuditAction, AuditOutcome } from '@qc/modules/audit/enums';
import { S3Service } from '@qc/modules/common/services/s3.service';

export interface VersionUpgradeDecision {
    upgradeMajor: boolean;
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


    private async trackWarehouseSopsChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldWarehouse: any,
        newWarehouse: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldSops = Array.isArray(oldWarehouse?.sops) ? oldWarehouse.sops : [];
        const newSops = Array.isArray(newWarehouse?.sops) ? newWarehouse.sops : [];

        if (oldSops.length === 0 && newSops.length === 0) {
            return;
        }

        const sopFields = [
            { key: 'sop_number', label: 'SOP Number' },
            { key: 'sop_title', label: 'Title' },
            { key: 'sop_revision', label: 'Revision' },
            { key: 'document_url', label: 'Document URL' },
            { key: 'managed_by', label: 'Managed By' },
            { key: 'context', label: 'Context' },
            { key: 'qnc_sop', label: 'Q&C SOP' },
            { key: 'sync_status', label: 'Sync Status' },
        ];

        const getSopKey = (sop: any, index: number): string => {
            const id = sop?.id;
            if (typeof id === 'string' && id.trim().length > 0) {
                return id;
            }

            const num = (sop?.sop_number || '').toString().trim();
            const title = (sop?.sop_title || '').toString().trim();
            const rev = (sop?.sop_revision || '').toString().trim();
            if (num || title || rev) {
                return `${num}::${title}::${rev}`;
            }

            return `index:${index}`;
        };

        const getSopDisplay = (sop: any, key: string): string => {
            const num = sop?.sop_number || 'N/A';
            const title = sop?.sop_title ? ` - ${sop.sop_title}` : '';
            const rev = sop?.sop_revision ? ` (Rev ${sop.sop_revision})` : '';
            const display = `${num}${title}${rev}`.trim();
            return display.length > 0 ? display : key;
        };

        const oldMap = new Map<string, any>();
        oldSops.forEach((item: any, idx: number) => oldMap.set(getSopKey(item, idx), item));

        const newMap = new Map<string, any>();
        newSops.forEach((item: any, idx: number) => newMap.set(getSopKey(item, idx), item));

        for (const [key, item] of newMap.entries()) {
            if (!oldMap.has(key)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `warehouse_sop_${key}`,
                    fieldLabel: 'Warehouse SOP - Added',
                    oldValue: undefined,
                    newValue: getSopDisplay(item, key),
                    changeCategory: ChangeCategory.OTHER,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        for (const [key, item] of oldMap.entries()) {
            if (!newMap.has(key)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `warehouse_sop_${key}`,
                    fieldLabel: 'Warehouse SOP - Removed',
                    oldValue: getSopDisplay(item, key),
                    newValue: undefined,
                    changeCategory: ChangeCategory.OTHER,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        for (const [key, newItem] of newMap.entries()) {
            const oldItem = oldMap.get(key);
            if (!oldItem) {
                continue;
            }

            const itemLabel = getSopDisplay(newItem, key);

            for (const field of sopFields) {
                const oldValue = oldItem[field.key];
                const newValue = newItem[field.key];

                if (!this.hasChanged(oldValue, newValue)) {
                    continue;
                }

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.UPDATED,
                    fieldName: `warehouse_sop_${key}_${field.key}`,
                    fieldLabel: `Warehouse SOP (${itemLabel}) - ${field.label}`,
                    oldValue: this.serializeValue(oldValue) || undefined,
                    newValue: this.serializeValue(newValue) || undefined,
                    changeCategory: ChangeCategory.OTHER,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }
    }


    async createNewVersion(
        previousRecordId: string,
        newData: any,
        upgradeMajor: boolean,
        userId: string,
        manager: EntityManager,
    ): Promise<string> {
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

        const nextVersion = this.calculateNextVersion(
            {
                versionMajor: previousRecord.version_major,
                versionMinor: previousRecord.version_minor,
                versionString: previousRecord.version_string,
            },
            upgradeMajor,
        );

        this.logger.log(
            `Creating new version ${nextVersion.versionString} for document ${previousRecord.document_number}`,
        );

        return previousRecordId;
    }


    async trackChanges(
        newRecordId: string,
        oldData: any,
        newData: any,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
        manager: EntityManager,
        comment?: string,
    ): Promise<void> {
        const changes: Partial<CirVersionChangeEntity>[] = [];

        this.trackBasicInfoChanges(changes, oldData, newData, newRecordId, versionMajor, versionMinor, userId);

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

        await this.trackOrganizationChanges(
            changes,
            oldData.organizations || [],
            newData.organizations || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackProductChanges(
            changes,
            oldData.products || [],
            newData.products || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackContactChanges(
            changes,
            oldData.contacts || [],
            newData.contacts || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackDocumentApprovalsChanges(
            changes,
            oldData.documentApprovals || [],
            newData.documentApprovals || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackProcessConfigChanges(
            changes,
            oldData.processConfigs || {},
            newData.processConfigs || {},
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackWarehouseChanges(
            changes,
            oldData.warehouse,
            newData.warehouse,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackWarehouseSopsChanges(
            changes,
            oldData.warehouse,
            newData.warehouse,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackWarehouseProductManagementChanges(
            changes,
            oldData.warehouseProductManagement,
            newData.warehouseProductManagement,
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackRegulatoryDetailsChanges(
            changes,
            oldData.regulatoryDetails,
            newData.regulatoryDetails,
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

        if (comment) {
            for (const change of changes) {
                (change as any).comment = comment;
            }
        }

        if (changes.length > 0) {
            this.logger.log(`Saving ${changes.length} changes for version ${versionMajor}.${versionMinor}`);
            await manager.save('cir_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} changes for version ${versionMajor}.${versionMinor}`);

            await this.logVersionUpdateAudit(
                userId,
                newRecordId,
                versionMajor,
                versionMinor,
                changes
            );
        } else {
            this.logger.log(`No changes detected for version ${versionMajor}.${versionMinor}`);
        }
    }

    /**
     * Public method to log audit event for version update
     * Exposed so ClientInformationRecordService can call it directly
     */
    async logVersionUpdateAudit(
        userId: string | null | undefined,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        changes: Partial<CirVersionChangeEntity>[],
    ): Promise<void> {
        try {
            const categorySummary = changes.reduce((acc, change) => {
                const category = change.changeCategory || ChangeCategory.OTHER;
                acc[category] = (acc[category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>);

            // Extract changed field names for the audit log payload (unique list)
            const changedFields = Array.from(new Set(changes.map(c => c.fieldName).filter(f => f)));

            await this.auditLogService.logUserAction(
                userId || '',
                'client_information_record',
                recordId,
                AuditAction.CIR_VERSION_UPDATED,
                AuditOutcome.SUCCESS,
                {
                    versionMajor,
                    versionMinor,
                    versionString: `${versionMajor}.${versionMinor}`,
                    changeCount: changes.length,
                    categorySummary,
                    changedFields, // Added list of changed fields
                    hasBasicInfoChanges: changes.some(c => c.changeCategory === ChangeCategory.BASIC_INFO),
                    hasProductChanges: changes.some(c => c.changeCategory === ChangeCategory.PRODUCTS),
                    hasOrganizationChanges: changes.some(c => c.changeCategory === ChangeCategory.ORGANIZATIONS),
                    hasContactChanges: changes.some(c => c.changeCategory === ChangeCategory.CONTACTS),
                    hasProcessConfigChanges: changes.some(c => c.changeCategory === ChangeCategory.PROCESS_CONFIG),
                },
            );
            this.logger.log(`Audit log created for CIR version ${versionMajor}.${versionMinor}`);
        } catch (auditError) {
            this.logger.error(`Failed to create audit log for version ${versionMajor}.${versionMinor}`, auditError);
        }
    }


    public trackBasicInfoChanges(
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
            { key: 'mahHolder', label: 'Market Authorization Holder (MAH)' },
            { key: 'asOfDate', label: 'As Of Date' },
            { key: 'servicesProvidedByQc', label: 'Services Provided by Q&C' },
            { key: 'generalOverviewNotes', label: 'General Overview Notes' },
            { key: 'documentControlToClient', label: 'Document Control to Client' },
            { key: 'sopTrainingProvided', label: 'SOP Training Provided' },
            { key: 'sopTrainingDeliveryElectronically', label: 'SOP Training Delivery Electronically' },
            { key: 'sopTrainingDeliveryOnsite', label: 'SOP Training Delivery Onsite' },
            { key: 'sopTrainingArrangeBy', label: 'SOP Training Arranged By' },
            { key: 'gmpTrainingProvided', label: 'GMP Training Provided' },
            { key: 'gmpTrainingDeliveryOnsite', label: 'GMP Training Delivery Onsite' },
            { key: 'gmpTrainingDeliveryElectronically', label: 'GMP Training Delivery Electronically' },
            { key: 'gmpTrainingArrangeBy', label: 'GMP Training Arranged By' },
            { key: 'clientQualityManualReferenceNumber', label: 'Client Quality Manual Reference' }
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


    async trackArrayChanges(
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

        const oldFiltered = (oldArray || []).filter((item) => item != null);
        const newFiltered = (newArray || []).filter((item) => item != null);

        const oldSet = new Set(oldFiltered.map((item) => this.getArrayItemKey(item)));
        const newSet = new Set(newFiltered.map((item) => this.getArrayItemKey(item)));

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


    private async trackOrganizationChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldOrganizations: any[],
        newOrganizations: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldOrgMap = new Map(oldOrganizations.map(org => [org.id, org]));
        const newOrgMap = new Map(newOrganizations.map(org => [org.id, org]));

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

        for (const newOrg of newOrganizations) {
            const oldOrg = oldOrgMap.get(newOrg.id);
            if (oldOrg) {
                const fieldsToTrack: Array<{ key: string; label: string }> = [
                    { key: 'name', label: 'Name' },
                    { key: 'type', label: 'Type' },
                    { key: 'address', label: 'Address' },
                    { key: 'del_number', label: 'DEL Number' },
                    { key: 'has_del', label: 'Has DEL' },
                    { key: 'nhp_site_licence', label: 'NHP Site Licence' },
                    { key: 'has_nhp_site_licence', label: 'Has NHP Site Licence' },
                    { key: 'mdel_number', label: 'MDEL Number' },
                    { key: 'has_mdel', label: 'Has MDEL' },
                    { key: 'dealers_licence', label: "Dealer's Licence" },
                    { key: 'has_dealers_licence', label: "Has Dealer's Licence" },
                    { key: 'is_license_available', label: 'Is License Available' },
                    { key: 'testing_service_api', label: 'Testing Service API' },
                    { key: 'testing_service_id', label: 'Testing Service ID' },
                    { key: 'testing_service_confirmatory', label: 'Testing Service Confirmatory' },
                    { key: 'special_lab_notes', label: 'Special Lab Notes' },
                    { key: 'lot_release_blocked_until_confirmatory', label: 'Lot Release Blocked Until Confirmatory' },
                    { key: 'lot_release_comments', label: 'Lot Release Comments' },
                    { key: 'is_mra', label: 'Is MRA' },
                    { key: 'sample_retention_annex', label: 'Sample Retention Annex' },
                    { key: 'sample_retention_comments', label: 'Sample Retention Comments' },
                    { key: 'notes', label: 'Notes' },
                ];

                for (const field of fieldsToTrack) {
                    const oldValue = oldOrg?.[field.key];
                    const newValue = newOrg?.[field.key];

                    if (!this.hasChanged(oldValue, newValue)) {
                        continue;
                    }

                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `organizations.${newOrg.id}.${field.key}`,
                        fieldLabel: `Organization: ${oldOrg.name} - ${field.label}`,
                        oldValue: this.serializeValue(oldValue) || undefined,
                        newValue: this.serializeValue(newValue) || undefined,
                        changeCategory: ChangeCategory.ORGANIZATIONS,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }


    private async trackProductChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldProducts: any[],
        newProducts: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldProductMap = new Map(oldProducts.map(prod => [prod.id, prod]));
        const newProductMap = new Map(newProducts.map(prod => [prod.id, prod]));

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

        for (const newProd of newProducts) {
            const oldProd = oldProductMap.get(newProd.id);
            if (oldProd) {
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


    private async trackContactChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldContacts: any[],
        newContacts: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldContactMap = new Map(oldContacts.map(contact => [contact.id, contact]));
        const newContactMap = new Map(newContacts.map(contact => [contact.id, contact]));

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

        for (const newContact of newContacts) {
            const oldContact = oldContactMap.get(newContact.id);
            if (oldContact) {
                if (
                    oldContact.fullName !== newContact.fullName ||
                    oldContact.positionTitle !== newContact.positionTitle ||
                    oldContact.email !== newContact.email ||
                    oldContact.phone !== newContact.phone ||
                    oldContact.roleDescription !== newContact.roleDescription ||
                    oldContact.organizationId !== newContact.organizationId ||
                    oldContact.organizationName !== newContact.organizationName
                ) {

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


    private async trackDocumentApprovalsChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldApprovals: any[],
        newApprovals: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldApprovalsMap = new Map(oldApprovals.map(approval => [approval.signerName, approval]));
        const newApprovalsMap = new Map(newApprovals.map(approval => [approval.signerName, approval]));

        for (const newApproval of newApprovals) {
            if (!oldApprovalsMap.has(newApproval.signerName)) {
                const displayValue = `${newApproval.signerName} - Reason: ${newApproval.signingReason || 'N/A'}`;

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `document_approval_${newApproval.signerName}`,
                    fieldLabel: `Document Approval: ${newApproval.signerName}`,
                    oldValue: undefined,
                    newValue: displayValue,
                    changeCategory: ChangeCategory.DOCUMENT_APPROVAL,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        for (const oldApproval of oldApprovals) {
            if (!newApprovalsMap.has(oldApproval.signerName)) {
                const displayValue = `${oldApproval.signerName} - Reason: ${oldApproval.signingReason || 'N/A'}`;

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `document_approval_${oldApproval.signerName}`,
                    fieldLabel: `Document Approval: ${oldApproval.signerName}`,
                    oldValue: displayValue,
                    newValue: undefined,
                    changeCategory: ChangeCategory.DOCUMENT_APPROVAL,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        for (const newApproval of newApprovals) {
            const oldApproval = oldApprovalsMap.get(newApproval.signerName);
            if (oldApproval) {
                if (oldApproval.signedBy !== newApproval.signedBy ||
                    oldApproval.signingReason !== newApproval.signingReason ||
                    oldApproval.signatureHash !== newApproval.signatureHash) {

                    const oldDisplayValue = `${oldApproval.signerName} - Reason: ${oldApproval.signingReason || 'N/A'} SignedBy: ${oldApproval.signedBy || 'N/A'} Hash:${oldApproval.signatureHash || 'N/A'}`;
                    const newDisplayValue = `${newApproval.signerName} - Reason: ${newApproval.signingReason || 'N/A'} SignedBy: ${newApproval.signedBy || 'N/A'} Hash:${newApproval.signatureHash || 'N/A'}`;

                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `document_approval_${newApproval.signerName}`,
                        fieldLabel: `Document Approval: ${oldApproval.signerName}`,
                        oldValue: oldDisplayValue,
                        newValue: newDisplayValue,
                        changeCategory: ChangeCategory.DOCUMENT_APPROVAL,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }


    private async trackProcessConfigChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldConfigs: any,
        newConfigs: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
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
                { key: 'investigation_report_due_days', label: 'Investigation Report Due Days' },
                { key: 'zen_project_due_days', label: 'Zen Project Due Days' },
                { key: 'notes', label: 'Notes' },
            ],
            pv: [
                { key: 'ae_assessment_organization_id', label: 'AE Assessment Organization' },
                { key: 'ae_reporting_email', label: 'AE Reporting Email' },
                { key: 'pms_organization_id', label: 'PMS Organization' },
                { key: 'pms_email', label: 'PMS Email' },
                { key: 'literature_search_organization_id', label: 'Literature Search Organization' },
                { key: 'qnc_conducting_gvp_self_inspection', label: 'Q&C Conducting GVP Self Inspection' },
                { key: 'gvp_self_inspection_frequency', label: 'GVP Self Inspection Frequency' },
                { key: 'notes', label: 'Notes' },
            ],
            hcLotRelease: [
                { key: 'group', label: 'Group' },
                { key: 'product_id', label: 'Product' },
                { key: 'submitted_by', label: 'Submitted By' },
                { key: 'submission_email_to', label: 'Submission Email' },
                { key: 'notes', label: 'Notes' },
            ],
            medicalDeviceRelease: [
                { key: 'device_class', label: 'Device Class' },
                { key: 'received_into_quarantine', label: 'Received Into Quarantine' },
                { key: 'verification_by_qc_required', label: 'Verification by QC Required' },
                { key: 'destruction_approved_by_qc', label: 'Destruction Approved by QC' },
                { key: 'notes', label: 'Notes' },
            ],
            mandatoryProblemReporting: [
                { key: 'assessment_organization', label: 'Assessment Organization' },
                { key: 'assessment_email', label: 'Assessment Email' },
                { key: 'reporting_to_hc_organization', label: 'Reporting to HC Organization' },
                { key: 'reporting_to_hc_email', label: 'Reporting to HC Email' },
                { key: 'notes', label: 'Notes' },
            ],
            tempExcursion: [
                { key: 'how_event_logged', label: 'Event Logged' },
                { key: 'intake_organization_id', label: 'Intake Organization' },
                { key: 'client_qa_contact_email', label: 'Client QA Contact' },
                { key: 'client_procedure_ref', label: 'Client Procedure Ref' },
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
                { key: 'approved_by_qnc_only_comments', label: 'Approved by Q&C Only Comments' },
                { key: 'approved_by_qnc_and_client', label: 'Approved by Q&C and Client' },
                { key: 'approved_by_qnc_and_client_comments', label: 'Approved by Q&C and Client Comments' },
                { key: 'warehouse_damage_report_ref', label: 'Warehouse Damage Report Ref' },
                { key: 'product_on_hold_report_details', label: 'Product on Hold Report Details' },
                { key: 'short_dated_report_details', label: 'Short Dated Report Details' },
                { key: 'certificate_of_destruction_req', label: 'Certificate of Destruction Required' },
                { key: 'notes', label: 'Notes' },
            ],
            shipping: [
                { key: 'carrier_organization_id', label: 'Carrier Organization' },
                { key: 'notes', label: 'Notes' },
            ]
        };

        const configLabels: Record<string, string> = {
            disposition: 'Disposition Process',
            complaints: 'Complaints Process',
            pv: 'PV Process',
            hcLotRelease: 'HC Lot Release Process',
            medicalDeviceRelease: 'Medical Device Release Process',
            mandatoryProblemReporting: 'Mandatory Problem Reporting Process',
            tempExcursion: 'Temp Excursion Process',
            recall: 'Recall Process',
            returns: 'Returns Process',
            destruction: 'Destruction Process',
            shipping: 'Shipping Process',
        };

        const normalizeToArray = (value: any): any[] => {
            if (Array.isArray(value)) {
                return value;
            }
            if (value === null || value === undefined) {
                return [];
            }
            return [value];
        };

        const getItemKey = (configType: string, item: any, index: number): string => {
            const id = item?.id;
            if (typeof id === 'string' && id.trim().length > 0) {
                return id;
            }
            const productId = item?.product_id ?? item?.productId;
            if (typeof productId === 'string' && productId.trim().length > 0) {
                return `${configType}:product:${productId}`;
            }
            return `${configType}:index:${index}`;
        };

        const getItemDisplay = (configType: string, item: any, key: string): string => {
            if (configType === 'hcLotRelease') {
                return this.getProductDisplay(item, 'product_id', 'product_name') || key;
            }
            if (configType === 'disposition') {
                return this.getProductDisplay(item, 'product_id', 'product_name') || key;
            }
            return key;
        };

        for (const configType of Object.keys(configFieldMappings)) {
            const fields = configFieldMappings[configType as keyof typeof configFieldMappings];
            const oldItems = normalizeToArray(oldConfigs?.[configType]);
            const newItems = normalizeToArray(newConfigs?.[configType]);

            if (oldItems.length === 0 && newItems.length === 0) {
                continue;
            }

            const oldMap = new Map<string, any>();
            oldItems.forEach((item, index) => oldMap.set(getItemKey(configType, item, index), item));

            const newMap = new Map<string, any>();
            newItems.forEach((item, index) => newMap.set(getItemKey(configType, item, index), item));

            for (const [key, item] of newMap.entries()) {
                if (!oldMap.has(key)) {
                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.ADDED,
                        fieldName: `process_config_${configType}_${key}`,
                        fieldLabel: `${configLabels[configType]} - Added`,
                        oldValue: undefined,
                        newValue: getItemDisplay(configType, item, key),
                        changeCategory: ChangeCategory.PROCESS_CONFIG,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }

            for (const [key, item] of oldMap.entries()) {
                if (!newMap.has(key)) {
                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.REMOVED,
                        fieldName: `process_config_${configType}_${key}`,
                        fieldLabel: `${configLabels[configType]} - Removed`,
                        oldValue: getItemDisplay(configType, item, key),
                        newValue: undefined,
                        changeCategory: ChangeCategory.PROCESS_CONFIG,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }

            for (const [key, newItem] of newMap.entries()) {
                const oldItem = oldMap.get(key);
                if (!oldItem) {
                    continue;
                }

                const itemLabel = getItemDisplay(configType, newItem, key);

                for (const field of fields) {
                    const oldValue = oldItem[field.key];
                    const newValue = newItem[field.key];

                    if (this.hasChanged(oldValue, newValue)) {
                        const isIdField = field.key.endsWith('_id');
                        const isEmptyId = (value: any) => value === null || value === undefined || value === '';

                        const changeType = isIdField
                            ? isEmptyId(oldValue) && !isEmptyId(newValue)
                                ? ChangeType.ADDED
                                : !isEmptyId(oldValue) && isEmptyId(newValue)
                                    ? ChangeType.REMOVED
                                    : ChangeType.UPDATED
                            : ChangeType.UPDATED;

                        let oldDisplayValue: any = oldValue;
                        let newDisplayValue: any = newValue;

                        if (configType === 'complaints' && field.key === 'intake_report_organization_id') {
                            oldDisplayValue = this.getOrganizationDisplay(
                                oldItem,
                                'intake_report_organization_id',
                                'intake_report_organization_name',
                            );
                            newDisplayValue = this.getOrganizationDisplay(
                                newItem,
                                'intake_report_organization_id',
                                'intake_report_organization_name',
                            );
                        }

                        if (configType === 'pv' && field.key === 'ae_assessment_organization_id') {
                            oldDisplayValue = this.getOrganizationDisplay(
                                oldItem,
                                'ae_assessment_organization_id',
                                'ae_assessment_organization_name',
                            );
                            newDisplayValue = this.getOrganizationDisplay(
                                newItem,
                                'ae_assessment_organization_id',
                                'ae_assessment_organization_name',
                            );
                        }

                        if (configType === 'hcLotRelease' && field.key === 'product_id') {
                            oldDisplayValue = this.getProductDisplay(oldItem, 'product_id', 'product_name');
                            newDisplayValue = this.getProductDisplay(newItem, 'product_id', 'product_name');
                        }

                        if (configType === 'disposition' && field.key === 'product_id') {
                            oldDisplayValue = this.getProductDisplay(oldItem, 'product_id', 'product_name');
                            newDisplayValue = this.getProductDisplay(newItem, 'product_id', 'product_name');
                        }

                        if (configType === 'tempExcursion' && field.key === 'intake_organization_id') {
                            oldDisplayValue = this.getOrganizationDisplay(
                                oldItem,
                                'intake_organization_id',
                                'intake_organization_name',
                            );
                            newDisplayValue = this.getOrganizationDisplay(
                                newItem,
                                'intake_organization_id',
                                'intake_organization_name',
                            );
                        }

                        if (configType === 'recall' && field.key === 'emergency_contact1_id') {
                            oldDisplayValue = this.getContactDisplay(oldItem, 'emergency_contact1_id', 'emergency_contact1');
                            newDisplayValue = this.getContactDisplay(newItem, 'emergency_contact1_id', 'emergency_contact1');
                        }
                        if (configType === 'recall' && field.key === 'emergency_contact2_id') {
                            oldDisplayValue = this.getContactDisplay(oldItem, 'emergency_contact2_id', 'emergency_contact2');
                            newDisplayValue = this.getContactDisplay(newItem, 'emergency_contact2_id', 'emergency_contact2');
                        }
                        if (configType === 'recall' && field.key === 'reporting_to_hc_contact_id') {
                            oldDisplayValue = this.getContactDisplay(
                                oldItem,
                                'reporting_to_hc_contact_id',
                                'reporting_to_hc_contact',
                            );
                            newDisplayValue = this.getContactDisplay(
                                newItem,
                                'reporting_to_hc_contact_id',
                                'reporting_to_hc_contact',
                            );
                        }
                        if (configType === 'recall' && field.key === 'follow_up_to_hc_contact_id') {
                            oldDisplayValue = this.getContactDisplay(
                                oldItem,
                                'follow_up_to_hc_contact_id',
                                'follow_up_to_hc_contact',
                            );
                            newDisplayValue = this.getContactDisplay(
                                newItem,
                                'follow_up_to_hc_contact_id',
                                'follow_up_to_hc_contact',
                            );
                        }

                        changes.push({
                            clientInformationRecordId: recordId,
                            versionMajor,
                            versionMinor,
                            changeType,
                            fieldName: `process_config_${configType}_${key}_${field.key}`,
                            fieldLabel: `${configLabels[configType]} (${itemLabel}) - ${field.label}`,
                            oldValue: this.serializeValue(oldDisplayValue),
                            newValue: this.serializeValue(newDisplayValue),
                            changeCategory: ChangeCategory.PROCESS_CONFIG,
                            createdBy: userId,
                        } as Partial<CirVersionChangeEntity>);
                    }
                }
            }
        }
    }

    private getOrganizationDisplay(config: any, idKey: string, nameKey: string): string | null {
        const id = config?.[idKey];
        if (!id) return null;
        return config?.[nameKey] || id;
    }

    private getProductDisplay(config: any, idKey: string, nameKey: string): string | null {
        const id = config?.[idKey];
        if (!id) return null;
        return config?.[nameKey] || id;
    }

    private getContactDisplay(config: any, idKey: string, prefix: string): string | null {
        const id = config?.[idKey];
        if (!id) return null;

        const fullName = config?.[`${prefix}_full_name`];
        const positionTitle = config?.[`${prefix}_position_title`];
        const email = config?.[`${prefix}_email`];

        if (!fullName && !positionTitle && !email) return id;

        const parts = [fullName, positionTitle, email].filter(Boolean);
        return parts.join(' | ');
    }


    private async trackRegulatoryDetailsChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldRegulatoryDetails: any,
        newRegulatoryDetails: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const fields = [
            { key: 'qc_manages_product_life_cycle', label: 'QC Manages Product Life Cycle' },
            { key: 'qc_reviews_master_documents', label: 'QC Reviews Master Documents' },
            { key: 'qc_manages_del', label: 'QC Manages DEL' },
            { key: 'comments', label: 'Comments' },
            { key: 'notes', label: 'Notes' },
        ];

        if (!oldRegulatoryDetails && newRegulatoryDetails) {
            changes.push({
                clientInformationRecordId: recordId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.ADDED,
                fieldName: 'regulatoryDetails',
                fieldLabel: 'Regulatory Details',
                oldValue: undefined,
                newValue: 'Regulatory details added',
                changeCategory: ChangeCategory.OTHER,
                createdBy: userId,
            } as Partial<CirVersionChangeEntity>);
            return;
        }

        if (oldRegulatoryDetails && !newRegulatoryDetails) {
            changes.push({
                clientInformationRecordId: recordId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.REMOVED,
                fieldName: 'regulatoryDetails',
                fieldLabel: 'Regulatory Details',
                oldValue: 'Regulatory details existed',
                newValue: undefined,
                changeCategory: ChangeCategory.OTHER,
                createdBy: userId,
            } as Partial<CirVersionChangeEntity>);
            return;
        }

        if (!oldRegulatoryDetails || !newRegulatoryDetails) return;

        for (const field of fields) {
            const oldValue = oldRegulatoryDetails[field.key];
            const newValue = newRegulatoryDetails[field.key];

            if (this.hasChanged(oldValue, newValue)) {
                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.UPDATED,
                    fieldName: `regulatoryDetails_${field.key}`,
                    fieldLabel: `Regulatory Details - ${field.label}`,
                    oldValue: this.serializeValue(oldValue) || undefined,
                    newValue: this.serializeValue(newValue) || undefined,
                    changeCategory: ChangeCategory.OTHER,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }
    }


    private async trackWarehouseChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldWarehouse: any,
        newWarehouse: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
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
            { key: 'sanitation_self_inspection', label: 'Sanitation Self Inspection' },
            { key: 'sanitation_client_downloads', label: 'Sanitation Client Downloads' },
            { key: 'pest_control_vendor', label: 'Pest Control Vendor' },
            { key: 'pest_control_self_inspection_freq', label: 'Pest Control Self Inspection Frequency' },
            { key: 'pest_control_self_inspection', label: 'Pest Control Self Inspection' },
            { key: 'pest_control_client_downloads', label: 'Pest Control Client Downloads' },
            { key: 'pest_control_automated_alerts', label: 'Pest Control Automated Alerts' },
            { key: 'temperature_controlled', label: 'Temperature Controlled' },
            { key: 'temperature_range', label: 'Temperature Range' },
            { key: 'gmp_certified', label: 'GMP Certified' },
            { key: 'gmp_certification_number', label: 'GMP Certification Number' },
            { key: 'gdp_certified', label: 'GDP Certified' },
            { key: 'gdp_certification_number', label: 'GDP Certification Number' },
            { key: 'special_handling_requirements', label: 'Special Handling Requirements' },
            { key: 'notes', label: 'Notes' },
        ];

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
        } else if (oldWarehouse && !newWarehouse) {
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
        } else if (oldWarehouse && newWarehouse) {
            for (const field of warehouseFields) {
                const oldValue = oldWarehouse[field.key];
                const newValue = newWarehouse[field.key];

                if (this.hasChanged(oldValue, newValue)) {
                    let oldDisplayValue: any = oldValue;
                    let newDisplayValue: any = newValue;

                    if (field.key === 'organization_id') {
                        oldDisplayValue = oldWarehouse?.organization_name || oldValue;
                        newDisplayValue = newWarehouse?.organization_name || newValue;
                    }

                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `warehouse_${field.key}`,
                        fieldLabel: `Warehouse - ${field.label}`,
                        oldValue: this.serializeValue(oldDisplayValue),
                        newValue: this.serializeValue(newDisplayValue),
                        changeCategory: ChangeCategory.OTHER,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }


    private async trackWarehouseProductManagementChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldWPM: any,
        newWPM: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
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


    async trackDocumentChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldDocument: any,
        newDocument: any,
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {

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


    private getArrayItemKey(item: any): string {
        if (!item) return 'null';
        if (item.overviewType) return item.overviewType;
        if (item.activityType) return item.activityType;
        if (item.storageType) return item.storageType;
        if (item.id) return item.id;
        return JSON.stringify(item);
    }


    private hasChanged(oldValue: any, newValue: any): boolean {
        if (oldValue === newValue) return false;
        if (oldValue === null && newValue === undefined) return false;
        if (oldValue === undefined && newValue === null) return false;
        if (oldValue === '' && newValue === null) return false;
        if (oldValue === null && newValue === '') return false;

        if (oldValue instanceof Date && newValue instanceof Date) {
            return oldValue.getTime() !== newValue.getTime();
        }
        return true;
    }


    private serializeValue(value: any): string | null {
        if (value === null || value === undefined) return null;
        if (typeof value === 'string') return value;
        if (typeof value === 'boolean') return value.toString();
        if (typeof value === 'number') return value.toString();
        if (value instanceof Date) return value.toISOString();
        return JSON.stringify(value);
    }


    async getVersionHistory(clientId: string): Promise<any[]> {
        const cirRecord = await this.clientInformationRecordRepository.findOne({
            where: { id: clientId },
        });

        if (!cirRecord) {
            return [];
        }

        const versionChanges = await this.cirVersionChangeRepository.find({
            where: { clientInformationRecordId: cirRecord.id },
            order: {
                versionMajor: 'DESC',
                versionMinor: 'DESC',
                createdAt: 'DESC',
            },
            relations: ['creator'],
        });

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
                    comment: change.comment || undefined,
                    changeCount: 0,
                    changes: [],
                });
            }

            const versionData = versionMap.get(versionKey);
            versionData.changeCount++;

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
                }
            }

            versionData.changes.push({
                changeType: change.changeType,
                fieldName: change.fieldName,
                fieldLabel: change.fieldLabel,
                oldValue: oldValue,
                newValue: newValue,
                changeCategory: change.changeCategory,
                comment: change.comment || undefined,
            });
        }

        const result = Array.from(versionMap.values()).sort((a, b) => {
            if (a.versionMajor !== b.versionMajor) {
                return b.versionMajor - a.versionMajor;
            }
            return b.versionMinor - a.versionMinor;
        });

        return result;
    }


    async getVersionChanges(clientRecordId: string, versionMajor: number, versionMinor: number): Promise<CirVersionChangeEntity[]> {
        return this.cirVersionChangeRepository.findByVersion(clientRecordId, versionMajor, versionMinor);
    }


    async getChangesByDocumentNumber(documentNumber: string): Promise<any> {
        return this.cirVersionChangeRepository.findChangesByVersionGrouped(documentNumber);
    }
}
