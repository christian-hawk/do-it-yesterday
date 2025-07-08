import { Injectable } from '@angular/core';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { FormManagerService } from './form-manager.service';
import { CirAssociationService } from './cir-association.service';

@Injectable({
    providedIn: 'root',
})
export class CirRecordLoaderService {
    constructor(
        private clientRecordsService: ClientRecordsService,
        private formManagerService: FormManagerService,
        private associationService: CirAssociationService,
    ) {}

    async loadExistingRecord(id: string): Promise<void> {
        try {
            console.log('Loading existing record with all related data for ID:', id);

            const [
                record,
                organizations,
                products,
                contacts,
                dispositionConfig,
                complaintsConfig,
                pvConfig,
                recallConfig,
                tempExcursionConfig,
                returnsConfig,
                destructionConfig,
                hcLotReleaseConfigs,
                medicalDeviceReleaseConfig,
                mandatoryProblemReportingConfig,
                shippingProcessConfigs,
                warehouseDetails,
                documentApprovals,
            ] = await Promise.all([
                this.clientRecordsService.getClientRecord(id).toPromise(),
                this.clientRecordsService
                    .getOrganizationsForClient(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getProductsForClient(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getContactsForClient(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getDispositionProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getComplaintsProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getPVProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getRecallProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getTempExcursionPostReleaseConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getReturnsProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getDestructionProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getHCLotReleaseConfigs(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getMedicalDeviceReleaseConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getMandatoryProblemReportingConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getShippingProcessConfigs(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getWarehouseDetails(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getDocumentApprovals(id)
                    .toPromise()
                    .catch(() => []),
            ]);

            console.log('All data loaded:', {
                record,
                organizations: organizations?.length || 0,
                products: products?.length || 0,
                contacts: contacts?.length || 0,
                configs: {
                    disposition: !!dispositionConfig,
                    complaints: !!complaintsConfig,
                    pv: !!pvConfig,
                    recall: !!recallConfig,
                    tempExcursion: !!tempExcursionConfig,
                    returns: !!returnsConfig,
                    destruction: !!destructionConfig,
                    hcLotRelease: hcLotReleaseConfigs?.length || 0,
                    medicalDevice: !!medicalDeviceReleaseConfig,
                    mandatoryProblemReporting: !!mandatoryProblemReportingConfig,
                    shipping: shippingProcessConfigs?.length || 0,
                    warehouseDetails: !!warehouseDetails,
                    documentApprovals: !!documentApprovals,
                },
            });

            if (record) {
                const fullRecord = {
                    ...record,
                    organizations: organizations || [],
                    products: products || [],
                    contacts: contacts || [],
                    processConfigs: {
                        disposition: dispositionConfig,
                        complaints: complaintsConfig,
                        pv: pvConfig,
                        recall: recallConfig,
                        tempExcursion: tempExcursionConfig,
                        returns: returnsConfig,
                        destruction: destructionConfig,
                        hcLotRelease: hcLotReleaseConfigs || [],
                        medicalDevice: medicalDeviceReleaseConfig,
                        mandatoryProblemReporting: mandatoryProblemReportingConfig,
                        shipping: shippingProcessConfigs,
                    },
                    warehouseDetails: warehouseDetails || [],
                    documentApprovals: documentApprovals || [],
                };

                this.populateFormWithRecord(fullRecord);
            }
        } catch (error) {
            console.error('Error loading record:', error);
            throw error;
        }
    }

    private populateFormWithRecord(record: any): void {
        console.log('Populating form with record:', record);

        if (!record) {
            console.warn('No record provided for population');
            return;
        }

        this.associationService.storeOriginalAssociations(record);

        try {
            this.formManagerService.populateFromRecord(record);
            console.log('Form populated successfully');

            setTimeout(() => {
                this.formManagerService.formData$
                    .subscribe((currentFormData) => {
                        this.formManagerService.setBaselineData(currentFormData);
                        console.log('Baseline data set for change tracking');
                    })
                    .unsubscribe();
            }, 100);
        } catch (error) {
            console.error('Error populating form:', error);
            throw error;
        }
    }
}
