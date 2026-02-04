import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { FormSectionType } from './form-section.interface';
import { FormManagerService } from './form-manager.service';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { CirAssociationService } from './cir-association.service';
import { EntityType } from '@qc/shared';

@Injectable({
    providedIn: 'root',
})
export class CirSaveService {
    constructor(
        private formManagerService: FormManagerService,
        private clientRecordsService: ClientRecordsService,
        private associationService: CirAssociationService,
    ) { }

    async saveRecord(isCreating: boolean, editingRecordId?: string | null, versionUpgrade?: any): Promise<any> {
        const formData = this.formManagerService.getFormData();

        const basicInfo = formData[FormSectionType.BASIC_INFORMATION];

        if (!basicInfo) {
            throw new Error('Basic information is required');
        }

        let savedRecord: any;

        if (isCreating) {
            const requestData = this.formManagerService.getFormDataForApi(isCreating);
            if (!requestData) {
                throw new Error('Failed to get form data for API');
            }

            if (requestData.asOfDate) {
                requestData.asOfDate = this.formatDateForApi(requestData.asOfDate);
            }

            savedRecord = await this.clientRecordsService.createClientRecord(requestData).toPromise();
        } else {
            const bulkUpdatePayload = this.buildBulkUpdatePayload(formData, versionUpgrade);
            savedRecord = await this.clientRecordsService.bulkUpdateClientRecord(editingRecordId!, bulkUpdatePayload).toPromise();

            setTimeout(() => {
                this.formManagerService.formData$
                    .subscribe((currentFormData) => {
                        this.formManagerService.setBaselineData(currentFormData);
                    })
                    .unsubscribe();
            }, 100);
        }

        return savedRecord;
    }


    private buildBulkUpdatePayload(formData: any, versionUpgrade?: any): any {
        const payload: any = {};

        const basicInfo = formData[FormSectionType.BASIC_INFORMATION];
        if (basicInfo && this.formManagerService.isSectionChanged(FormSectionType.BASIC_INFORMATION)) {
            const requestData = this.formManagerService.getFormDataForApi(true);
            if (!requestData) {
                throw new Error('Failed to get form data for API');
            }

            if (requestData.asOfDate) {
                requestData.asOfDate = this.formatDateForApi(requestData.asOfDate);
            }
            payload.basicInformation = {
                ...requestData
            };
        }

        const regulatoryDetails = formData[FormSectionType.REGULATORY_DETAILS];
        if (regulatoryDetails && this.formManagerService.isSectionChanged(FormSectionType.REGULATORY_DETAILS)) {
            const cleanedData = { ...regulatoryDetails };

            if (cleanedData.comments === '') {
                cleanedData.comments = null;
            }
            if (cleanedData.notes === '') {
                cleanedData.notes = null;
            }

            payload.regulatoryDetails = cleanedData;
        }

        if (versionUpgrade) {
            payload.versionUpgrade = {
                upgradeMajor: versionUpgrade.upgradeMajor,
                targetVersion: versionUpgrade.targetVersion,
                comment: versionUpgrade.comment,
            };
        }

        payload.organizations = this.buildSectionOperations(formData, 'organizations');
        payload.products = this.buildSectionOperations(formData, 'products');
        payload.contacts = this.buildContactOperations(formData);

        payload.dispositionProcessConfigs = this.buildProcessConfigOperations(formData, 'disposition-process');
        payload.complaintsProcessConfigs = this.buildProcessConfigOperations(formData, 'complaints-process');
        payload.pvProcessConfigs = this.buildProcessConfigOperations(formData, 'pv-process');
        payload.tempExcursionPostReleaseConfigs = this.buildProcessConfigOperations(formData, 'temp-excursion-post-release');
        payload.returnsProcessConfigs = this.buildProcessConfigOperations(formData, 'returns-process');
        payload.destructionProcessConfigs = this.buildProcessConfigOperations(formData, 'destruction-process');
        payload.hcLotReleaseConfigs = this.buildProcessConfigOperations(formData, 'hc-lot-release');
        payload.medicalDeviceReleaseConfigs = this.buildProcessConfigOperations(formData, 'medical-device-release');
        payload.mandatoryProblemReportingConfigs = this.buildProcessConfigOperations(formData, 'mandatory-problem-reporting');
        payload.shippingProcessConfigs = this.buildProcessConfigOperations(formData, 'shipping-process');

        payload.warehouseDetails = this.buildWarehouseDetailsOperations(formData);
        payload.documentApprovals = this.buildDocumentApprovalOperations(formData);
        payload.recallProcessConfigs = this.buildRecallProcessOperations(formData);

        return payload;
    }


    private buildSectionOperations(formData: any, sectionType: 'organizations' | 'products'): any {
        const operations: any = {
            create: [],
            update: [],
            associate: [],
            disassociate: []
        };

        let hasOperations = false;

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (!sectionId.startsWith(sectionType)) continue;

            const data: any = sectionData;
            if (!data) continue;


            if (data._isNew && !data.id) {
                const createData = { ...data };
                delete createData._isNew;
                delete createData._justAssociated;
                delete createData._isUpdated;
                operations.create.push(createData);
                hasOperations = true;
            } else if (data.id && (data._isUpdated || this.formManagerService.isSectionChanged(sectionId)) && !data._justAssociated) {
                const updateData = { ...data };
                delete updateData._isNew;
                delete updateData._justAssociated;
                delete updateData._isUpdated;
                operations.update.push({ id: data.id, data: updateData });
                hasOperations = true;
            } else if (data.id && data._justAssociated) {
                operations.associate.push(data.id);
                hasOperations = true;
            }
        }

        const removedSections = this.formManagerService.getRemovedSections();
        removedSections.forEach((sectionData, sectionId) => {
            if (sectionId.startsWith(sectionType) && sectionData?.id) {
                operations.disassociate.push(sectionData.id);
                hasOperations = true;
            }
        });

        Object.keys(operations).forEach(key => {
            if (operations[key].length === 0) {
                delete operations[key];
            }
        });

        return hasOperations ? operations : undefined;
    }


    private buildContactOperations(formData: any): any {
        const operations: any = {
            create: [],
            associate: [],
            update: [],
            delete: []
        };

        let hasOperations = false;

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (!sectionId.startsWith('contacts')) continue;

            const data: any = sectionData;
            if (!data) continue;

            const isTempId = typeof data.id === 'string' && data.id.startsWith('temp-');

            if ((data._isNew && !data.entityContactId) || (!data.entityContactId && !data.id) || (isTempId && data._isNew)) {
                operations.create.push({
                    contact: {
                        fullName: data.fullName,
                        email: data.email,
                        phone: data.phone,
                        positionTitle: data.positionTitle,
                    },
                    entityContact: {
                        context: data.context,
                        roleDescription: data.roleDescription,
                    },
                });
                hasOperations = true;
            } else if (data.id && !data.entityContactId && !isTempId) {
                operations.associate.push({
                    contactId: data.id,
                    entityContact: {
                        context: data.context,
                        roleDescription: data.roleDescription,
                    },
                });
                hasOperations = true;
            } else if (
                data.entityContactId &&
                (data._isUpdated || this.formManagerService.isSectionChanged(sectionId))
            ) {
                operations.update.push({
                    entityContactId: data.entityContactId,
                    context: data.context,
                    roleDescription: data.roleDescription,
                    contact: {
                        fullName: data.fullName,
                        email: data.email,
                        phone: data.phone,
                        positionTitle: data.positionTitle,
                    },
                });
                hasOperations = true;
            }
        }

        const removedSections = this.formManagerService.getRemovedSections();
        removedSections.forEach((sectionData, sectionId) => {
            if (sectionId.startsWith('contacts') && sectionData?.entityContactId) {
                operations.delete.push(sectionData.entityContactId);
                hasOperations = true;
            }
        });

        Object.keys(operations).forEach(key => {
            if (operations[key].length === 0) {
                delete operations[key];
            }
        });

        return hasOperations ? operations : undefined;
    }


    private buildProcessConfigOperations(formData: any, prefix: string): any {
        const operations: any = {
            create: [],
            update: [],
            delete: []
        };

        let hasOperations = false;

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (!sectionId.startsWith(prefix)) continue;


            const data: any = sectionData;
            if (!data) continue;

            if (data._isNew || !data.id) {
                const createData = { ...data };
                delete createData._isNew;


                if (prefix === 'disposition-process') {
                    if (createData.contacts && Array.isArray(createData.contacts)) {
                        createData.contacts = this.deduplicateContacts(createData.contacts);
                    }
                    if (!createData.deletedContactIds || !Array.isArray(createData.deletedContactIds)) {
                        delete createData.deletedContactIds;
                    }
                }

                if (prefix === 'complaints-process') {
                    if (!createData.deletedSopIds || !Array.isArray(createData.deletedSopIds)) {
                        delete createData.deletedSopIds;
                    }
                }

                operations.create.push(createData);
                hasOperations = true;
            } else if (data.id && this.formManagerService.isSectionChanged(sectionId)) {
                const updateData = { ...data };
                delete updateData._isNew;


                if (prefix === 'disposition-process') {
                    console.log("disposition config update", updateData)
                    if (updateData.contacts && Array.isArray(updateData.contacts)) {
                        updateData.contacts = this.deduplicateContacts(updateData.contacts);
                    }
                    if (!updateData.deletedContactIds || !Array.isArray(updateData.deletedContactIds)) {
                        delete updateData.deletedContactIds;
                    }
                }

                if (prefix === 'complaints-process') {
                    if (!updateData.deletedSopIds || !Array.isArray(updateData.deletedSopIds)) {
                        delete updateData.deletedSopIds;
                    }
                }

                operations.update.push({ id: data.id, data: updateData });
                hasOperations = true;
            }
        }

        const removedSections = this.formManagerService.getRemovedSections();
        removedSections.forEach((sectionData, sectionId) => {
            if (sectionId.startsWith(prefix) && sectionData?.id) {
                operations.delete.push(sectionData.id);
                hasOperations = true;
            }
        });

        Object.keys(operations).forEach(key => {
            if (operations[key].length === 0) {
                delete operations[key];
            }
        });

        return hasOperations ? operations : undefined;
    }


    private deduplicateContacts(contacts: any[]): any[] {
        const seen = new Map<string, any>();

        for (const contact of contacts) {
            const key = `${contact.contactId || contact.email}-${contact.contactType}`;
            if (!seen.has(key)) {
                seen.set(key, contact);
            }
        }

        return Array.from(seen.values());
    }


    private buildWarehouseDetailsOperations(formData: any): any {
        const operations: any = {
            create: [],
            update: [],
            delete: []
        };

        let hasOperations = false;

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (!sectionId.startsWith('warehouse-details')) continue;

            const data: any = sectionData;
            if (!data) continue;

            if (data._isNew || !data.id) {
                const createData = { ...data };
                delete createData._isNew;

                // Warehouse contacts are handled via createData.contacts array in bulkUpdate.
                // Remove any legacy/direct-save helper fields if present.
                delete createData.warehouseContacts;
                delete createData.warehouseContactId;
                delete createData.newContact;

                operations.create.push(createData);
                hasOperations = true;
            } else if (data.id && this.formManagerService.isSectionChanged(sectionId)) {
                const updateData = { ...data };
                delete updateData._isNew;

                // Warehouse contacts are handled via updateData.contacts array in bulkUpdate.
                // Remove any legacy/direct-save helper fields if present.
                delete updateData.warehouseContacts;
                delete updateData.warehouseContactId;
                delete updateData.newContact;

                operations.update.push({ id: data.id, data: updateData });
                hasOperations = true;
            }
        }

        const removedSections = this.formManagerService.getRemovedSections();
        removedSections.forEach((sectionData, sectionId) => {
            if (sectionId.startsWith('warehouse-details') && sectionData?.id) {
                operations.delete.push(sectionData.id);
                hasOperations = true;
            }
        });

        Object.keys(operations).forEach(key => {
            if (operations[key].length === 0) {
                delete operations[key];
            }
        });

        return hasOperations ? operations : undefined;
    }


    private buildDocumentApprovalOperations(formData: any): any {
        const operations: any = {
            create: [],
            update: [],
        };

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (!sectionId.startsWith('document-approvals')) continue;

            const data: any = sectionData;
            if (!data) continue;

            if (data._isNew && !data.id) {
                const createData = { ...data };
                delete createData._isNew;
                delete createData._isUpdated;
                operations.create.push(createData);
            } else if (data.id && (data._isUpdated || this.formManagerService.isSectionChanged(sectionId))) {
                const updateData = { ...data };
                delete updateData._isNew;
                delete updateData._isUpdated;
                operations.update.push({ id: data.id, data: updateData });
            }
        }

        const removedSections = this.formManagerService.getRemovedSections();
        removedSections.forEach((sectionData, sectionId) => {
            if (sectionId.startsWith('document-approvals') && sectionData?.id) {
                if (!operations.delete) {
                    operations.delete = [];
                }
                operations.delete.push(sectionData.id);
            }
        });

        Object.keys(operations).forEach(key => {
            if (operations[key].length === 0) {
                delete operations[key];
            }
        });

        return Object.keys(operations).length > 0 ? operations : undefined;
    }

    private buildRecallProcessOperations(formData: any): any {
        const operations: any = {
            create: [],
            update: [],
            delete: []
        };

        let hasOperations = false;

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (!sectionId.startsWith('recall-process')) continue;

            const data: any = sectionData;
            if (!data) continue;

            if (data._isNew || !data.id) {
                const createData = { ...data };
                delete createData._isNew;
                delete createData._isUpdated;
                operations.create.push(createData);
                hasOperations = true;
            } else if (data.id && (data._isUpdated || this.formManagerService.isSectionChanged(sectionId))) {
                const updateData = { ...data };
                delete updateData._isNew;
                delete updateData._isUpdated;
                operations.update.push({ id: data.id, data: updateData });
                hasOperations = true;
            }
        }

        const removedSections = this.formManagerService.getRemovedSections();
        removedSections.forEach((sectionData, sectionId) => {
            if (sectionId.startsWith('recall-process') && sectionData?.id) {
                operations.delete.push(sectionData.id);
                hasOperations = true;
            }
        });

        Object.keys(operations).forEach(key => {
            if (operations[key].length === 0) {
                delete operations[key];
            }
        });

        return hasOperations ? operations : undefined;
    }

    async saveAdditionalSections(clientRecordId: string, formData: any): Promise<void> {
        const changedSections = this.formManagerService.getChangedSections();
        if (changedSections.length === 0) {
            return;
        }

        const savePromises: Promise<any>[] = [];
        const currentFormData = this.formManagerService.getFormData();

        for (const [sectionId, sectionData] of Object.entries(currentFormData)) {
            if (sectionId === FormSectionType.BASIC_INFORMATION) {
                continue;
            }
            if (!changedSections.includes(sectionId)) {
                continue;
            }
            const promise = this.saveSectionByType(clientRecordId, sectionId, sectionData);
            if (promise) {
                savePromises.push(promise);
            }
        }

        if (savePromises.length > 0) {
            await Promise.all(savePromises);
        }
    }

    private saveSectionByType(clientRecordId: string, sectionId: string, sectionData: any): Promise<any> | null {
        try {
            if (sectionId.startsWith('organizations')) {
                return this.saveOrganizationSection(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('products')) {
                return this.saveProductSection(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('contacts')) {
                return this.saveContactSection(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('recall-process')) {
                return this.saveRecallProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('disposition-process')) {
                return this.saveDispositionProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('complaints-process')) {
                return this.saveComplaintsProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('pv-process')) {
                return this.savePVProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('temp-excursion-post-release')) {
                return this.saveTempExcursionConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('returns-process')) {
                return this.saveReturnsProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('destruction-process')) {
                return this.saveDestructionProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('hc-lot-release')) {
                return this.saveHCLotReleaseConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('medical-device-release')) {
                return this.saveMedicalDeviceReleaseConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('mandatory-problem-reporting')) {
                return this.saveMandatoryProblemReportingConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('shipping-process')) {
                return this.saveShippingProcessConfig(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('document-approvals')) {
                return this.saveDocumentApprovalSection(clientRecordId, sectionId, sectionData);
            } else if (sectionId.startsWith('warehouse-details')) {
                return this.saveWarehouseDetailsSection(clientRecordId, sectionId, sectionData);
            } else {
                return null;
            }
        } catch (error) {
            throw error;
        }
    }

    private async saveOrganizationSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        if (!sectionData.organizationName || sectionData.organizationName.trim() === '') {
            return;
        }

        if (sectionData.id && this.associationService.isNewAssignment(sectionData, 'organizations')) {
            await this.clientRecordsService.associateOrganization(clientRecordId, sectionData.id).toPromise();
        } else if (sectionData.id && !this.associationService.isNewAssignment(sectionData, 'organizations')) {
            await this.clientRecordsService
                .updateOrganization(sectionData.id, {
                    organizationName: sectionData.organizationName,
                    organizationType: sectionData.organizationType,
                    address: sectionData.address,
                    hasDel: sectionData.hasDel,
                    delNumber: sectionData.delNumber,
                    hasNhpSiteLicence: sectionData.hasNhpSiteLicence,
                    nhpSiteLicence: sectionData.nhpSiteLicence,
                    hasMdel: sectionData.hasMdel,
                    mdelNumber: sectionData.mdelNumber,
                    hasDealersLicence: sectionData.hasDealersLicence,
                    dealersLicence: sectionData.dealersLicence,
                    isLicenseAvailable: sectionData.isLicenseAvailable,
                    qualityAgreement: sectionData.qualityAgreement,
                    isWholesaleLicenseConfirmed: sectionData.isWholesaleLicenseConfirmed,
                    wholesaleLicenseMethod: sectionData.wholesaleLicenseMethod,
                    notes: sectionData.notes,
                    sampleRetentionAnnex: sectionData.sampleRetentionAnnex,
                    sampleRetentionComments: sectionData.sampleRetentionComments,
                    testingServiceApi: sectionData.testingServiceApi,
                    testingServiceId: sectionData.testingServiceId,
                    testingServiceConfirmatory: sectionData.testingServiceConfirmatory,
                    specialLabNotes: sectionData.specialLabNotes,
                    lotReleaseBlockedUntilConfirmatory: sectionData.lotReleaseBlockedUntilConfirmatory,
                    lotReleaseComments: sectionData.lotReleaseComments,
                })
                .toPromise();

        } else if (sectionData.id && sectionData.isAlreadyAssociated) {
            return;
        } else {
            const newOrg: any = await this.clientRecordsService
                .createOrganization({
                    organizationName: sectionData.organizationName,
                    organizationType: sectionData.organizationType,
                    address: sectionData.address,
                    hasDel: sectionData.hasDel,
                    delNumber: sectionData.delNumber,
                    hasNhpSiteLicence: sectionData.hasNhpSiteLicence,
                    nhpSiteLicence: sectionData.nhpSiteLicence,
                    hasMdel: sectionData.hasMdel,
                    mdelNumber: sectionData.mdelNumber,
                    hasDealersLicence: sectionData.hasDealersLicence,
                    dealersLicence: sectionData.dealersLicence,
                    isLicenseAvailable: sectionData.isLicenseAvailable,
                    qualityAgreement: sectionData.qualityAgreement,
                    isWholesaleLicenseConfirmed: sectionData.isWholesaleLicenseConfirmed,
                    wholesaleLicenseMethod: sectionData.wholesaleLicenseMethod,
                    notes: sectionData.notes,
                    sampleRetentionAnnex: sectionData.sampleRetentionAnnex,
                    sampleRetentionComments: sectionData.sampleRetentionComments,
                    testingServiceApi: sectionData.testingServiceApi,
                    testingServiceId: sectionData.testingServiceId,
                    testingServiceConfirmatory: sectionData.testingServiceConfirmatory,
                    specialLabNotes: sectionData.specialLabNotes,
                    lotReleaseBlockedUntilConfirmatory: sectionData.lotReleaseBlockedUntilConfirmatory,
                    lotReleaseComments: sectionData.lotReleaseComments,
                })
                .toPromise();

            const organizationId = newOrg?.id || newOrg?.data?.id;
            if (organizationId) {
                await this.clientRecordsService.associateOrganization(clientRecordId, organizationId).toPromise();
            }
        }
    }

    private async saveProductSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        if (!sectionData.productName || sectionData.productName.trim() === '') {
            return;
        }

        if (sectionData.id && this.associationService.isNewAssignment(sectionData, 'products')) {
            await this.clientRecordsService.associateProduct(clientRecordId, sectionData.id).toPromise();
        } else if (sectionData.id && !this.associationService.isNewAssignment(sectionData, 'products')) {
            await this.clientRecordsService
                .updateProduct(sectionData.id, {
                    productName: sectionData.productName,
                    alternateName: sectionData.alternateName,
                    approvalLaunchNotes: sectionData.approvalLaunchNotes,
                    discontinuationNotes: sectionData.discontinuationNotes,
                })
                .toPromise();
        } else {
            const newProduct: any = await this.clientRecordsService
                .createProduct({
                    productName: sectionData.productName,
                    alternateName: sectionData.alternateName,
                    approvalLaunchNotes: sectionData.approvalLaunchNotes,
                    discontinuationNotes: sectionData.discontinuationNotes,
                })
                .toPromise();

            const productId = newProduct?.id || newProduct?.data?.id;
            if (productId) {
                await this.clientRecordsService.associateProduct(clientRecordId, productId).toPromise();
            }
        }
    }

    private async saveContactSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        if (!sectionData.fullName || sectionData.fullName.trim() === '') {
            return;
        }

        if (this.isContactPartOfOrganization(sectionData.id, sectionData.fullName, sectionData.email)) {
            return;
        }

        const isNewAssignment = this.associationService.isNewAssignment(sectionData, 'contacts');

        if (!sectionData.id) {
            const newContact: any = await this.clientRecordsService
                .createContact({
                    fullName: sectionData.fullName,
                    positionTitle: sectionData.positionTitle,
                    email: sectionData.email,
                    phone: sectionData.phone,
                })
                .toPromise();

            const contactId = newContact?.id || newContact?.data?.id;
            if (contactId) {
                await this.clientRecordsService
                    .createEntityContact({
                        entityId: clientRecordId,
                        entityType: EntityType.CLIENT_RECORD,
                        contactId: contactId,
                        context: sectionData.context,
                        roleDescription: sectionData.roleDescription,
                    })
                    .toPromise();
            }
        } else if (isNewAssignment) {
            await this.clientRecordsService
                .createEntityContact({
                    entityId: clientRecordId,
                    entityType: EntityType.CLIENT_RECORD,
                    contactId: sectionData.id,
                    context: sectionData.context,
                    roleDescription: sectionData.roleDescription,
                })
                .toPromise();
        } else {
            if (sectionData.entityContactId) {
                await this.clientRecordsService
                    .updateEntityContact(sectionData.entityContactId, {
                        context: sectionData.context,
                        roleDescription: sectionData.roleDescription,
                    })
                    .toPromise();
            }
        }
    }

    private isContactPartOfOrganization(contactId?: string, fullName?: string, email?: string): boolean {
        const formData = this.formManagerService.getFormData();

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (sectionId.startsWith('organization-') && sectionData && typeof sectionData === 'object') {
                const orgData = sectionData as any;
                if (orgData.organizationContacts && Array.isArray(orgData.organizationContacts)) {
                    const isFound = orgData.organizationContacts.some((contact: any) => {
                        if (contactId && contact.id === contactId) return true;
                        if (fullName && email && contact.fullName === fullName && contact.email === email) return true;
                        return false;
                    });

                    if (isFound) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    private async saveRecallProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.emergencyContact1Id === '') {
            cleanedData.emergencyContact1Id = null;
        }
        if (cleanedData.emergencyContact2Id === '') {
            cleanedData.emergencyContact2Id = null;
        }
        if (cleanedData.reportingToHcContactId === '') {
            cleanedData.reportingToHcContactId = null;
        }
        if (cleanedData.followUpToHcContactId === '') {
            cleanedData.followUpToHcContactId = null;
        }
        if (cleanedData.notes === '') {
            cleanedData.notes = null;
        }

        if (cleanedData.sops && Array.isArray(cleanedData.sops)) {
            cleanedData.sops = cleanedData.sops
                .map((sopWithRel: any) => {
                    if (sopWithRel?.sopId) {
                        return sopWithRel;
                    }

                    const sop = sopWithRel?.sop?.data || sopWithRel?.sop;
                    if (sop?.id) {
                        return {
                            sopId: sop.id,
                            relationshipId: sopWithRel.relationshipId,
                        };
                    }

                    return null;
                })
                .filter(Boolean);
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateRecallProcessConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createRecallProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveDispositionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.productId === '') {
            cleanedData.productId = null;
        }
        if (cleanedData.qaDocPackageProviderContactId === '') {
            cleanedData.qaDocPackageProviderContactId = null;
        }
        if (cleanedData.receivingDocsProviderContactId === '') {
            cleanedData.receivingDocsProviderContactId = null;
        }
        if (cleanedData.tempDataLoggerContactId === '') {
            cleanedData.tempDataLoggerContactId = null;
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const {
                id,
                productName,
                qaDocPackageProviderContactName,
                receivingDocsProviderContactName,
                tempDataLoggerContactName,
                ...dataWithoutId
            } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateDispositionProcessConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const {
                id,
                productName,
                qaDocPackageProviderContactName,
                receivingDocsProviderContactName,
                tempDataLoggerContactName,
                ...dataWithoutId
            } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createDispositionProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        // Update form data with saved configuration (including ID)
        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveComplaintsProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.intakeReportOrganizationId === '') {
            cleanedData.intakeReportOrganizationId = null;
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateComplaintsProcessConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createComplaintsProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }

        await this.enrichComplaintsConfigWithOrganizations(sectionId, savedConfig);
    }

    private async savePVProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.aeAssessmentOrganizationId === '') {
            cleanedData.aeAssessmentOrganizationId = null;
        }
        if (cleanedData.aeReportingEmail === '') {
            cleanedData.aeReportingEmail = null;
        }
        if (cleanedData.pmsOrganizationId === '') {
            cleanedData.pmsOrganizationId = null;
        }
        if (cleanedData.pmsEmail === '') {
            cleanedData.pmsEmail = null;
        }
        if (cleanedData.literatureSearchOrganizationId === '') {
            cleanedData.literatureSearchOrganizationId = null;
        }
        if (cleanedData.gvpSelfInspectionFrequency === '') {
            cleanedData.gvpSelfInspectionFrequency = null;
        }
        if (cleanedData.notes === '') {
            cleanedData.notes = null;
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updatePVProcessConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createPVProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }

        await this.enrichPVConfigWithOrganizations(sectionId, savedConfig);
    }

    private async saveTempExcursionConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.intakeOrganizationId === '') {
            cleanedData.intakeOrganizationId = null;
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateTempExcursionPostReleaseConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createTempExcursionPostReleaseConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }

        await this.enrichTempExcursionConfigWithOrganizations(sectionId, savedConfig);
    }

    private async saveReturnsProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        let savedConfig: any;
        if (sectionData.id) {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateReturnsProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createReturnsProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveDestructionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        let savedConfig: any;
        if (sectionData.id) {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateDestructionProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createDestructionProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveHCLotReleaseConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.productId === '') {
            cleanedData.productId = null;
        }
        if (cleanedData.submittedBy === '') {
            cleanedData.submittedBy = null;
        }
        if (cleanedData.submissionEmailTo === '') {
            cleanedData.submissionEmailTo = null;
        }
        if (cleanedData.notes === '') {
            cleanedData.notes = null;
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateHCLotReleaseConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createHCLotReleaseConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveMedicalDeviceReleaseConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        let savedConfig: any;
        if (sectionData.id) {
            const { id, ...dataWithoutId } = sectionData;
            await this.clientRecordsService
                .updateMedicalDeviceReleaseConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createMedicalDeviceReleaseConfig(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = savedConfig?.data?.id || savedConfig?.id;
        }
    }

    private async saveMandatoryProblemReportingConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        let savedConfig: any;
        if (sectionData.id) {
            const { id, ...dataWithoutId } = sectionData;
            await this.clientRecordsService
                .updateMandatoryProblemReportingConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createMandatoryProblemReportingConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveShippingProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        const cleanedData = { ...sectionData };

        // Clean UUID fields
        if (cleanedData.warehouseDetailId === '') {
            cleanedData.warehouseDetailId = null;
        }
        if (cleanedData.productId === '') {
            cleanedData.productId = null;
        }
        if (cleanedData.logisticsContactId === '') {
            cleanedData.logisticsContactId = null;
        }

        // Clean enum field
        if (cleanedData.loggerLocation === '') {
            cleanedData.loggerLocation = null;
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateShippingProcessConfig(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createShippingProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveDocumentApprovalSection(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        if (sectionData.id) {
            await this.clientRecordsService
                .updateDocumentApproval(clientRecordId, sectionData.id, {
                    signerName: sectionData.signerName,
                    signedBy: sectionData.signedBy,
                    signingReason: sectionData.signingReason,
                    signingTime: sectionData.signingTime ? sectionData.signingTime.toISOString() : undefined,
                    signatureHash: sectionData.signatureHash,
                })
                .toPromise();
        } else {
            await this.clientRecordsService
                .createDocumentApproval(clientRecordId, {
                    signerName: sectionData.signerName,
                    signedBy: sectionData.signedBy,
                    signingReason: sectionData.signingReason,
                    signingTime: sectionData.signingTime ? sectionData.signingTime.toISOString() : undefined,
                    signatureHash: sectionData.signatureHash,
                })
                .toPromise();
        }
    }

    private async saveWarehouseDetailsSection(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.organizationId === '') {
            cleanedData.organizationId = null;
        }
        if (cleanedData.warehouseContactId === '') {
            cleanedData.warehouseContactId = null;
        }

        if (!Array.isArray(cleanedData.contacts)) {
            cleanedData.contacts = [];
        }

        let savedConfig: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .updateWarehouseDetails(clientRecordId, cleanedData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            savedConfig = await this.clientRecordsService
                .createWarehouseDetails(clientRecordId, dataWithoutId)
                .toPromise();
        }

        if (savedConfig) {
            const updatedData = { ...sectionData, id: savedConfig?.data?.id || savedConfig?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private formatDateForApi(date: Date | string): string {
        if (!date) return '';
        const d = new Date(date);
        return d.toISOString().split('T')[0];
    }

    private async enrichPVConfigWithOrganizations(sectionId: string, savedConfig: any): Promise<void> {
        try {
            const config = savedConfig?.data || savedConfig;
            if (!config) return;

            const allOrganizations = await this.clientRecordsService.getAllOrganizations().toPromise();

            if (!allOrganizations || !Array.isArray(allOrganizations)) {
                return;
            }

            const enrichedData: any = { ...config };

            if (config.aeAssessmentOrganizationId) {
                const org = allOrganizations.find((o) => o.id === config.aeAssessmentOrganizationId);
                if (org) {
                    enrichedData.aeAssessmentOrganization = org;
                }
            }

            if (config.pmsOrganizationId) {
                const org = allOrganizations.find((o) => o.id === config.pmsOrganizationId);
                if (org) {
                    enrichedData.pmsOrganization = org;
                }
            }

            if (config.literatureSearchOrganizationId) {
                const org = allOrganizations.find((o) => o.id === config.literatureSearchOrganizationId);
                if (org) {
                    enrichedData.literatureSearchOrganization = org;
                }
            }

            this.formManagerService.updateSectionData(sectionId, enrichedData);
        } catch (error) { }
    }

    private async enrichComplaintsConfigWithOrganizations(sectionId: string, savedConfig: any): Promise<void> {
        try {
            const config = savedConfig?.data || savedConfig;
            if (!config) return;

            const allOrganizations = await this.clientRecordsService.getAllOrganizations().toPromise();

            if (!allOrganizations || !Array.isArray(allOrganizations)) {
                return;
            }

            const enrichedData: any = { ...config };

            if (config.intakeReportOrganizationId) {
                const org = allOrganizations.find((o) => o.id === config.intakeReportOrganizationId);
                if (org) {
                    enrichedData.intakeReportOrganization = org;
                }
            }

            this.formManagerService.updateSectionData(sectionId, enrichedData);
        } catch (error) { }
    }

    private async enrichTempExcursionConfigWithOrganizations(sectionId: string, savedConfig: any): Promise<void> {
        try {
            const config = savedConfig?.data || savedConfig;
            if (!config) return;

            const enrichedData: any = { ...config };

            if (config.intakeOrganizationId) {
                try {
                    const org = await this.clientRecordsService
                        .getOrganization(config.intakeOrganizationId)
                        .toPromise();
                    if (org) {
                        enrichedData.intakeOrganization = org;
                    }
                } catch (error) { }
            }

            this.formManagerService.updateSectionData(sectionId, enrichedData);
        } catch (error) { }
    }
}
