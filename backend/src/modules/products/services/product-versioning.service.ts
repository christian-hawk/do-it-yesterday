import { Injectable, Logger } from '@nestjs/common';
import { ProductRepository } from '../repositories';
import { ProductVersionChangeRepository } from '../repositories/product-version-change.repository';
import { ChangeType, ChangeCategory, ProductVersionChangeEntity } from '../entities';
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
export class ProductVersioningService {
    private readonly logger = new Logger(ProductVersioningService.name);

    constructor(
        private readonly productRepository: ProductRepository,
        private readonly productVersionChangeRepository: ProductVersionChangeRepository,
        private readonly auditLogService: AuditLogService,
        private readonly s3Service: S3Service,
    ) { }


    async checkProductExists(productName: string, clientProductNumber: string, mahOrganizationId?: string): Promise<{
        exists: boolean;
        latestVersion?: VersionInfo;
        productId?: string;
    }> {
        const queryConditions: any = {
            productName,
            deletedAt: null,
        };

        if (clientProductNumber) {
            queryConditions.clientProductNumber = clientProductNumber;
        }

        if (mahOrganizationId) {
            queryConditions.mahOrganizationId = mahOrganizationId;
        }

        const existing = await this.productRepository.findOne({
            where: queryConditions,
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
            productId: existing.id,
        };
    }


    calculateNextVersion(currentVersion: VersionInfo): VersionInfo {
        let nextMajor = currentVersion.versionMajor;
        let nextMinor = currentVersion.versionMinor + 1;

        return {
            versionMajor: nextMajor,
            versionMinor: nextMinor,
            versionString: `${nextMajor}.${nextMinor}`,
        };
    }


    async createNewVersion(
        previousProductId: string,
        newData: any,
        userId: string | null,
        manager: EntityManager,
    ): Promise<string> {
        const previousRecords = await manager.query(
            `SELECT id, version_major, version_minor, version_string, product_name, client_product_number 
             FROM products 
             WHERE id = $1 AND deleted_at IS NULL`,
            [previousProductId],
        );

        if (!previousRecords || previousRecords.length === 0) {
            throw new Error(`Previous product version not found: ${previousProductId}`);
        }

        const previousRecord = previousRecords[0];

        const nextVersion = this.calculateNextVersion({
            versionMajor: previousRecord.version_major,
            versionMinor: previousRecord.version_minor,
            versionString: previousRecord.version_string,
        });

        this.logger.log(
            `Creating new version ${nextVersion.versionString} for product ${previousRecord.product_name}`,
        );

        return previousProductId;
    }


    async trackChanges(
        newProductId: string,
        oldData: any,
        newData: any,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
        manager: EntityManager,
        comment?: string,
    ): Promise<void> {
        const changes: Partial<ProductVersionChangeEntity>[] = [];

        this.trackBasicInfoChanges(changes, oldData, newData, newProductId, versionMajor, versionMinor, userId);

        await this.trackOrganizationRolesChanges(
            changes,
            oldData.productOrganizationRoles || [],
            newData.productOrganizationRoles || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackBatchRecordsChanges(
            changes,
            oldData.batchRecords || [],
            newData.batchRecords || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackDeviationsChanges(
            changes,
            oldData.deviations || [],
            newData.deviations || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackChangeControlFormsChanges(
            changes,
            oldData.changeControlForms || [],
            newData.changeControlForms || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackTestingRequirementsChanges(
            changes,
            oldData.testingRequirements || [],
            newData.testingRequirements || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackSampleRequirementsChanges(
            changes,
            oldData.sampleRequirements || [],
            newData.sampleRequirements || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackSpecificationsChanges(
            changes,
            oldData.specifications || [],
            newData.specifications || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackPackagingComponentsChanges(
            changes,
            oldData.packagingComponents || [],
            newData.packagingComponents || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackArrayChanges(
            changes,
            oldData.preservatives || [],
            newData.preservatives || [],
            'preservatives',
            'Preservatives',
            ChangeCategory.OTHER,
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackArrayChanges(
            changes,
            oldData.processValidations || [],
            newData.processValidations || [],
            'processValidations',
            'Process Validations',
            ChangeCategory.OTHER,
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackArrayChanges(
            changes,
            oldData.approvedCarriers || [],
            newData.approvedCarriers || [],
            'approvedCarriers',
            'Approved Carriers',
            ChangeCategory.OTHER,
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        await this.trackDocumentChanges(
            changes,
            oldData.document,
            newData.document,
            newProductId,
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
            await manager.save('product_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} changes for version ${versionMajor}.${versionMinor}`);

            await this.logVersionUpdateAudit(
                userId,
                newProductId,
                versionMajor,
                versionMinor,
                changes
            );
        }
    }


    async trackBasicInfoChangesOnly(
        productId: string,
        oldData: any,
        newData: any,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
        manager: EntityManager,
    ): Promise<void> {
        const changes: Partial<ProductVersionChangeEntity>[] = [];

        this.trackBasicInfoChanges(changes, oldData, newData, productId, versionMajor, versionMinor, userId);

        if (changes.length > 0) {
            await manager.save('product_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} basic info changes for version ${versionMajor}.${versionMinor}`);

            await this.logVersionUpdateAudit(
                userId,
                productId,
                versionMajor,
                versionMinor,
                changes
            );
        }
    }

    /**
     * Public method to log audit event for version update
     */
    async logVersionUpdateAudit(
        userId: string | null | undefined,
        productId: string,
        versionMajor: number,
        versionMinor: number,
        changes: Partial<ProductVersionChangeEntity>[],
    ): Promise<void> {
        try {
            const categorySummary = changes.reduce((acc, change) => {
                const category = change.changeCategory || ChangeCategory.BASIC_INFO;
                acc[category] = (acc[category] || 0) + 1;
                return acc;
            }, {} as Record<string, number>);

            // Extract changed field names for the audit log payload (unique list)
            const changedFields = Array.from(new Set(changes.map(c => c.fieldName).filter(f => f)));

            await this.auditLogService.logUserAction(
                userId || '',
                'product',
                productId,
                AuditAction.PRODUCT_VERSION_UPDATED,
                AuditOutcome.SUCCESS,
                {
                    versionMajor,
                    versionMinor,
                    versionString: `${versionMajor}.${versionMinor}`,
                    changeCount: changes.length,
                    categorySummary,
                    changedFields, // Added list of changed fields
                    hasBasicInfoChanges: changes.some(c => c.changeCategory === ChangeCategory.BASIC_INFO),
                    hasOrganizationRoleChanges: changes.some(c => c.changeCategory === ChangeCategory.ORGANIZATION_ROLES),
                    hasTestingRequirementsChanges: changes.some(c => c.changeCategory === ChangeCategory.TESTING_REQUIREMENTS),
                    hasSampleRequirementsChanges: changes.some(c => c.changeCategory === ChangeCategory.SAMPLE_REQUIREMENTS),
                    hasSpecificationsChanges: changes.some(c => c.changeCategory === ChangeCategory.SPECIFICATIONS),
                    hasPackagingComponentsChanges: changes.some(c => c.changeCategory === ChangeCategory.PACKAGING_COMPONENTS),
                },
            );
            this.logger.log(`Audit log created for Product version ${versionMajor}.${versionMinor}`);
        } catch (auditError) {
            this.logger.error(`Failed to create audit log for version ${versionMajor}.${versionMinor}`, auditError);
        }
    }


    private trackBasicInfoChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldData: any,
        newData: any,
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): void {
        const fieldsToTrack = [
            { key: 'product_name', label: 'Product Name' },
            { key: 'alternate_name', label: 'Alternate Name' },
            { key: 'client_product_number', label: 'Client Product Number' },
            { key: 'size', label: 'Size' },
            { key: 'size_unit', label: 'Size Unit' },
            { key: 'dosage_form', label: 'Dosage Form' },
            { key: 'din', label: 'DIN' },
            { key: 'npn', label: 'NPN' },
            { key: 'active_ingredients', label: 'Active Ingredients' },
            { key: 'dosage_strength', label: 'Dosage Strength' },
            { key: 'shelf_lifeMonths', label: 'Shelf Life (Months)' },
            { key: 'schedule', label: 'Schedule' },
            { key: 'labelled_storage_conditions', label: 'Storage Conditions' },
            { key: 'batch_sizes', label: 'Batch Sizes' },
            { key: 'general_comments', label: 'General Comments' },
            { key: 'discontinuation_notes', label: 'Discontinuation Notes' },
            { key: 'discontinuation_status', label: 'Discontinuation Status' },
            { key: 'mra_status', label: 'MRA Status' },
            { key: 'pics_status', label: 'PICS Status' },
            { key: 'qc_gvp_responsible_for_pv', label: 'QC GVP Responsible for PV' },
            { key: 'qc_regulatory_responsible_for_product_lifecycle', label: 'QC Regulatory Responsible for Product Lifecycle' },
            { key: 'uic_description', label: 'UIC Description' },
            { key: 'uic_expiry', label: 'UIC Expiry' }

        ];




        for (const field of fieldsToTrack) {
            const oldValue = oldData[field.key];
            const newValue = newData[field.key];

            if (this.hasChanged(oldValue, newValue)) {
                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: oldValue === undefined || oldValue === null ? ChangeType.CREATED : ChangeType.UPDATED,
                    fieldName: field.key,
                    fieldLabel: field.label,
                    oldValue: this.serializeValue(oldValue) || undefined,
                    newValue: this.serializeValue(newValue) || undefined,
                    changeCategory: ChangeCategory.BASIC_INFO,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }
    }


    private async trackOrganizationRolesChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldRoles: any[],
        newRoles: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldRoleMap = new Map(oldRoles.map(role => [`${role.organizationName}_${role.role_type}`, role]));
        const newRoleMap = new Map(newRoles.map(role => [`${role.organizationName}_${role.role_type}`, role]));


        for (const newRole of newRoles) {
            const key = `${newRole.organizationName}_${newRole.role_type}`;
            if (!oldRoleMap.has(key)) {
                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName: `organization_role_${newRole.id}`,
                    fieldLabel: `Organization Role: ${newRole.organizationName || 'Unknown'}`,
                    oldValue: undefined,
                    newValue: `${newRole.organizationName} (${newRole.role_type})`,
                    changeCategory: ChangeCategory.ORGANIZATION_ROLES,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }

        for (const oldRole of oldRoles) {
            const key = `${oldRole.organizationName}_${oldRole.role_type}`;
            if (!newRoleMap.has(key)) {
                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `organization_role_${oldRole.id}`,
                    fieldLabel: `Organization Role: ${oldRole.organizationName || 'Unknown'}`,
                    oldValue: `${oldRole.organizationName} (${oldRole.role_type})`,
                    newValue: undefined,
                    changeCategory: ChangeCategory.ORGANIZATION_ROLES,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }

        for (const [key, oldRole] of oldRoleMap.entries()) {
            const newRole = newRoleMap.get(key);
            if (!newRole) continue;

            const roleLabel = `${oldRole.organizationName || 'Unknown'} (${oldRole.role_type})`;
            const fieldsToTrack: Array<{ key: string; label: string }> = [
                { key: 'is_primary_for_role', label: 'Is Primary For Role' },
                { key: 'notes', label: 'Notes' },
            ];

            for (const field of fieldsToTrack) {
                const oldValue = oldRole?.[field.key];
                const newValue = newRole?.[field.key];

                if (this.hasChanged(oldValue, newValue)) {
                    changes.push({
                        productId,
                        versionMajor,
                        versionMinor,
                        changeType: ChangeType.UPDATED,
                        fieldName: this.truncate(`${'organizationRoles'}.${oldRole.id}.${field.key}`),
                        fieldLabel: this.truncate(`Organization Role: ${roleLabel} - ${field.label}`),
                        oldValue: this.serializeValue(oldValue) || undefined,
                        newValue: this.serializeValue(newValue) || undefined,
                        changeCategory: ChangeCategory.ORGANIZATION_ROLES,
                        createdBy: userId,
                    } as Partial<ProductVersionChangeEntity>);
                }
            }
        }
    }


    private async trackTestingRequirementsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldRequirements: any[],
        newRequirements: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldRequirements,
            newRequirements,
            'testingRequirements',
            'Testing Requirements',
            ChangeCategory.TESTING_REQUIREMENTS,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackChangeControlFormsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldForms: any[],
        newForms: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldForms,
            newForms,
            'changeControlForms',
            'Change Control Forms',
            ChangeCategory.OTHER,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackDeviationsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldDeviations: any[],
        newDeviations: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldDeviations,
            newDeviations,
            'deviations',
            'Deviations',
            ChangeCategory.OTHER,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackBatchRecordsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldRecords: any[],
        newRecords: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldRecords,
            newRecords,
            'batchRecords',
            'Batch Records',
            ChangeCategory.OTHER,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackSampleRequirementsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldRequirements: any[],
        newRequirements: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldRequirements,
            newRequirements,
            'sampleRequirements',
            'Sample Requirements',
            ChangeCategory.SAMPLE_REQUIREMENTS,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackSpecificationsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldSpecs: any[],
        newSpecs: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldSpecs,
            newSpecs,
            'specifications',
            'Specifications',
            ChangeCategory.SPECIFICATIONS,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackPackagingComponentsChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldComponents: any[],
        newComponents: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        await this.trackArrayChanges(
            changes,
            oldComponents,
            newComponents,
            'packagingComponents',
            'Packaging Components',
            ChangeCategory.PACKAGING_COMPONENTS,
            productId,
            versionMajor,
            versionMinor,
            userId,
        );
    }


    private async trackArrayChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldArray: any[],
        newArray: any[],
        fieldName: string,
        fieldLabel: string,
        category: ChangeCategory,
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        const oldSet = new Set(oldArray.map((item) => this.getArrayItemKey(item)));
        const newSet = new Set(newArray.map((item) => this.getArrayItemKey(item)));

        const oldMap = new Map(oldArray.map((item) => [this.getArrayItemKey(item), item] as const));
        const newMap = new Map(newArray.map((item) => [this.getArrayItemKey(item), item] as const));

        for (const item of newArray) {
            const key = this.getArrayItemKey(item);
            if (!oldSet.has(key)) {
                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.ADDED,
                    fieldName,
                    fieldLabel,
                    oldValue: undefined,
                    newValue: this.serializeValue(item) || undefined,
                    changeCategory: category,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }

        for (const item of oldArray) {
            const key = this.getArrayItemKey(item);
            if (!newSet.has(key)) {
                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName,
                    fieldLabel,
                    oldValue: this.serializeValue(item) || undefined,
                    newValue: undefined,
                    changeCategory: category,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }

        const ignoredKeys = new Set([
            'id',
            'product_id',
            'productId',
            'created_at',
            'updated_at',
            'deleted_at',
            'createdAt',
            'updatedAt',
            'deletedAt',
        ]);

        if (fieldName === 'testingRequirements') {
            ignoredKeys.add('testing_organization_name');
        }

        for (const [key, oldItem] of oldMap.entries()) {
            const newItem = newMap.get(key);
            if (!newItem) continue;

            const fields = new Set<string>([...Object.keys(oldItem || {}), ...Object.keys(newItem || {})]);
            const itemLabel = this.getArrayItemLabel(fieldName, oldItem, key);

            for (const field of fields) {
                if (ignoredKeys.has(field)) continue;

                const oldValue = oldItem?.[field];
                const newValue = newItem?.[field];

                if (!this.hasChanged(oldValue, newValue)) continue;

                let oldDisplayValue = oldValue;
                let newDisplayValue = newValue;

                if (fieldName === 'testingRequirements' && field === 'testing_organization_id') {
                    oldDisplayValue = oldItem?.testing_organization_name || oldValue;
                    newDisplayValue = newItem?.testing_organization_name || newValue;
                }

                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.UPDATED,
                    fieldName: this.truncate(`${fieldName}.${key}.${field}`),
                    fieldLabel: this.truncate(
                        `${fieldLabel}${itemLabel ? ` (${itemLabel})` : ''} - ${this.humanizeFieldName(field)}`,
                    ),
                    oldValue: this.serializeValue(oldDisplayValue) || undefined,
                    newValue: this.serializeValue(newDisplayValue) || undefined,
                    changeCategory: category,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }
    }

    private getArrayItemLabel(arrayFieldName: string, item: any, fallbackKey: string): string {
        switch (arrayFieldName) {
            case 'testingRequirements':
                return item?.test_method || item?.test_type || item?.testName || fallbackKey;
            case 'sampleRequirements':
                return item?.package_size || fallbackKey;
            case 'batchRecords':
                return item?.batch_number || fallbackKey;
            case 'deviations':
                return item?.deviation_number || fallbackKey;
            case 'changeControlForms':
                return item?.ccf_number || fallbackKey;
            case 'preservatives':
                return item?.name || fallbackKey;
            case 'processValidations':
                return item?.protocol_number || item?.report_number || fallbackKey;
            case 'approvedCarriers':
                return item?.transportation_provider_name || item?.warehouse_detail_id || fallbackKey;
            default:
                return fallbackKey;
        }
    }

    private humanizeFieldName(fieldName: string): string {
        const withSpaces = fieldName
            .replaceAll(/_/g, ' ')
            .replaceAll(/([a-z])([A-Z])/g, '$1 $2')
            .trim();

        return withSpaces
            .split(' ')
            .filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }

    private truncate(value: string, maxLength: number = 255): string {
        if (!value) return value;
        return value.length <= maxLength ? value : value.slice(0, maxLength);
    }


    async trackDocumentChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldDocument: any,
        newDocument: any,
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {

        changes.push({
            productId,
            versionMajor,
            versionMinor,
            changeType: oldDocument?.filename ? ChangeType.UPDATED : ChangeType.CREATED,
            fieldName: 'document_filename',
            fieldLabel: 'Document Filename',
            oldValue: undefined,
            newValue: newDocument?.filename || undefined,
            changeCategory: ChangeCategory.BASIC_INFO,
            createdBy: userId,
        } as Partial<ProductVersionChangeEntity>);



        changes.push({
            productId,
            versionMajor,
            versionMinor,
            changeType: oldDocument?.storageUri ? ChangeType.UPDATED : ChangeType.CREATED,
            fieldName: 'document_storage_uri',
            fieldLabel: 'Document Storage URI',
            oldValue: undefined,
            newValue: newDocument?.storageUri || undefined,
            changeCategory: ChangeCategory.BASIC_INFO,
            createdBy: userId,
        } as Partial<ProductVersionChangeEntity>);

        // Track document type (FPS vs MPD)
        if (newDocument?.documentType) {
            changes.push({
                productId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.CREATED,
                fieldName: 'document_type',
                fieldLabel: 'Document Type',
                oldValue: undefined,
                newValue: newDocument.documentType,
                changeCategory: ChangeCategory.BASIC_INFO,
                createdBy: userId,
            } as Partial<ProductVersionChangeEntity>);
        }

        // Track FPS document metadata (title, version, number)
        if (newDocument?.documentTitle) {
            changes.push({
                productId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.CREATED,
                fieldName: 'fps_document_title',
                fieldLabel: 'FPS Document Title',
                oldValue: undefined,
                newValue: newDocument.documentTitle,
                changeCategory: ChangeCategory.BASIC_INFO,
                createdBy: userId,
            } as Partial<ProductVersionChangeEntity>);
        }

        if (newDocument?.documentVersion) {
            changes.push({
                productId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.CREATED,
                fieldName: 'fps_document_version',
                fieldLabel: 'FPS Document Version',
                oldValue: undefined,
                newValue: newDocument.documentVersion,
                changeCategory: ChangeCategory.BASIC_INFO,
                createdBy: userId,
            } as Partial<ProductVersionChangeEntity>);
        }

        if (newDocument?.documentNumber) {
            changes.push({
                productId,
                versionMajor,
                versionMinor,
                changeType: ChangeType.CREATED,
                fieldName: 'fps_document_number',
                fieldLabel: 'FPS Document Number',
                oldValue: undefined,
                newValue: newDocument.documentNumber,
                changeCategory: ChangeCategory.BASIC_INFO,
                createdBy: userId,
            } as Partial<ProductVersionChangeEntity>);
        }

    }


    private getArrayItemKey(item: any): string {
        if (item.id) return item.id;
        if (item.testName) return item.testName;
        if (item.componentName) return item.componentName;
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

        if (typeof value === 'object') {
            const { id, ...rest } = value;
            return JSON.stringify(rest);
        }
        return JSON.stringify(value);
    }


    async getVersionHistory(productId: string): Promise<any[]> {


        const versionChanges = await this.productVersionChangeRepository.find({
            where: { productId },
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
                    id: productId,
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

        return Array.from(versionMap.values()).sort((a, b) => {
            if (a.versionMajor !== b.versionMajor) {
                return b.versionMajor - a.versionMajor;
            }
            return b.versionMinor - a.versionMinor;
        });
    }


    async getVersionChanges(productId: string, versionMajor: number, versionMinor: number): Promise<ProductVersionChangeEntity[]> {
        return this.productVersionChangeRepository.findByVersion(productId, versionMajor, versionMinor);
    }


    async getChangesByProductGrouped(productName: string, clientProductNumber: string): Promise<any> {
        return this.productVersionChangeRepository.findChangesByVersionGrouped(productName, clientProductNumber);
    }
}
