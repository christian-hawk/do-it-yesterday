import { Injectable } from '@angular/core';
import { FormSectionType } from './form-section.interface';

@Injectable({
    providedIn: 'root',
})
export class FormDataTransformService {
    getFormDataForApi(formData: any, includeRelations: boolean = true): any {
        const basicInfo = formData[FormSectionType.BASIC_INFORMATION];

        if (!basicInfo) {
            return null;
        }

        const apiData: any = {
            documentNumber: basicInfo.documentNumber,
            clientName: basicInfo.clientName,
            clientAddress: basicInfo.clientAddress || null,
            clientWebsite: basicInfo.clientWebsite || null,
            asOfDate: basicInfo.asOfDate,
            servicesProvidedByQc: basicInfo.servicesProvidedByQc || null,
            generalOverviewNotes: basicInfo.generalOverviewNotes || null,
            documentControlToClient: basicInfo.documentControlToClient || null,
            documentControlToClientContactId: basicInfo.documentControlToClientContactId || null,
            sopTrainingDeliveryElectronically: basicInfo.sopTrainingDeliveryElectronically || false,
            sopTrainingDeliveryOnsite: basicInfo.sopTrainingDeliveryOnsite || false,
            sopTrainingArrangedBy: basicInfo.sopTrainingArrangedBy || null,
            generalOverview: this.extractSelectedItems(basicInfo, 'generalOverview_'),
            licensableActivities: this.extractSelectedItems(basicInfo, 'licensableActivity_'),
            productStorageConfigs: this.extractSelectedItems(basicInfo, 'productStorage_'),
        };

        return apiData;
    }

    extractSelectedItems(data: any, prefix: string): string[] {
        if (!data) return [];

        return Object.keys(data)
            .filter((key) => key.startsWith(prefix) && data[key] === true)
            .map((key) => key.replace(prefix, ''));
    }

    collectSectionData(formData: any, sectionPrefix: string): any[] {
        const sectionData: any[] = [];

        Object.keys(formData).forEach((sectionId) => {
            if (sectionId.startsWith(sectionPrefix)) {
                const data = formData[sectionId];
                if (data && typeof data === 'object') {
                    const hasData = Object.keys(data).some((key) => {
                        const value = data[key];
                        return value !== null && value !== undefined && value !== '';
                    });

                    if (hasData) {
                        sectionData.push(data);
                    }
                }
            }
        });

        return sectionData;
    }

    populateFormDataFromRecord(record: any): { [sectionId: string]: any } {
        const populatedData: { [sectionId: string]: any } = {};

        if (!record) return populatedData;

        console.log('FormDataTransformService.populateFormDataFromRecord called with:', record);

        const basicInfoData: any = {
            id: record.id || null,
            documentNumber: record.documentNumber || '',
            clientName: record.clientName || '',
            clientAddress: record.clientAddress || '',
            clientWebsite: record.clientWebsite || '',
            asOfDate: record.asOfDate ? new Date(record.asOfDate) : null,
            servicesProvidedByQc: record.servicesProvidedByQc || null,
            generalOverviewNotes: record.generalOverviewNotes || '',
            documentControlType: record.documentControlToClient || null,
            documentControlContact: record.documentControlToClientContactId || null,
            sopTrainingDeliveryElectronically: record.sopTrainingDeliveryElectronically || false,
            sopTrainingDeliveryOnsite: record.sopTrainingDeliveryOnsite || false,
            sopTrainingArrangedBy: record.sopTrainingArrangedBy || '',
        };

        if (record.generalOverview && Array.isArray(record.generalOverview)) {
            console.log('Processing generalOverview:', record.generalOverview);
            record.generalOverview.forEach((overview: any) => {
                if (overview.isSelected && overview.overviewType) {
                    basicInfoData[`generalOverview_${overview.overviewType}`] = true;
                }
            });
        }

        if (record.licensableActivities && Array.isArray(record.licensableActivities)) {
            console.log('Processing licensableActivities:', record.licensableActivities);
            record.licensableActivities.forEach((activity: any) => {
                if (activity.isSelected && activity.activityType) {
                    basicInfoData[`licensableActivity_${activity.activityType}`] = true;
                }
            });
        }

        if (record.productStorageConfigs && Array.isArray(record.productStorageConfigs)) {
            console.log('Processing productStorageConfigs:', record.productStorageConfigs);
            record.productStorageConfigs.forEach((storage: any) => {
                if (storage.isSelected && storage.storageType) {
                    basicInfoData[`productStorage_${storage.storageType}`] = true;
                }
            });
        }

        console.log('Populating basic info with:', basicInfoData);
        populatedData[FormSectionType.BASIC_INFORMATION] = basicInfoData;

        if (record.organizations && Array.isArray(record.organizations)) {
            console.log('Processing', record.organizations.length, 'organization sections');
            record.organizations.forEach((org: any, index: number) => {
                const sectionId = index === 0 ? 'organizations' : `organizations-${index + 1}`;
                populatedData[sectionId] = {
                    id: org.id,
                    organizationName: org.organizationName || '',
                    organizationType: org.organizationType || '',
                    address: org.address || '',
                    delNumber: org.delNumber || '',
                    nhpSiteLicence: org.nhpSiteLicence || '',
                    mdelNumber: org.mdelNumber || '',
                    dealersLicence: org.dealersLicence || '',
                    notes: org.notes || '',
                    // License flags
                    hasDel: org.hasDel || false,
                    hasNhpSiteLicence: org.hasNhpSiteLicence || false,
                    hasMdel: org.hasMdel || false,
                    hasDealersLicence: org.hasDealersLicence || false,
                    isLicenseAvailable: org.isLicenseAvailable !== undefined ? org.isLicenseAvailable : true,
                    // Sample retention fields
                    sampleRetentionAnnex: org.sampleRetentionAnnex,
                    sampleRetentionComments: org.sampleRetentionComments || '',
                    // Tester-specific fields
                    testingServiceApi: org.testingServiceApi || false,
                    testingServiceId: org.testingServiceId || false,
                    testingServiceConfirmatory: org.testingServiceConfirmatory || false,
                    specialLabNotes: org.specialLabNotes || '',
                    lotReleaseBlockedUntilConfirmatory: org.lotReleaseBlockedUntilConfirmatory || false,
                    lotReleaseComments: org.lotReleaseComments || '',
                };
                console.log(`Populated organization section ${sectionId} with:`, org);
            });
        }

        if (record.products && Array.isArray(record.products)) {
            console.log('Processing', record.products.length, 'product sections');
            record.products.forEach((product: any, index: number) => {
                const sectionId = index === 0 ? 'products' : `products-${index + 1}`;
                populatedData[sectionId] = {
                    id: product.id,
                    productName: product.productName || '',
                    alternateName: product.alternateName || '',
                    approvalLaunchNotes: product.approvalLaunchNotes || '',
                    discontinuationNotes: product.discontinuationNotes || '',
                };
                console.log(`Populated product section ${sectionId} with:`, product);
            });
        }

        if (record.contacts && Array.isArray(record.contacts)) {
            console.log('Processing', record.contacts.length, 'contact sections');
            record.contacts.forEach((contact: any, index: number) => {
                const sectionId = index === 0 ? 'contacts' : `contacts-${index + 1}`;
                populatedData[sectionId] = {
                    id: contact.id,
                    contactId: contact.id,
                    entityContactId: contact.entityContactId,
                    fullName: contact.fullName || '',
                    positionTitle: contact.positionTitle || '',
                    email: contact.email || '',
                    phone: contact.phone || '',
                    context: contact.context || '',
                    roleDescription: contact.roleDescription || '',
                };
                console.log(`Populated contact section ${sectionId} with:`, contact);
            });
        }

        if (record.documentApprovals && Array.isArray(record.documentApprovals)) {
            console.log('Processing', record.documentApprovals.length, 'document approval sections');
            record.documentApprovals.forEach((approval: any, index: number) => {
                const sectionId = index === 0 ? 'document-approvals' : `document-approvals-${index + 1}`;
                populatedData[sectionId] = {
                    id: approval.id,
                    signerName: approval.signerName || '',
                    signedBy: approval.signedBy || '',
                    signingReason: approval.signingReason || '',
                    signingTime: approval.signingTime ? new Date(approval.signingTime) : null,
                    signatureHash: approval.signatureHash || '',
                };
                console.log(`Populated document approval section ${sectionId} with:`, approval);
            });
        }

        if (record.processConfigs) {
            const configs = record.processConfigs;

            if (configs.recall) {
                console.log('Processing recall process section');
                populatedData['recall-process'] = {
                    id: configs.recall.id,
                    emergencyContact1Name: configs.recall.emergencyContact1Name || '',
                    emergencyContact1Email: configs.recall.emergencyContact1Email || '',
                    emergencyContact2Name: configs.recall.emergencyContact2Name || '',
                    emergencyContact2Email: configs.recall.emergencyContact2Email || '',
                    reportingToHCName: configs.recall.reportingToHCName || '',
                    reportingToHCEmail: configs.recall.reportingToHCEmail || '',
                    followUpToHCName: configs.recall.followUpToHCName || '',
                    followUpToHCEmail: configs.recall.followUpToHCEmail || '',
                    hasOwnQMS: configs.recall.hasOwnQMS || false,
                    usesQnCQMS: configs.recall.usesQnCQMS || false,
                    sopNumbers: configs.recall.sopNumbers || '',
                    notes: configs.recall.notes || '',
                };
            }

            if (configs.disposition) {
                console.log('Processing disposition process section');
                populatedData['disposition-process'] = {
                    id: configs.disposition.id,
                    productId: configs.disposition.productId || '',
                    qaDocPackageProviderContactId: configs.disposition.qaDocPackageProviderContactId || '',
                    receivingDocsProviderContactId: configs.disposition.receivingDocsProviderContactId || '',
                    tempDataLoggerContactId: configs.disposition.tempDataLoggerContactId || '',
                    samplingRequired: configs.disposition.samplingRequired || false,
                    samplingNotes: configs.disposition.samplingNotes || '',
                    packagingInspectionByQnc: configs.disposition.packagingInspectionByQnc || false,
                    testSampleRequiresDatalogger: configs.disposition.testSampleRequiresDatalogger || false,
                    sampleRequestEmailTo: configs.disposition.sampleRequestEmailTo || '',
                    sampleRequestEmailCc: configs.disposition.sampleRequestEmailCc || '',
                    releaseNotificationFormat: configs.disposition.releaseNotificationFormat || '',
                    approvalEmailTo: configs.disposition.approvalEmailTo || '',
                    approvalEmailCc: configs.disposition.approvalEmailCc || '',
                    assessmentNotes: configs.disposition.assessmentNotes || '',
                    notes: configs.disposition.notes || '',
                };
            }

            if (configs.complaints) {
                console.log('Processing complaints process section');
                populatedData['complaints-process'] = {
                    id: configs.complaints.id,
                    intakeReportOrganizationId: configs.complaints.intakeReportOrganizationId || '',
                    intakeReportEmail: configs.complaints.intakeReportEmail || '',
                    intakeReportPhone: configs.complaints.intakeReportPhone || '',
                    firstProvidedToEmail: configs.complaints.firstProvidedToEmail || '',
                    qncReceivesFromEmail: configs.complaints.qncReceivesFromEmail || '',
                    qncSendsToEmail: configs.complaints.qncSendsToEmail || '',
                    reconciliationRequired: configs.complaints.reconciliationRequired || false,
                    reconciliationFrequency: configs.complaints.reconciliationFrequency || '',
                    investigationReportFrom: configs.complaints.investigationReportFrom || '',
                    notes: configs.complaints.notes || '',
                };
            }

            if (configs.pv) {
                console.log('Processing PV process section');
                populatedData['pv-process'] = {
                    id: configs.pv.id,
                    aeAssessmentOrganizationId: configs.pv.aeAssessmentOrganizationId || '',
                    aeReportingEmail: configs.pv.aeReportingEmail || '',
                    pmsOrganizationId: configs.pv.pmsOrganizationId || '',
                    pmsEmail: configs.pv.pmsEmail || '',
                    literatureSearchOrganizationId: configs.pv.literatureSearchOrganizationId || '',
                    notes: configs.pv.notes || '',
                };
            }

            if (configs.tempExcursion) {
                console.log('Processing temp excursion process section');
                populatedData['temp-excursion-post-release'] = {
                    id: configs.tempExcursion.id,
                    howEventLogged: configs.tempExcursion.howEventLogged || '',
                    intakeOrganizationId: configs.tempExcursion.intakeOrganizationId || '',
                    clientQaContactEmail: configs.tempExcursion.clientQaContactEmail || '',
                    clientProcedureRef: configs.tempExcursion.clientProcedureRef || '',
                    notes: configs.tempExcursion.notes || '',
                };
            }

            if (configs.hcLotRelease && Array.isArray(configs.hcLotRelease)) {
                console.log('Processing', configs.hcLotRelease.length, 'HC lot release sections');
                configs.hcLotRelease.forEach((config: any, index: number) => {
                    const sectionId = index === 0 ? 'hc-lot-release' : `hc-lot-release-${index + 1}`;
                    populatedData[sectionId] = {
                        id: config.id,
                        productId: config.productId || '',
                        lotReleaseContactId: config.lotReleaseContactId || '',
                        testingRequired: config.testingRequired || false,
                        testingNotes: config.testingNotes || '',
                        releaseNotificationFormat: config.releaseNotificationFormat || '',
                        approvalEmailTo: config.approvalEmailTo || '',
                        approvalEmailCc: config.approvalEmailCc || '',
                        notes: config.notes || '',
                    };
                });
            }

            if (configs.shipping && Array.isArray(configs.shipping)) {
                console.log('Processing', configs.shipping.length, 'shipping process sections');
                configs.shipping.forEach((config: any, index: number) => {
                    const sectionId = index === 0 ? 'shipping-process' : `shipping-process-${index + 1}`;
                    populatedData[sectionId] = {
                        id: config.id,
                        warehouseDetailId: config.warehouseDetailId || '',
                        productId: config.productId || '',
                        direction: config.direction || '',
                        controlledTempShippingUsed: config.controlledTempShippingUsed || false,
                        containerOrVehicleType: config.containerOrVehicleType || '',
                        tempDataLoggersUsed: config.tempDataLoggersUsed || false,
                        loggerType: config.loggerType || '',
                        loggerLocation: config.loggerLocation || '',
                        heatedServiceRequired: config.heatedServiceRequired || false,
                        heatedServiceDateRange: config.heatedServiceDateRange || '',
                        protectFromFreezingRequired: config.protectFromFreezingRequired || false,
                        transportationProviderName: config.transportationProviderName || '',
                        logisticsContactId: config.logisticsContactId || '',
                        notes: config.notes || '',
                    };
                });
            }
        }

        // Process warehouse details
        if (record.warehouseDetails && Array.isArray(record.warehouseDetails)) {
            console.log('Processing', record.warehouseDetails.length, 'warehouse details sections');
            record.warehouseDetails.forEach((warehouse: any, index: number) => {
                const sectionId = index === 0 ? 'warehouse-details' : `warehouse-details-${index + 1}`;
                populatedData[sectionId] = {
                    id: warehouse.id,
                    organizationId: warehouse.organizationId || '',
                    warehouseName: warehouse.warehouseName || '',
                    warehouseAddress: warehouse.warehouseAddress || '',
                    warehouseWebsite: warehouse.warehouseWebsite || '',
                    warehouseContactId: warehouse.warehouseContactId || null,
                    storageType: warehouse.storageType || '',

                    // Quality Management
                    clientImporterDelAnnex: warehouse.clientImporterDelAnnex || false,
                    hasOwnQms: warehouse.hasOwnQms || false,
                    usesQncQms: warehouse.usesQncQms || false,

                    // Temperature Monitoring
                    tempMonitoringVendor: warehouse.tempMonitoringVendor || '',
                    tempMonitoringReportFrequency: warehouse.tempMonitoringReportFrequency || '',
                    tempMonitoringAutomatedAlerts: warehouse.tempMonitoringAutomatedAlerts || false,
                    tempMonitoringClientDownloads: warehouse.tempMonitoringClientDownloads || false,
                    tempMonitoringSelfInspection: warehouse.tempMonitoringSelfInspection || false,

                    // Sanitation & Pest Control
                    sanitationPerformedBy: warehouse.sanitationPerformedBy || '',
                    sanitationSelfInspectionFreq: warehouse.sanitationSelfInspectionFreq || '',
                    pestControlVendor: warehouse.pestControlVendor || '',
                    pestControlSelfInspectionFreq: warehouse.pestControlSelfInspectionFreq || '',

                    // Facility Details
                    temperatureControlled: warehouse.temperatureControlled || false,
                    temperatureRange: warehouse.temperatureRange || '',
                    gmpCertified: warehouse.gmpCertified || false,
                    gmpCertificationNumber: warehouse.gmpCertificationNumber || '',
                    gdpCertified: warehouse.gdpCertified || false,
                    gdpCertificationNumber: warehouse.gdpCertificationNumber || '',
                    specialHandlingRequirements: warehouse.specialHandlingRequirements || '',

                    // Additional Information
                    notes: warehouse.notes || '',
                };
                console.log(`Populated warehouse details section ${sectionId} with:`, warehouse);
            });
        }

        console.log('FormDataTransformService.populateFormDataFromRecord completed with data:', populatedData);
        return populatedData;
    }
}
