import { Injectable, Logger } from '@nestjs/common';
import { ProductRepository } from '../repositories';
import { ProductVersionChangeRepository } from '../repositories/product-version-change.repository';
import { ChangeType, ChangeCategory, ProductVersionChangeEntity } from '../entities';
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
export class ProductVersioningService {
    private readonly logger = new Logger(ProductVersioningService.name);

    constructor(
        private readonly productRepository: ProductRepository,
        private readonly productVersionChangeRepository: ProductVersionChangeRepository,
        private readonly auditLogService: AuditLogService,
        private readonly s3Service: S3Service,
    ) { }

    /**
     * Check if a product with given name and client_product_number already exists and return version info
     */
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

    /**
     * Calculate next version (minor resets to 0 and major increments when minor reaches 10)
     */
    calculateNextVersion(currentVersion: VersionInfo): VersionInfo {
        let nextMajor = currentVersion.versionMajor;
        let nextMinor = currentVersion.versionMinor + 1;

        return {
            versionMajor: nextMajor,
            versionMinor: nextMinor,
            versionString: `${nextMajor}.${nextMinor}`,
        };
    }

    /**
     * Create a new version of a product
     * This marks the old version as deleted and creates a new record with incremented version
     */
    async createNewVersion(
        previousProductId: string,
        newData: any,
        userId: string | null,
        manager: EntityManager,
    ): Promise<string> {
        // Get previous version using raw query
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

        // Calculate next version (always minor increment)
        const nextVersion = this.calculateNextVersion({
            versionMajor: previousRecord.version_major,
            versionMinor: previousRecord.version_minor,
            versionString: previousRecord.version_string,
        });

        this.logger.log(
            `Creating new version ${nextVersion.versionString} for product ${previousRecord.product_name}`,
        );

        return previousProductId; // Return for reference
    }

    /**
     * Track changes between two versions
     */
    async trackChanges(
        newProductId: string,
        oldData: any,
        newData: any,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
        manager: EntityManager,
    ): Promise<void> {
        const changes: Partial<ProductVersionChangeEntity>[] = [];

        // Track basic info changes
        this.trackBasicInfoChanges(changes, oldData, newData, newProductId, versionMajor, versionMinor, userId);

        // Track organization roles changes
        await this.trackOrganizationRolesChanges(
            changes,
            oldData.productOrganizationRoles || [],
            newData.productOrganizationRoles || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track testing requirements changes
        await this.trackTestingRequirementsChanges(
            changes,
            oldData.testingRequirements || [],
            newData.testingRequirements || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track sample requirements changes
        await this.trackSampleRequirementsChanges(
            changes,
            oldData.sampleRequirements || [],
            newData.sampleRequirements || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track specifications changes
        await this.trackSpecificationsChanges(
            changes,
            oldData.specifications || [],
            newData.specifications || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track packaging components changes
        await this.trackPackagingComponentsChanges(
            changes,
            oldData.packagingComponents || [],
            newData.packagingComponents || [],
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Track document changes (filename and storage_uri)
        await this.trackDocumentChanges(
            changes,
            oldData.document,
            newData.document,
            newProductId,
            versionMajor,
            versionMinor,
            userId,
        );

        // Save all changes
        if (changes.length > 0) {
            await manager.save('product_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} changes for version ${versionMajor}.${versionMinor}`);

            // Create high-level audit log entry for compliance
            try {
                // Group changes by category for summary
                const categorySummary = changes.reduce((acc, change) => {
                    const category = change.changeCategory || ChangeCategory.BASIC_INFO;
                    acc[category] = (acc[category] || 0) + 1;
                    return acc;
                }, {} as Record<string, number>);

                await this.auditLogService.logUserAction(
                    userId || '',
                    'product',
                    newProductId,
                    AuditAction.PRODUCT_VERSION_UPDATED,
                    AuditOutcome.SUCCESS,
                    {
                        versionMajor,
                        versionMinor,
                        versionString: `${versionMajor}.${versionMinor}`,
                        changeCount: changes.length,
                        categorySummary,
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
                // Log error but don't fail the version tracking
                this.logger.error(`Failed to create audit log for version ${versionMajor}.${versionMinor}`, auditError);
            }
        }
    }

    /**
     * Track only basic info changes (for manual product updates)
     */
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

        // Track only basic info changes
        this.trackBasicInfoChanges(changes, oldData, newData, productId, versionMajor, versionMinor, userId);

        // Save changes if any
        if (changes.length > 0) {
            await manager.save('product_version_changes', changes);
            this.logger.log(`Tracked ${changes.length} basic info changes for version ${versionMajor}.${versionMinor}`);

            // Create high-level audit log entry for compliance
            try {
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
                        categorySummary: {
                            [ChangeCategory.BASIC_INFO]: changes.length,
                        },
                        hasBasicInfoChanges: true,
                    },
                );
                this.logger.log(`Audit log created for Product version ${versionMajor}.${versionMinor}`);
            } catch (auditError) {
                // Log error but don't fail the version tracking
                this.logger.error(`Failed to create audit log for version ${versionMajor}.${versionMinor}`, auditError);
            }
        }
    }

    /**
     * Track basic field changes
     */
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

    /**
     * Track organization roles changes
     */
    private async trackOrganizationRolesChanges(
        changes: Partial<ProductVersionChangeEntity>[],
        oldRoles: any[],
        newRoles: any[],
        productId: string,
        versionMajor: number,
        versionMinor: number,
        userId: string | null | undefined,
    ): Promise<void> {
        // Create maps for easier comparison
        const oldRoleMap = new Map(oldRoles.map(role => [`${role.organizationId}_${role.roleType}`, role]));
        const newRoleMap = new Map(newRoles.map(role => [`${role.organizationId}_${role.roleType}`, role]));


        // Find added roles
        for (const newRole of newRoles) {
            const key = `${newRole.organizationId}_${newRole.role_type}`;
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

        // Find removed roles
        for (const oldRole of oldRoles) {
            const key = `${oldRole.organizationId}_${oldRole.roleType}`;
            if (!newRoleMap.has(key)) {
                changes.push({
                    productId,
                    versionMajor,
                    versionMinor,
                    changeType: ChangeType.REMOVED,
                    fieldName: `organization_role_${oldRole.id}`,
                    fieldLabel: `Organization Role: ${oldRole.organizationName || 'Unknown'}`,
                    oldValue: `${oldRole.organizationName} (${oldRole.roleType})`,
                    newValue: undefined,
                    changeCategory: ChangeCategory.ORGANIZATION_ROLES,
                    createdBy: userId,
                } as Partial<ProductVersionChangeEntity>);
            }
        }
    }

    /**
     * Track testing requirements changes
     */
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

    /**
     * Track sample requirements changes
     */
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

    /**
     * Track specifications changes
     */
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

    /**
     * Track packaging components changes
     */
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

    /**
     * Track array changes (for related entities)
     */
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
        // Convert arrays to comparable format
        const oldSet = new Set(oldArray.map((item) => this.getArrayItemKey(item)));
        const newSet = new Set(newArray.map((item) => this.getArrayItemKey(item)));

        // Find added items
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

        // Find removed items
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
    }

    /**
     * Track document changes (filename and storage_uri)
     */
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

    }

    /**
     * Get unique key for array item comparison
     */
    private getArrayItemKey(item: any): string {
        if (item.id) return item.id;
        if (item.testName) return item.testName;
        if (item.componentName) return item.componentName;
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


    async getVersionHistory(productId: string): Promise<any[]> {


        // Get all version changes for this product
        const versionChanges = await this.productVersionChangeRepository.find({
            where: { productId },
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
                    id: productId,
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
    async getVersionChanges(productId: string, versionMajor: number, versionMinor: number): Promise<ProductVersionChangeEntity[]> {
        return this.productVersionChangeRepository.findByVersion(productId, versionMajor, versionMinor);
    }

    /**
     * Get all changes grouped by version for a product
     */
    async getChangesByProductGrouped(productName: string, clientProductNumber: string): Promise<any> {
        return this.productVersionChangeRepository.findChangesByVersionGrouped(productName, clientProductNumber);
    }
}
