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
            mahHolder: basicInfo.mahHolder ?? null,
            asOfDate: basicInfo.asOfDate,
            servicesProvidedByQc: basicInfo.servicesProvidedByQc || null,
            generalOverviewNotes: basicInfo.generalOverviewNotes || null,
            documentControlToClient: basicInfo.documentControlToClient || null,
            documentControlToClientContactId: basicInfo.documentControlToClientContactId || null,
            sopTrainingProvided: basicInfo.sopTrainingProvided ?? false,
            sopTrainingDeliveryElectronically: basicInfo.sopTrainingDeliveryElectronically || false,
            sopTrainingDeliveryOnsite: basicInfo.sopTrainingDeliveryOnsite || false,
            sopTrainingArrangedBy: basicInfo.sopTrainingArrangedBy || null,
            gmpTrainingProvided: basicInfo.gmpTrainingProvided || false,
            gmpTrainingDeliveryElectronically: basicInfo.gmpTrainingDeliveryElectronically || false,
            gmpTrainingDeliveryOnsite: basicInfo.gmpTrainingDeliveryOnsite || false,
            gmpTrainingArrangedBy: basicInfo.gmpTrainingArrangedBy || '',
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

        const basicInfoData: any = {
            id: record.id || null,
            documentNumber: record.documentNumber || '',
            clientName: record.clientName || '',
            clientAddress: record.clientAddress || '',
            clientWebsite: record.clientWebsite || '',
            mahHolder: record.mahHolder ?? null,
            asOfDate: record.asOfDate ? new Date(record.asOfDate) : null,
            servicesProvidedByQc: record.servicesProvidedByQc || null,
            generalOverviewNotes: record.generalOverviewNotes || '',
            documentControlType: record.documentControlToClient || null,
            documentControlContact: record.documentControlToClientContactId || null,
            sopTrainingProvided: record.sopTrainingProvided || false,
            sopTrainingDeliveryElectronically: record.sopTrainingDeliveryElectronically || false,
            sopTrainingDeliveryOnsite: record.sopTrainingDeliveryOnsite || false,
            sopTrainingArrangedBy: record.sopTrainingArrangedBy || '',
            gmpTrainingProvided: record.gmpTrainingProvided || false,
            gmpTrainingDeliveryElectronically: record.gmpTrainingDeliveryElectronically || false,
            gmpTrainingDeliveryOnsite: record.gmpTrainingDeliveryOnsite || false,
            gmpTrainingArrangedBy: record.gmpTrainingArrangedBy || '',
            clientQualityManualReferenceNumber: record.clientQualityManualReferenceNumber || '',
        };

        if (record.generalOverview && Array.isArray(record.generalOverview)) {
            record.generalOverview.forEach((overview: any) => {
                if (overview.isSelected && overview.overviewType) {
                    basicInfoData[`generalOverview_${overview.overviewType}`] = true;
                }
            });
        }

        if (record.licensableActivities && Array.isArray(record.licensableActivities)) {
            record.licensableActivities.forEach((activity: any) => {
                if (activity.isSelected && activity.activityType) {
                    basicInfoData[`licensableActivity_${activity.activityType}`] = true;
                }
            });
        }

        if (record.productStorageConfigs && Array.isArray(record.productStorageConfigs)) {
            record.productStorageConfigs.forEach((storage: any) => {
                if (storage.isSelected && storage.storageType) {
                    basicInfoData[`productStorage_${storage.storageType}`] = true;
                }
            });
        }

        populatedData[FormSectionType.BASIC_INFORMATION] = basicInfoData;

        if (record.organizations && Array.isArray(record.organizations)) {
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
                    qualityAgreement: org.qualityAgreement || '',
                    isWholesaleLicenseConfirmed: org.isWholesaleLicenseConfirmed || false,
                    wholesaleLicenseMethod: org.wholesaleLicenseMethod || '',
                    notes: org.notes || '',
                    hasDel: org.hasDel || false,
                    hasNhpSiteLicence: org.hasNhpSiteLicence || false,
                    hasMdel: org.hasMdel || false,
                    hasDealersLicence: org.hasDealersLicence || false,
                    isLicenseAvailable: org.isLicenseAvailable !== undefined ? org.isLicenseAvailable : true,
                    sampleRetentionAnnex: org.sampleRetentionAnnex,
                    sampleRetentionComments: org.sampleRetentionComments || '',
                    testingServiceApi: org.testingServiceApi || false,
                    testingServiceId: org.testingServiceId || false,
                    testingServiceConfirmatory: org.testingServiceConfirmatory || false,
                    specialLabNotes: org.specialLabNotes || '',
                    lotReleaseBlockedUntilConfirmatory: org.lotReleaseBlockedUntilConfirmatory || false,
                    lotReleaseComments: org.lotReleaseComments || '',
                    organizationContacts: org.contacts || [],
                };
            });
        }

        if (record.products && Array.isArray(record.products)) {
            record.products.forEach((product: any, index: number) => {
                const sectionId = index === 0 ? 'products' : `products-${index + 1}`;
                populatedData[sectionId] = {
                    id: product.id,
                    productName: product.productName || '',
                    alternateName: product.alternateName || '',
                    approvalLaunchNotes: product.approvalLaunchNotes || '',
                    discontinuationNotes: product.discontinuationNotes || '',
                };
            });
        }

        if (record.contacts && Array.isArray(record.contacts)) {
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
            });
        }

        if (record.documentApprovals && Array.isArray(record.documentApprovals)) {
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
            });
        }

        if (record.processConfigs) {
            const configs = record.processConfigs;

            if (configs.recall) {
                populatedData['recall-process'] = {
                    id: configs.recall.id,
                    emergencyContact1Id: configs.recall.emergencyContact1Id,
                    emergencyContact2Id: configs.recall.emergencyContact2Id,
                    followUpToHcContactId: configs.recall.followUpToHcContactId,
                    reportingToHcContactId: configs.recall.reportingToHcContactId,
                    notes: configs.recall.notes || '',
                    sops: configs.recall.sops || '',
                };
            }

            if (configs.disposition && Array.isArray(configs.disposition)) {
                configs.disposition.forEach((config: any, index: number) => {
                    const sectionId = index === 0 ? 'disposition-process' : `disposition-process-${index + 1}`;

                    let productName = '';
                    if (config.productId && record.products && Array.isArray(record.products)) {
                        const product = record.products.find((p: any) => p.id === config.productId);
                        productName = product?.productName || '';
                    }

                    let qaDocPackageProviderContactName = '';
                    let receivingDocsProviderContactName = '';
                    let tempDataLoggerContactName = '';

                    if (record.contacts && Array.isArray(record.contacts)) {
                        if (config.qaDocPackageProviderContactId) {
                            const contact = record.contacts.find(
                                (c: any) => c.id === config.qaDocPackageProviderContactId,
                            );
                            qaDocPackageProviderContactName = contact?.fullName || '';
                        }
                        if (config.receivingDocsProviderContactId) {
                            const contact = record.contacts.find(
                                (c: any) => c.id === config.receivingDocsProviderContactId,
                            );
                            receivingDocsProviderContactName = contact?.fullName || '';
                        }
                        if (config.tempDataLoggerContactId) {
                            const contact = record.contacts.find((c: any) => c.id === config.tempDataLoggerContactId);
                            tempDataLoggerContactName = contact?.fullName || '';
                        }
                    }

                    populatedData[sectionId] = {
                        id: config.id,
                        productId: config.productId || '',
                        productName: productName,
                        qaDocPackageProviderContactId: config.qaDocPackageProviderContactId || '',
                        qaDocPackageProviderContactName: qaDocPackageProviderContactName,
                        receivingDocsProviderContactId: config.receivingDocsProviderContactId || '',
                        receivingDocsProviderContactName: receivingDocsProviderContactName,
                        tempDataLoggerContactId: config.tempDataLoggerContactId || '',
                        tempDataLoggerContactName: tempDataLoggerContactName,
                        contacts: config.contacts || [], // Add contacts array from API
                        samplingRequired: config.samplingRequired || false,
                        samplingNotes: config.samplingNotes || '',
                        packagingInspectionByQnc: config.packagingInspectionByQnc || false,
                        packagingInspectionByQncComments: config.packagingInspectionByQncComments || '',
                        testSampleRequiresDatalogger: config.testSampleRequiresDatalogger || false,
                        testSampleRequiresDataloggerComments: config.testSampleRequiresDataloggerComments || '',
                        sampleRequestEmailTo: config.sampleRequestEmailTo || '',
                        sampleRequestEmailCc: config.sampleRequestEmailCc || '',
                        releaseNotificationFormat: config.releaseNotificationFormat || '',
                        approvalEmailTo: config.approvalEmailTo || '',
                        approvalEmailCc: config.approvalEmailCc || '',
                        assessmentNotes: config.assessmentNotes || '',
                        notes: config.notes || '',
                    };
                });
            }

            if (configs.complaints) {
                populatedData['complaints-process'] = {
                    id: configs.complaints.id,
                    intakeReportOrganizationId: configs.complaints.intakeReportOrganizationId || '',
                    intakeReportOrganizationName: configs.complaints.intakeReportOrganizationName || '',
                    intakeReportEmail: configs.complaints.intakeReportEmail || '',
                    intakeReportPhone: configs.complaints.intakeReportPhone || '',
                    firstProvidedToEmail: configs.complaints.firstProvidedToEmail || '',
                    qncReceivesFromEmail: configs.complaints.qncReceivesFromEmail || '',
                    qncSendsToEmail: configs.complaints.qncSendsToEmail || '',
                    reconciliationRequired: configs.complaints.reconciliationRequired || false,
                    reconciliationFrequency: configs.complaints.reconciliationFrequency || '',
                    investigationReportFrom: configs.complaints.investigationReportFrom || '',
                    investigationReportDueDays: configs.complaints.investigationReportDueDays || 0,
                    zenProjectDueDays: configs.complaints.zenProjectDueDays || 0,
                    notes: configs.complaints.notes || '',
                    sops: configs.complaints.sops || [],
                };
            }

            if (configs.pv) {
                populatedData['pv-process'] = {
                    id: configs.pv.id,
                    aeAssessmentOrganizationId: configs.pv.aeAssessmentOrganizationId || '',
                    aeAssessmentOrganizationName: configs.pv.aeAssessmentOrganizationName || '',
                    aeReportingEmail: configs.pv.aeReportingEmail || '',
                    pmsOrganizationId: configs.pv.pmsOrganizationId || '',
                    pmsOrganizationName: configs.pv.pmsOrganizationName || '',
                    pmsEmail: configs.pv.pmsEmail || '',
                    literatureSearchOrganizationId: configs.pv.literatureSearchOrganizationId || '',
                    literatureSearchOrganizationName: configs.pv.literatureSearchOrganizationName || '',
                    notes: configs.pv.notes || '',
                    sops: configs.pv.sops || [],
                };
            }

            if (configs.tempExcursion) {
                populatedData['temp-excursion-post-release'] = {
                    id: configs.tempExcursion.id,
                    howEventLogged: configs.tempExcursion.howEventLogged || '',
                    intakeOrganizationId: configs.tempExcursion.intakeOrganizationId || '',
                    intakeOrganizationName: configs.tempExcursion.intakeOrganizationName || '',
                    clientQaContactEmail: configs.tempExcursion.clientQaContactEmail || '',
                    clientProcedureRef: configs.tempExcursion.clientProcedureRef || '',
                    notes: configs.tempExcursion.notes || '',
                };
            }

            if (configs.returns) {
                populatedData['returns-process'] = {
                    id: configs.returns.id,
                    hasNoReturnPolicy: configs.returns.hasNoReturnPolicy || false,
                    usesWarehouseReturnsForm: configs.returns.usesWarehouseReturnsForm || false,
                    noReturnPolicyComments: configs.returns.noReturnPolicyComments || '',
                    warehouseReturnsFormComments: configs.returns.warehouseReturnsFormComments || '',
                    notes: configs.returns.notes || '',
                };
            }

            if (configs.destruction) {
                populatedData['destruction-process'] = {
                    id: configs.destruction.id,
                    approvedByQnCOnly: configs.destruction.approvedByQncOnly || false,
                    approvedByQnCOnlyComments: configs.destruction.approvedByQncOnlyComments || '',
                    approvedByQnCAndClient: configs.destruction.approvedByQncAndClient || false,
                    approvedByQnCAndClientComments: configs.destruction.approvedByQncAndClientComments || '',
                    certificateOfDestructionReq: configs.destruction.certificateOfDestructionReq || false,
                    warehouseDamageReportRef: configs.destruction.warehouseDamageReportRef || '',
                    productOnHoldReportDetails: configs.destruction.productOnHoldReportDetails || '',
                    shortDatedReportDetails: configs.destruction.shortDatedReportDetails || '',
                    notes: configs.destruction.notes || '',
                };
            }

            if (configs.hcLotRelease && Array.isArray(configs.hcLotRelease)) {
                configs.hcLotRelease.forEach((config: any, index: number) => {
                    let productName = '';
                    if (config.productId && record.products && Array.isArray(record.products)) {
                        const product = record.products.find((p: any) => p.id === config.productId);
                        productName = product?.productName || '';
                    }

                    const sectionId = index === 0 ? 'hc-lot-release' : `hc-lot-release-${index + 1}`;
                    populatedData[sectionId] = {
                        id: config.id,
                        productId: config.productId || '',
                        productName: productName,
                        group: config.group || 'Group 2',
                        submissionEmailTo: config.submissionEmailTo || '',
                        submittedBy: config.submittedBy || '',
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

        const warehouseProductManagementByWarehouseId = new Map<string, any>();
        if (record.warehouseProductManagement && Array.isArray(record.warehouseProductManagement)) {
            record.warehouseProductManagement.forEach((pm: any) => {
                const warehouseId = pm?.warehouseDetailId || pm?.warehouse_detail_id;
                if (warehouseId) {
                    warehouseProductManagementByWarehouseId.set(warehouseId, pm);
                }
            });
        }

        if (record.warehouseDetails && Array.isArray(record.warehouseDetails)) {
            record.warehouseDetails.forEach((warehouse: any, index: number) => {
                const sectionId = index === 0 ? 'warehouse-details' : `warehouse-details-${index + 1}`;
                const pm = warehouseProductManagementByWarehouseId.get(warehouse.id);
                populatedData[sectionId] = {
                    id: warehouse.id,
                    organizationId: warehouse.organizationId || '',
                    warehouseName: warehouse.warehouseName || '',
                    warehouseAddress: warehouse.warehouseAddress || '',
                    warehouseWebsite: warehouse.warehouseWebsite || '',
                    warehouseContactId: warehouse.warehouseContactId || null,
                    storageType: warehouse.storageType || '',
                    clientImporterDelAnnex: warehouse.clientImporterDelAnnex || false,
                    hasOwnQms: warehouse.hasOwnQms || false,
                    usesQncQms: warehouse.usesQncQms || false,
                    tempMonitoringVendor: warehouse.tempMonitoringVendor || '',
                    tempMonitoringReportFrequency: warehouse.tempMonitoringReportFrequency || '',
                    tempMonitoringAutomatedAlerts: warehouse.tempMonitoringAutomatedAlerts || false,
                    tempMonitoringClientDownloads: warehouse.tempMonitoringClientDownloads || false,
                    tempMonitoringSelfInspection: warehouse.tempMonitoringSelfInspection || false,
                    sanitationPerformedBy: warehouse.sanitationPerformedBy || '',
                    sanitationSelfInspectionFreq: warehouse.sanitationSelfInspectionFreq || '',
                    sanitationSelfInspection: warehouse.sanitationSelfInspection || false,
                    sanitationClientDownloads: warehouse.sanitationClientDownloads || false,
                    pestControlVendor: warehouse.pestControlVendor || '',
                    pestControlSelfInspectionFreq: warehouse.pestControlSelfInspectionFreq || '',
                    pestControlSelfInspection: warehouse.pestControlSelfInspection || false,
                    pestControlClientDownloads: warehouse.pestControlClientDownloads || false,
                    pestControlAutomatedAlerts: warehouse.pestControlAutomatedAlerts || false,
                    temperatureControlled: warehouse.temperatureControlled || false,
                    temperatureRange: warehouse.temperatureRange || '',
                    gmpCertified: warehouse.gmpCertified || false,
                    gmpCertificationNumber: warehouse.gmpCertificationNumber || '',
                    gdpCertified: warehouse.gdpCertified || false,
                    gdpCertificationNumber: warehouse.gdpCertificationNumber || '',
                    specialHandlingRequirements: warehouse.specialHandlingRequirements || '',
                    notes: warehouse.notes || '',
                    contacts: warehouse.contacts || [],
                    sops: warehouse.sops || [],
                    warehouseProductManagement: {
                        id: pm?.id || '',
                        statusControlPrimary: pm?.statusControlPrimary || '',
                        wmsSystemName: pm?.wmsSystemName || '',
                        placardControlRef: pm?.placardControlRef || '',
                        productTrackingUnit: pm?.productTrackingUnit || '',
                        newProductSetupProcess: pm?.newProductSetupProcess || '',
                        storageAmbient15_30C: pm?.storageAmbient15_30C || false,
                        storageAmbient15_25C: pm?.storageAmbient15_25C || false,
                        storageColdChain2_8C: pm?.storageColdChain2_8C || false,
                        storageAerosolCage: pm?.storageAerosolCage || false,
                        storageControlledDrugCage: pm?.storageControlledDrugCage || false,
                        storageOtherDesc: pm?.storageOtherDesc || '',
                        wmsScreenshotOnReceipt: pm?.wmsScreenshotOnReceipt || false,
                        wmsScreenshotOnDisposition: pm?.wmsScreenshotOnDisposition || false,
                        notes: pm?.notes || '',
                    },
                };
            });
        }

        return populatedData;
    }
}
