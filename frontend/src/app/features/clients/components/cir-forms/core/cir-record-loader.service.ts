import { Injectable } from '@angular/core';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { ProductService } from '../../../../../core/services/product.service';
import { OrganizationService } from '../../../../../core/services/organization.service';
import { FormManagerService } from './form-manager.service';
import { CirAssociationService } from './cir-association.service';
import { forkJoin } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class CirRecordLoaderService {
    constructor(
        private clientRecordsService: ClientRecordsService,
        private productService: ProductService,
        private organizationService: OrganizationService,
        private formManagerService: FormManagerService,
        private associationService: CirAssociationService,
    ) { }

    async loadExistingRecord(id: string): Promise<void> {
        try {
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
                medicalDeviceReleaseConfigs,
                mandatoryProblemReportingConfig,
                shippingProcessConfigs,
                warehouseDetails,
                warehouseProductManagement,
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
                    .getDispositionProcessConfigs(id)
                    .toPromise()
                    .catch(() => []),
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
                    .getMedicalDeviceReleaseConfigs(id)
                    .toPromise()
                    .catch(() => []),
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
                    .getWarehouseProductManagement(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getDocumentApprovals(id)
                    .toPromise()
                    .catch(() => []),
            ]);

            if (record) {
                const additionalProducts = await this.getAdditionalProductsFromConfigs(
                    dispositionConfig || [],
                    products || [],
                );

                const enrichedComplaintsConfig = await this.enrichComplaintsWithOrganization(complaintsConfig);
                const enrichedPvConfig = await this.enrichPvWithOrganizations(pvConfig);
                const enrichedTempExcursionConfig = await this.enrichTempExcursionWithOrganization(tempExcursionConfig);


                const fullRecord = {
                    ...record,
                    organizations: organizations || [],
                    products: [...(products || []), ...additionalProducts],
                    contacts: contacts || [],
                    processConfigs: {
                        disposition: dispositionConfig || [],
                        complaints: enrichedComplaintsConfig,
                        pv: enrichedPvConfig,
                        recall: recallConfig,
                        tempExcursion: enrichedTempExcursionConfig,
                        returns: returnsConfig,
                        destruction: destructionConfig,
                        hcLotRelease: hcLotReleaseConfigs || [],
                        medicalDevice: medicalDeviceReleaseConfigs || [],
                        mandatoryProblemReporting: mandatoryProblemReportingConfig,
                        shipping: shippingProcessConfigs,
                    },
                    warehouseDetails: warehouseDetails || [],
                    warehouseProductManagement: warehouseProductManagement || [],
                    documentApprovals: documentApprovals || [],
                };

                this.populateFormWithRecord(fullRecord);
            }
        } catch (error) {
            throw error;
        }
    }

    private populateFormWithRecord(record: any): void {
        if (!record) {
            return;
        }

        this.associationService.storeOriginalAssociations(record);

        try {
            this.formManagerService.populateFromRecord(record);
            setTimeout(() => {
                this.formManagerService.formData$
                    .subscribe((currentFormData) => {
                        this.formManagerService.setBaselineData(currentFormData);
                    })
                    .unsubscribe();
            }, 100);
        } catch (error) {
            throw error;
        }
    }

    private async getAdditionalProductsFromConfigs(dispositionConfigs: any[], existingProducts: any[]): Promise<any[]> {
        const existingProductIds = new Set(existingProducts.map((p) => p.id));
        const neededProductIds = new Set<string>();

        dispositionConfigs.forEach((config) => {
            if (config.productId && !existingProductIds.has(config.productId)) {
                neededProductIds.add(config.productId);
            }
        });

        if (neededProductIds.size === 0) {
            return [];
        }

        const productRequests = Array.from(neededProductIds).map((productId) =>
            this.productService.getProduct(productId).toPromise(),
        );

        try {
            const additionalProducts = await Promise.all(productRequests);
            return additionalProducts.filter((product) => product != null);
        } catch (error) {
            return [];
        }
    }

    private async enrichComplaintsWithOrganization(complaintsConfig: any): Promise<any> {
        if (!complaintsConfig?.intakeReportOrganizationId) {
            return complaintsConfig;
        }

        try {
            const organization = await this.organizationService
                .getOrganization(complaintsConfig.intakeReportOrganizationId)
                .toPromise();
            return {
                ...complaintsConfig,
                intakeReportOrganization: organization,
                intakeReportOrganizationName: organization?.organizationName || '',
            };
        } catch (error) {
            return complaintsConfig;
        }
    }

    private async enrichPvWithOrganizations(pvConfig: any): Promise<any> {
        if (!pvConfig) {
            return pvConfig;
        }

        const enriched = { ...pvConfig };

        if (pvConfig.aeAssessmentOrganizationId) {
            const org = await this.organizationService.getOrganization(pvConfig.aeAssessmentOrganizationId).toPromise();
            enriched.aeAssessmentOrganization = org;
            enriched.aeAssessmentOrganizationName = org?.organizationName || '';
        }

        if (pvConfig.pmsOrganizationId) {
            const org = await this.organizationService.getOrganization(pvConfig.pmsOrganizationId).toPromise();
            enriched.pmsOrganization = org;
            enriched.pmsOrganizationName = org?.organizationName || '';
        }

        if (pvConfig.literatureSearchOrganizationId) {
            const org = await this.organizationService
                .getOrganization(pvConfig.literatureSearchOrganizationId)
                .toPromise();
            enriched.literatureSearchOrganization = org;
            enriched.literatureSearchOrganizationName = org?.organizationName || '';
        }

        return enriched;
    }

    private async enrichTempExcursionWithOrganization(tempExcursionConfig: any): Promise<any> {
        if (!tempExcursionConfig?.intakeOrganizationId) {
            return tempExcursionConfig;
        }

        try {
            const organization = await this.organizationService
                .getOrganization(tempExcursionConfig.intakeOrganizationId)
                .toPromise();
            return {
                ...tempExcursionConfig,
                intakeOrganization: organization,
                intakeOrganizationName: organization?.organizationName || '',
            };
        } catch (error) {
            return tempExcursionConfig;
        }
    }
}
