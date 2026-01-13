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

    async saveRecord(isCreating: boolean, editingRecordId?: string | null): Promise<any> {
        const formData = this.formManagerService.getFormData();
        const basicInfo = formData[FormSectionType.BASIC_INFORMATION];

        if (!basicInfo) {
            throw new Error('Basic information is required');
        }

        const requestData = this.formManagerService.getFormDataForApi(isCreating);
        if (!requestData) {
            throw new Error('Failed to get form data for API');
        }

        if (requestData.asOfDate) {
            requestData.asOfDate = this.formatDateForApi(requestData.asOfDate);
        }

        let savedRecord: any;

        if (isCreating) {
            savedRecord = await this.clientRecordsService.createClientRecord(requestData).toPromise();
        } else {
            const basicInfoChanged = this.formManagerService.isSectionChanged(FormSectionType.BASIC_INFORMATION);

            if (basicInfoChanged) {
                savedRecord = await this.clientRecordsService
                    .updateClientRecord(editingRecordId!, requestData)
                    .toPromise();
            } else {
                savedRecord = { data: { id: editingRecordId } };
            }
        }

        const finalRecordId = savedRecord?.data?.id || savedRecord?.id;
        if (finalRecordId) {
            await this.saveAdditionalSections(finalRecordId, formData);

            if (!isCreating) {
                setTimeout(() => {
                    this.formManagerService.formData$
                        .subscribe((currentFormData) => {
                            this.formManagerService.setBaselineData(currentFormData);
                        })
                        .unsubscribe();
                }, 100);
            }
        }

        return savedRecord;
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
            } else if (sectionId.startsWith('regulatory-details')) {
                return this.saveRegulatoryDetails(clientRecordId, sectionId, sectionData);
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

        const contactsFromSectionData =
            (Array.isArray(sectionData.organizationContacts) && sectionData.organizationContacts) ||
            (Array.isArray(sectionData.contacts) && sectionData.contacts) ||
            null;

        if (sectionData.id && this.associationService.isNewAssignment(sectionData, 'organizations')) {
            await this.clientRecordsService.associateOrganization(clientRecordId, sectionData.id).toPromise();
            if (contactsFromSectionData) {
                await this.syncOrganizationContactsInDatabase(sectionData.id, contactsFromSectionData);
            }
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

            if (contactsFromSectionData) {
                await this.syncOrganizationContactsInDatabase(sectionData.id, contactsFromSectionData);
            }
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
                if (contactsFromSectionData) {
                    await this.syncOrganizationContactsInDatabase(organizationId, contactsFromSectionData);
                }
                await this.clientRecordsService.associateOrganization(clientRecordId, organizationId).toPromise();
            }
        }
    }

    private async syncOrganizationContactsInDatabase(organizationId: string, desiredContacts: any[]): Promise<void> {
        if (!organizationId) return;

        const desiredById = new Map<string, any>();
        for (const c of desiredContacts || []) {
            if (c?.id) {
                desiredById.set(c.id, c);
            }
        }

        let existingContacts: any[] = [];
        try {
            existingContacts = (await this.clientRecordsService.getContactsForOrganization(organizationId).toPromise()) || [];
        } catch (error) {
            existingContacts = [];
        }

        const existingById = new Map<string, any>();
        for (const c of existingContacts || []) {
            if (c?.id) {
                existingById.set(c.id, c);
            }
        }

        for (const [contactId, desired] of desiredById.entries()) {
            const existing = existingById.get(contactId);
            if (!existing) {
                try {
                    await this.clientRecordsService
                        .addContactToOrganization(organizationId, contactId, desired?.roleDescription, desired?.context)
                        .toPromise();
                } catch (error) { }
                continue;
            }

            const roleChanged = (existing?.roleDescription || '') !== (desired?.roleDescription || '');
            const contextChanged = (existing?.context || '') !== (desired?.context || '');
            if (roleChanged || contextChanged) {
                try {
                    await this.clientRecordsService
                        .updateOrganizationContactRole(organizationId, contactId, desired?.roleDescription, desired?.context)
                        .toPromise();
                } catch (error) { }
            }
        }

        for (const [contactId] of existingById.entries()) {
            if (!desiredById.has(contactId)) {
                try {
                    await this.clientRecordsService.removeContactFromOrganization(organizationId, contactId).toPromise();
                } catch (error) { }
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

    private async saveRegulatoryDetails(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        const cleanedData = { ...sectionData };
        if (cleanedData.comments === '') {
            cleanedData.comments = null;
        }
        if (cleanedData.notes === '') {
            cleanedData.notes = null;
        }

        let saved: any;
        if (cleanedData.id) {
            const { id, ...dataWithoutId } = cleanedData;
            saved = await this.clientRecordsService.updateRegulatoryDetails(clientRecordId, cleanedData.id, dataWithoutId).toPromise();
        } else {
            const { id, ...dataWithoutId } = cleanedData;
            saved = await this.clientRecordsService.createRegulatoryDetails(clientRecordId, dataWithoutId).toPromise();
        }

        if (saved) {
            const updatedData = { ...sectionData, id: saved?.data?.id || saved?.id };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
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
