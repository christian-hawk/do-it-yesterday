import { Injectable, Logger } from '@nestjs/common';
import { ClientInformationRecordRepository } from '../repositories';
import { CirVersionChangeRepository } from '../repositories/cir-version-change.repository';
import { ChangeType, ChangeCategory, CirVersionChangeEntity } from '../entities';
import { EntityManager } from 'typeorm';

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

            // Reset minor to 0 and increment major when minor reaches 10
            if (nextMinor >= 10) {
                nextMajor = currentVersion.versionMajor + 1;
                nextMinor = 0;
            }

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
            oldData.warehouse || [],
            newData.warehouse || [],
            newRecordId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Save all changes
        if (changes.length > 0) {
            await manager.save('cir_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} changes for version ${versionMajor}.${versionMinor}`);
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
            { key: 'sopTrainingArrangedBy', label: 'SOP Training Arranged By' },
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
        const configTypes = ['disposition', 'complaints', 'pv', 'recall', 'returns', 'destruction'];
        const configLabels = {
            disposition: 'Disposition Process',
            complaints: 'Complaints Process',
            pv: 'PV Process',
            recall: 'Recall Process',
            returns: 'Returns Process',
            destruction: 'Destruction Process',
        };

        for (const configType of configTypes) {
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
                    oldValue: 'Configuration existed',
                    newValue: undefined,
                    changeCategory: ChangeCategory.PROCESS_CONFIG,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
            // Config updated - compare field by field
            else if (oldConfig && newConfig) {
                const oldConfigStr = JSON.stringify(oldConfig);
                const newConfigStr = JSON.stringify(newConfig);

                if (oldConfigStr !== newConfigStr) {
                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `process_config_${configType}`,
                        fieldLabel: configLabels[configType],
                        oldValue: 'Configuration updated',
                        newValue: 'See details in configuration',
                        changeCategory: ChangeCategory.PROCESS_CONFIG,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
    }

    /**
     * Track warehouse changes
     */
    private async trackWarehouseChanges(
        changes: Partial<CirVersionChangeEntity>[],
        oldWarehouses: any[],
        newWarehouses: any[],
        recordId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Create maps for easier comparison using warehouse_name as key
        const oldWarehouseMap = new Map(oldWarehouses.map(wh => [wh.warehouse_name || wh.id, wh]));
        const newWarehouseMap = new Map(newWarehouses.map(wh => [wh.warehouse_name || wh.id, wh]));

        // Find added warehouses
        for (const newWh of newWarehouses) {
            const key = newWh.warehouse_name || newWh.id;
            if (!oldWarehouseMap.has(key)) {
                const displayValue = newWh.warehouse_name || 'Unnamed Warehouse';

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `warehouse_${newWh.id}`,
                    fieldLabel: `Warehouse: ${displayValue}`,
                    oldValue: undefined,
                    newValue: displayValue,
                    changeCategory: ChangeCategory.OTHER,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find removed warehouses
        for (const oldWh of oldWarehouses) {
            const key = oldWh.warehouse_name || oldWh.id;
            if (!newWarehouseMap.has(key)) {
                const displayValue = oldWh.warehouse_name || 'Unnamed Warehouse';

                changes.push({
                    clientInformationRecordId: recordId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `warehouse_${oldWh.id}`,
                    fieldLabel: `Warehouse: ${displayValue}`,
                    oldValue: displayValue,
                    newValue: undefined,
                    changeCategory: ChangeCategory.OTHER,
                    createdBy: userId,
                } as Partial<CirVersionChangeEntity>);
            }
        }

        // Find updated warehouses
        for (const newWh of newWarehouses) {
            const key = newWh.warehouse_name || newWh.id;
            const oldWh = oldWarehouseMap.get(key);

            if (oldWh) {
                // Compare warehouse details
                const oldWhStr = JSON.stringify(oldWh);
                const newWhStr = JSON.stringify(newWh);

                if (oldWhStr !== newWhStr) {
                    const displayValue = newWh.warehouse_name || 'Unnamed Warehouse';

                    changes.push({
                        clientInformationRecordId: recordId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: `warehouse_${newWh.id}`,
                        fieldLabel: `Warehouse: ${displayValue}`,
                        oldValue: 'Warehouse details updated',
                        newValue: 'See warehouse configuration',
                        changeCategory: ChangeCategory.OTHER,
                        createdBy: userId,
                    } as Partial<CirVersionChangeEntity>);
                }
            }
        }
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
            versionData.changes.push({
                changeType: change.changeType,
                fieldName: change.fieldName,
                fieldLabel: change.fieldLabel,
                oldValue: change.oldValue,
                newValue: change.newValue,
                changeCategory: change.changeCategory,
            });
        }

        // Convert map to array and sort by version (descending)
        return Array.from(versionMap.values()).sort((a, b) => {
            if (a.versionMajor !== b.versionMajor) {
                return b.versionMajor - a.versionMajor;
            }
            return b.versionMinor - a.versionMinor;
        });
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
