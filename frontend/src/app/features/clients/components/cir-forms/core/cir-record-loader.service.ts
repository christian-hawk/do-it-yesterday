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
                    disposition: dispositionConfig?.length || 0,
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
                const additionalProducts = await this.getAdditionalProductsFromConfigs(
                    dispositionConfig || [],
                    products || [],
                );

                // Enrich process configs with their organizations
                const enrichedComplaintsConfig = await this.enrichComplaintsWithOrganization(complaintsConfig);
                const enrichedPvConfig = await this.enrichPvWithOrganizations(pvConfig);
                const enrichedTempExcursionConfig = await this.enrichTempExcursionWithOrganization(tempExcursionConfig);

                console.log('Organization loading summary:', {
                    complaintsOrgId: complaintsConfig?.intakeReportOrganizationId,
                    cirOrgs: organizations?.length || 0,
                });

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
            console.error('Error fetching additional products:', error);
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
            console.warn('Failed to load complaints organization:', error);
            return complaintsConfig;
        }
    }

    private async enrichPvWithOrganizations(pvConfig: any): Promise<any> {
        if (!pvConfig) {
            return pvConfig;
        }

        const enriched = { ...pvConfig };

        if (pvConfig.aeAssessmentOrganizationId) {
            try {
                const org = await this.organizationService
                    .getOrganization(pvConfig.aeAssessmentOrganizationId)
                    .toPromise();
                enriched.aeAssessmentOrganization = org;
                enriched.aeAssessmentOrganizationName = org?.organizationName || '';
            } catch (error) {
                console.warn('Failed to load AE assessment organization:', error);
            }
        }

        if (pvConfig.pmsOrganizationId) {
            try {
                const org = await this.organizationService.getOrganization(pvConfig.pmsOrganizationId).toPromise();
                enriched.pmsOrganization = org;
                enriched.pmsOrganizationName = org?.organizationName || '';
            } catch (error) {
                console.warn('Failed to load PMS organization:', error);
            }
        }

        if (pvConfig.literatureSearchOrganizationId) {
            try {
                const org = await this.organizationService
                    .getOrganization(pvConfig.literatureSearchOrganizationId)
                    .toPromise();
                enriched.literatureSearchOrganization = org;
                enriched.literatureSearchOrganizationName = org?.organizationName || '';
            } catch (error) {
                console.warn('Failed to load literature search organization:', error);
            }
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
            console.warn('Failed to load temp excursion organization:', error);
            return tempExcursionConfig;
        }
    }
}
