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
    ) {}

    async saveRecord(isCreating: boolean, editingRecordId?: string | null): Promise<any> {
        console.log('=== SAVE RECORD START ===');

        const formData = this.formManagerService.getFormData();
        const basicInfo = formData[FormSectionType.BASIC_INFORMATION];
        console.log('Form data:', formData);
        console.log('Basic info:', basicInfo);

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
        console.log('Request data:', requestData);

        let savedRecord: any;

        if (isCreating) {
            console.log('Making POST request to create record...');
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
                            console.log('Baseline data updated after save for future change tracking');
                        })
                        .unsubscribe();
                }, 100);
            }
        }

        return savedRecord;
    }

    async saveAdditionalSections(clientRecordId: string, formData: any): Promise<void> {
        console.log('=== SAVE ADDITIONAL SECTIONS START ===');
        console.log('Client Record ID:', clientRecordId);

        const changedSections = this.formManagerService.getChangedSections();
        console.log('Changed sections detected:', changedSections);

        // If no sections have changes, skip all save operations
        if (changedSections.length === 0) {
            console.log('No changes detected in any section, skipping all save operations');
            console.log('=== SAVE ADDITIONAL SECTIONS COMPLETE (No Changes) ===');
            return;
        }

        const savePromises: Promise<any>[] = [];

        // Get current form data to ensure we have the latest data with IDs
        const currentFormData = this.formManagerService.getFormData();

        for (const [sectionId, sectionData] of Object.entries(currentFormData)) {
            if (sectionId === FormSectionType.BASIC_INFORMATION) {
                continue;
            }

            // Check if this specific section has changes
            if (!changedSections.includes(sectionId)) {
                console.log(`Skipping section ${sectionId} - no changes detected`);
                continue;
            }

            console.log(`Processing section: ${sectionId}`, sectionData);

            const promise = this.saveSectionByType(clientRecordId, sectionId, sectionData);
            if (promise) {
                savePromises.push(promise);
            }
        }

        if (savePromises.length > 0) {
            console.log(`Executing ${savePromises.length} save operations in parallel...`);
            await Promise.all(savePromises);
            console.log(`Successfully saved ${savePromises.length} sections`);
        }
        console.log('=== SAVE ADDITIONAL SECTIONS COMPLETE ===');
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
                console.warn(`Unknown section type: ${sectionId}`);
                return null;
            }
        } catch (error) {
            console.error(`Error processing section ${sectionId}:`, error);
            throw error;
        }
    }

    private async saveOrganizationSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving organization section ${sectionId}:`, sectionData);

        // Skip saving if organization data is empty/invalid
        if (!sectionData.organizationName || sectionData.organizationName.trim() === '') {
            console.log(`Skipping save for section ${sectionId} - organizationName is empty`);
            return;
        }

        if (sectionData.id && this.associationService.isNewAssignment(sectionData, 'organizations')) {
            console.log('Associating existing organization with ID:', sectionData.id);
            await this.clientRecordsService.associateOrganization(clientRecordId, sectionData.id).toPromise();

            // Note: entity_contacts are now created directly in OrganizationFormComponent when user clicks Save
        } else if (sectionData.id && !this.associationService.isNewAssignment(sectionData, 'organizations')) {
            console.log('Updating existing organization with ID:', sectionData.id);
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

            // Note: entity_contacts are now created directly in OrganizationFormComponent when user clicks Save
        } else if (sectionData.id && sectionData.isAlreadyAssociated) {
            console.log('Organization already exists and is associated with CIR, skipping creation:', sectionData.id);
            // Organization was already created and associated by the organization form component
            return;
        } else {
            console.log('Creating new organization...');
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
                await this.clientRecordsService.associateOrganization(clientRecordId, organizationId).toPromise();

                // Note: entity_contacts are now created directly in OrganizationFormComponent when user clicks Save
            }
        }
    }

    private async saveProductSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving product section ${sectionId}:`, sectionData);

        // Skip saving if product data is empty/invalid
        if (!sectionData.productName || sectionData.productName.trim() === '') {
            console.log(`Skipping save for section ${sectionId} - productName is empty`);
            return;
        }

        if (sectionData.id && this.associationService.isNewAssignment(sectionData, 'products')) {
            console.log('Associating existing product with ID:', sectionData.id);
            await this.clientRecordsService.associateProduct(clientRecordId, sectionData.id).toPromise();
        } else if (sectionData.id && !this.associationService.isNewAssignment(sectionData, 'products')) {
            console.log('Updating existing product with ID:', sectionData.id);
            await this.clientRecordsService
                .updateProduct(sectionData.id, {
                    productName: sectionData.productName,
                    alternateName: sectionData.alternateName,
                    approvalLaunchNotes: sectionData.approvalLaunchNotes,
                    discontinuationNotes: sectionData.discontinuationNotes,
                })
                .toPromise();
        } else {
            console.log('Creating new product...');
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
        console.log(`Saving contact section ${sectionId}:`, sectionData);

        // Skip saving if contact data is empty/invalid
        if (!sectionData.fullName || sectionData.fullName.trim() === '') {
            console.log(`Skipping save for section ${sectionId} - fullName is empty`);
            return;
        }

        const isNewAssignment = this.associationService.isNewAssignment(sectionData, 'contacts');

        if (!sectionData.id) {
            console.log('Creating new contact...');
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
            console.log('Creating entity contact relationship for existing contact with ID:', sectionData.id);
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

    private async saveRecallProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        let savedConfig: any;
        if (sectionData.id) {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateRecallProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createRecallProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
            console.log(`Created recall process config with ID: ${savedConfig?.id}`);
        }

        // Update form data with saved configuration (including ID)
        if (savedConfig) {
            const updatedData = { ...sectionData, ...savedConfig };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveDispositionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        let savedConfig: any;
        if (sectionData.id) {
            const {
                id,
                productName,
                qaDocPackageProviderContactName,
                receivingDocsProviderContactName,
                tempDataLoggerContactName,
                ...dataWithoutId
            } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateDispositionProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const {
                id,
                productName,
                qaDocPackageProviderContactName,
                receivingDocsProviderContactName,
                tempDataLoggerContactName,
                ...dataWithoutId
            } = sectionData;
            savedConfig = await this.clientRecordsService
                .createDispositionProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
        }

        // Update form data with saved configuration (including ID)
        if (savedConfig) {
            const updatedData = { ...sectionData, ...savedConfig };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveComplaintsProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving complaints process config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing complaints process config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateComplaintsProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new complaints process config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createComplaintsProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = savedConfig?.data?.id || savedConfig?.id;
            console.log(`Created complaints process config with ID: ${sectionData.id}`);
        }

        // Load organizations to populate full data for display
        await this.enrichComplaintsConfigWithOrganizations(sectionId, savedConfig);
    }

    private async savePVProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving PV process config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing PV process config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updatePVProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new PV process config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createPVProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = savedConfig?.data?.id || savedConfig?.id;
            console.log(`Created PV process config with ID: ${sectionData.id}`);
        }

        // Load organizations to populate full data for display
        await this.enrichPVConfigWithOrganizations(sectionId, savedConfig);
    }

    private async saveTempExcursionConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving temp excursion config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing temp excursion config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateTempExcursionPostReleaseConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new temp excursion config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createTempExcursionPostReleaseConfig(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = savedConfig?.data?.id || savedConfig?.id;
            console.log(`Created temp excursion config with ID: ${sectionData.id}`);
        }

        // Load organizations to populate full data for display
        await this.enrichTempExcursionConfigWithOrganizations(sectionId, savedConfig);
    }

    private async saveReturnsProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving returns process config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing returns process config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateReturnsProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new returns process config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createReturnsProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
            console.log(`Created returns process config with ID: ${savedConfig?.data?.id || savedConfig?.id}`);
        }

        // Update form data with saved configuration (including ID)
        if (savedConfig) {
            const updatedData = { ...sectionData, ...savedConfig };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveDestructionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving destruction process config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing destruction process config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateDestructionProcessConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new destruction process config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createDestructionProcessConfig(clientRecordId, dataWithoutId)
                .toPromise();
            console.log(`Created destruction process config with ID: ${savedConfig?.data?.id || savedConfig?.id}`);
        }

        // Update form data with saved configuration (including ID)
        if (savedConfig) {
            const updatedData = { ...sectionData, ...savedConfig };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveHCLotReleaseConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving HC lot release config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing HC lot release config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateHCLotReleaseConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new HC lot release config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createHCLotReleaseConfig(clientRecordId, dataWithoutId)
                .toPromise();
            console.log(`Created HC lot release config with ID: ${savedConfig?.data?.id || savedConfig?.id}`);
        }

        // Update form data with saved configuration (including ID)
        if (savedConfig) {
            const updatedData = { ...sectionData, ...savedConfig };
            this.formManagerService.updateSectionData(sectionId, updatedData);
        }
    }

    private async saveMedicalDeviceReleaseConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving medical device release config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing medical device release config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateMedicalDeviceReleaseConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new medical device release config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createMedicalDeviceReleaseConfig(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = savedConfig?.data?.id || savedConfig?.id;
            console.log(`Created medical device release config with ID: ${sectionData.id}`);
        }
    }

    private async saveMandatoryProblemReportingConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving mandatory problem reporting config ${sectionId}:`, sectionData);

        let savedConfig: any;
        if (sectionData.id) {
            console.log(`Updating existing mandatory problem reporting config with ID: ${sectionData.id}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .updateMandatoryProblemReportingConfig(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            console.log(`Creating new mandatory problem reporting config for client: ${clientRecordId}`);
            const { id, ...dataWithoutId } = sectionData;
            savedConfig = await this.clientRecordsService
                .createMandatoryProblemReportingConfig(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = savedConfig?.data?.id || savedConfig?.id;
            console.log(`Created mandatory problem reporting config with ID: ${sectionData.id}`);
        }
    }

    private async saveShippingProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving shipping process config ${sectionId}:`, sectionData);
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
        if (sectionData.id) {
            const { id, ...dataWithoutId } = sectionData;
            await this.clientRecordsService
                .updateWarehouseDetails(clientRecordId, sectionData.id, dataWithoutId)
                .toPromise();
        } else {
            const { id, ...dataWithoutId } = sectionData;
            const newWarehouse = await this.clientRecordsService
                .createWarehouseDetails(clientRecordId, dataWithoutId)
                .toPromise();
            sectionData.id = newWarehouse?.id;
        }
    }

    // USUNIĘTE: saveDocumentControlContactFromBasicInfo()
    // Document Control Contact jest teraz zapisywany jako pole dokumentControlToClientContactId w client_information_records

    private formatDateForApi(date: Date | string): string {
        if (!date) return '';
        const d = new Date(date);
        return d.toISOString().split('T')[0];
    }

    private async enrichPVConfigWithOrganizations(sectionId: string, savedConfig: any): Promise<void> {
        try {
            const config = savedConfig?.data || savedConfig;
            if (!config) return;

            // Get all organizations to match by ID
            const allOrganizations = await this.clientRecordsService.getAllOrganizations().toPromise();

            if (!allOrganizations || !Array.isArray(allOrganizations)) {
                console.warn('No organizations available for enrichment');
                return;
            }

            // Build enriched data with organization details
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

            // Update form data with enriched information
            this.formManagerService.updateSectionData(sectionId, enrichedData);
        } catch (error) {
            console.warn('Failed to enrich PV config with organization data:', error);
            // Don't throw - this is enhancement, not critical
        }
    }

    private async enrichComplaintsConfigWithOrganizations(sectionId: string, savedConfig: any): Promise<void> {
        try {
            const config = savedConfig?.data || savedConfig;
            if (!config) return;

            // Get all organizations to match by ID
            const allOrganizations = await this.clientRecordsService.getAllOrganizations().toPromise();

            if (!allOrganizations || !Array.isArray(allOrganizations)) {
                console.warn('No organizations available for enrichment');
                return;
            }

            // Build enriched data with organization details
            const enrichedData: any = { ...config };

            if (config.intakeReportOrganizationId) {
                const org = allOrganizations.find((o) => o.id === config.intakeReportOrganizationId);
                if (org) {
                    enrichedData.intakeReportOrganization = org;
                }
            }

            // Update form data with enriched information
            this.formManagerService.updateSectionData(sectionId, enrichedData);
        } catch (error) {
            console.warn('Failed to enrich complaints config with organization data:', error);
            // Don't throw - this is enhancement, not critical
        }
    }

    private async enrichTempExcursionConfigWithOrganizations(sectionId: string, savedConfig: any): Promise<void> {
        try {
            const config = savedConfig?.data || savedConfig;
            if (!config) return;

            // Build enriched data with organization details
            const enrichedData: any = { ...config };

            if (config.intakeOrganizationId) {
                try {
                    const org = await this.clientRecordsService
                        .getOrganization(config.intakeOrganizationId)
                        .toPromise();
                    if (org) {
                        enrichedData.intakeOrganization = org;
                    }
                } catch (error) {
                    console.warn('Failed to load intake organization:', error);
                }
            }

            // Update form data with enriched information
            this.formManagerService.updateSectionData(sectionId, enrichedData);
        } catch (error) {
            console.warn('Failed to enrich temp excursion config with organization data:', error);
            // Don't throw - this is enhancement, not critical
        }
    }
}
