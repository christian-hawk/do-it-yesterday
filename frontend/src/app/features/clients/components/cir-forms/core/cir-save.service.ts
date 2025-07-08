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
                console.log('Basic information has changes - updating record...');
                savedRecord = await this.clientRecordsService
                    .updateClientRecord(editingRecordId!, requestData)
                    .toPromise();
            } else {
                console.log('Basic information unchanged - skipping update');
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

        const savePromises: Promise<any>[] = [];

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (sectionId === FormSectionType.BASIC_INFORMATION) {
                continue;
            }

            if (changedSections.length > 0 && !changedSections.includes(sectionId)) {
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

        await this.associationService.handleRemovedAssociations(clientRecordId, formData);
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

        if (sectionData.id && this.associationService.isNewAssignment(sectionData, 'organizations')) {
            console.log('Associating existing organization with ID:', sectionData.id);
            await this.clientRecordsService.associateOrganization(clientRecordId, sectionData.id).toPromise();
        } else if (sectionData.id && !this.associationService.isNewAssignment(sectionData, 'organizations')) {
            console.log('Updating existing organization with ID:', sectionData.id);
            await this.clientRecordsService
                .updateOrganization(sectionData.id, {
                    organizationName: sectionData.organizationName,
                    organizationType: sectionData.organizationType,
                    address: sectionData.address,
                    delNumber: sectionData.delNumber,
                    nhpSiteLicence: sectionData.nhpSiteLicence,
                    mdelNumber: sectionData.mdelNumber,
                    dealersLicence: sectionData.dealersLicence,
                    notes: sectionData.notes,
                })
                .toPromise();
        } else {
            console.log('Creating new organization...');
            const newOrg: any = await this.clientRecordsService
                .createOrganization({
                    organizationName: sectionData.organizationName,
                    organizationType: sectionData.organizationType,
                    address: sectionData.address,
                    delNumber: sectionData.delNumber,
                    nhpSiteLicence: sectionData.nhpSiteLicence,
                    mdelNumber: sectionData.mdelNumber,
                    dealersLicence: sectionData.dealersLicence,
                    notes: sectionData.notes,
                })
                .toPromise();

            const organizationId = newOrg?.id || newOrg?.data?.id;
            if (organizationId) {
                await this.clientRecordsService.associateOrganization(clientRecordId, organizationId).toPromise();
            }
        }
    }

    private async saveProductSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving product section ${sectionId}:`, sectionData);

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
        if (sectionData.id) {
            await this.clientRecordsService.updateRecallProcessConfig(sectionData.id, sectionData).toPromise();
        } else {
            await this.clientRecordsService.createRecallProcessConfig(clientRecordId, sectionData).toPromise();
        }
    }

    private async saveDispositionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        if (sectionData.id) {
            await this.clientRecordsService.updateDispositionProcessConfig(sectionData.id, sectionData).toPromise();
        } else {
            await this.clientRecordsService.createDispositionProcessConfig(clientRecordId, sectionData).toPromise();
        }
    }

    private async saveComplaintsProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving complaints process config ${sectionId}:`, sectionData);
    }

    private async savePVProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving PV process config ${sectionId}:`, sectionData);
    }

    private async saveTempExcursionConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving temp excursion config ${sectionId}:`, sectionData);
    }

    private async saveReturnsProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving returns process config ${sectionId}:`, sectionData);
    }

    private async saveDestructionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving destruction process config ${sectionId}:`, sectionData);
    }

    private async saveHCLotReleaseConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving HC lot release config ${sectionId}:`, sectionData);
    }

    private async saveMedicalDeviceReleaseConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving medical device release config ${sectionId}:`, sectionData);
    }

    private async saveMandatoryProblemReportingConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving mandatory problem reporting config ${sectionId}:`, sectionData);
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
            await this.clientRecordsService
                .updateWarehouseDetails(clientRecordId, sectionData.id, sectionData)
                .toPromise();
        } else {
            await this.clientRecordsService.createWarehouseDetails(clientRecordId, sectionData).toPromise();
        }
    }

    private formatDateForApi(date: Date | string): string {
        if (!date) return '';
        const d = new Date(date);
        return d.toISOString().split('T')[0];
    }
}
