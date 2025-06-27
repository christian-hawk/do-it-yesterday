import { OrganizationType, SyncStatus, ShippingDirection } from '@qc/shared';

/** @deprecated Use ClientInformationRecordResponseDto from @qc/shared instead */
export interface ClientRecord {
    recordId: string;
    documentNumber: string;
    clientName: string;
    clientAddress?: string;
    clientWebsite?: string;
    asOfDate: string;
    servicesProvidedByQC?: string;
    generalOverviewNotes?: string;
    qualityManualRef?: string;
    productStorageType?: string;
    createdAt: string;
    updatedAt: string;
}

/** @deprecated Use ProductResponseDto from @qc/shared instead */
export interface Product {
    productId: string;
    productName: string;
    alternateName?: string;
    mahOrganizationId?: string;
    discontinuationNotes?: string;
    approvalLaunchNotes?: string;
    clientRecordId: string;
}

/** @deprecated Use OrganizationResponseDto from @qc/shared instead */
export interface Organization {
    organizationId: string;
    organizationName: string;
    address?: string;
    country?: string;
    organizationType: OrganizationType;
    delNumber?: string;
    hasDel?: boolean;
    nhpSiteLicence?: string;
    hasNhpSiteLicence?: boolean;
    mdelNumber?: string;
    hasMdel?: boolean;
    dealersLicence?: string;
    hasDealersLicence?: boolean;
    isMra?: boolean;
    notes?: string;
    clientRecordId?: string;
}

export interface Site {
    siteId: string;
    siteName: string;
    address?: string;
    country?: string;
    del: boolean;
    nhpSiteLicence: boolean;
    mdel: boolean;
    isMRA: boolean;
    notes?: string;
}

/** @deprecated Use ContactResponseDto from @qc/shared instead */
export interface Contact {
    contactId: string;
    fullName: string;
    positionTitle?: string;
    email?: string;
    phone?: string;
}

/** @deprecated Use SopResponseDto from @qc/shared instead */
export interface SOP {
    sopId: string;
    zenQmsId?: string;
    sopNumber: string;
    sopTitle?: string;
    sopRevision?: string;
    revisionDate?: string;
    nextReviewDate?: string;
    documentUrl?: string;
    managedBy?: string;
    context?: string;
    lastSyncedAt?: string;
    syncStatus?: SyncStatus;
}

export interface LicensableActivity {
    recordActivityId: string;
    recordId: string;
    activityType: string;
    isSelected: boolean;
}

export interface EntityContact {
    entityContactId: string;
    contactId: string;
    entityId: string;
    entityType: 'ClientRecord' | 'Organization' | 'Site' | 'ProductProcess';
    roleDescription?: string;
    context?: string;
}

export interface ProductSiteRole {
    productSiteRoleId: string;
    productId: string;
    siteId: string;
    roleType: 'Fabricator' | 'PrimaryPackager' | 'SecondaryPackager' | 'Tester';
    isPrimarySiteForRole: boolean;
    notes?: string;
}

export interface ProductOrganizationRole {
    productOrganizationRoleId: string;
    productId: string;
    organizationId: string;
    roleType: OrganizationType;
    isPrimaryForRole: boolean;
    notes?: string;
}

export interface ProductTesterDetails {
    productTesterDetailId: string;
    productSiteRoleId: string;
    testingServiceAPI: boolean;
    testingServiceID: boolean;
    testingServiceConfirmatory: boolean;
    confirmatoryTestReleaseHold: boolean;
    specialLabNotes?: string;
    testRequisitionDetails?: string;
}

export interface DispositionProcessConfig {
    dispositionConfigId: string;
    clientRecordId: string;
    productId?: string;
    qaDocPackageProviderContactId?: string;
    receivingDocsProviderContactId?: string;
    samplingRequired: boolean;
    samplingNotes?: string;
    packagingInspectionByQnC: boolean;
    testSampleRequiresDatalogger: boolean;
    sampleRequestEmailTo?: string;
    sampleRequestEmailCC?: string;
    releaseNotificationFormat?: string;
    approvalEmailTo?: string;
    approvalEmailCC?: string;
    tempDataLoggerContactId?: string;
    assessmentNotes?: string;
    notes?: string;
}

export interface HCLotReleaseConfig {
    hcLotReleaseConfigId: string;
    clientRecordId: string;
    productId: string;
    submittedBy?: string;
    submissionEmailTo?: string;
    notes?: string;
}

export interface ComplaintsProcessConfig {
    complaintsConfigId: string;
    clientRecordId: string;
    intakeReportOrganizationId?: string;
    intakeReportEmail?: string;
    intakeReportPhone?: string;
    firstProvidedToEmail?: string;
    qncReceivesFromEmail?: string;
    qncSendsToEmail?: string;
    reconciliationRequired: boolean;
    reconciliationFrequency?: string;
    investigationReportFrom?: string;
    notes?: string;
}

export interface PVProcessConfig {
    pvConfigId: string;
    clientRecordId: string;
    aeAssessmentOrganizationId?: string;
    aeReportingEmail?: string;
    pmsOrganizationId?: string;
    pmsEmail?: string;
    literatureSearchOrganizationId?: string;
    notes?: string;
}

export interface RecallProcessConfig {
    recallConfigId: string;
    clientRecordId: string;
    emergencyContact1Id?: string;
    emergencyContact2Id?: string;
    reportingToHCContactId?: string;
    followUpToHCContactId?: string;
    notes?: string;
}

export interface TempExcursionPostReleaseConfig {
    tempExcursionConfigId: string;
    clientRecordId: string;
    howEventLogged?: string;
    intakeOrganizationId?: string;
    clientQAContactEmail?: string;
    clientProcedureRef?: string;
    notes?: string;
}

export interface WarehouseDetails {
    warehouseDetailId: string;
    organizationId: string;
    clientImporterDELAnnex: boolean;
    hasOwnQMS: boolean;
    usesQnCQMS: boolean;
    tempMonitoringVendor?: string;
    tempMonitoringReportFrequency?: string;
    tempMonitoringAutomatedAlerts: boolean;
    tempMonitoringClientDownloads: boolean;
    tempMonitoringSelfInspection: boolean;
    sanitationPerformedBy?: string;
    sanitationSelfInspectionFreq?: string;
    pestControlVendor?: string;
    pestControlSelfInspectionFreq?: string;
    notes?: string;
}

export interface WarehouseProductManagement {
    warehouseProdMgmtId: string;
    warehouseDetailId: string;
    statusControlPrimary?: string;
    wmsSystemName?: string;
    placardControlRef?: string;
    newProductSetupProcess?: string;
    storageAmbient15_30C: boolean;
    storageAmbient15_25C: boolean;
    storageColdChain2_8C: boolean;
    storageAerosolCage: boolean;
    storageControlledDrugCage: boolean;
    storageOtherDesc?: string;
    productTrackingUnit?: string;
    wmsScreenshotOnReceipt: boolean;
    wmsScreenshotOnDisposition: boolean;
}

export interface ShippingProcessConfig {
    shippingConfigId: string;
    warehouseDetailId: string;
    productId: string;
    direction: ShippingDirection;
    controlledTempShippingUsed: boolean;
    containerOrVehicleType?: string;
    tempDataLoggersUsed: boolean;
    loggerType?: string;
    loggerLocation?: string;
    heatedServiceRequired: boolean;
    heatedServiceDateRange?: string;
    protectFromFreezingRequired: boolean;
    transportationProviderName?: string;
    logisticsContactId?: string;
    notes?: string;
}

export interface ReturnsProcessConfig {
    returnsConfigId: string;
    clientRecordId: string;
    warehouseDetailId?: string;
    noReturnPolicyForSterile: boolean;
    allowReturnToStock: boolean;
    returnsFormUsedRef?: string;
    notes?: string;
}

export interface DestructionProcessConfig {
    destructionConfigId: string;
    clientRecordId: string;
    warehouseDetailId?: string;
    approvedByQnCOnly: boolean;
    approvedByQnCAndClient: boolean;
    warehouseDamageReportRef?: string;
    productOnHoldReportDetails?: string;
    shortDatedReportDetails?: string;
    certificateOfDestructionReq: boolean;
    notes?: string;
}

export interface AnnualActivitiesConfig {
    annualActivitiesConfigId: string;
    clientRecordId: string;
    aprRequired: boolean;
    aprCoordinatorContactId?: string;
    aprReportingPeriod?: string;
    selfInspectionRequired: boolean;
    selfInspectionCoordinatorContactId?: string;
    selfInspectionFrequency?: string;
    qaReviewRequired: boolean;
    qaReviewCoordinatorContactId?: string;
    qaReviewFrequency?: string;
    annualReportHcRequired: boolean;
    hcAnnualReportContactId?: string;
    hcAnnualReportRequirements?: string;
    notes?: string;
}

export interface MedicalDeviceReleaseConfig {
    medicalDeviceReleaseConfigId: string;
    clientRecordId: string;
    receivedIntoQuarantine: boolean;
    verificationByQcRequired: boolean;
    destructionApprovedByQc: boolean;
    notes?: string;
}

export interface MandatoryProblemReportingConfig {
    mandatoryProblemReportingConfigId: string;
    clientRecordId: string;
    companyDoingAssessmentId?: string;
    assessmentEmail?: string;
    companyResponsibleForReportingId?: string;
    reportingEmail?: string;
    notes?: string;
}

export interface CreateClientInformationRecordRequest {
    documentNumber: string;
    clientName: string;
    clientAddress?: string;
    clientWebsite?: string;
    asOfDate: string;
    servicesProvidedByQC?: string;
    generalOverviewNotes?: string;
    qualityManualRef?: string;
    productStorageType?: string;
}

export interface UpdateClientInformationRecordRequest extends Partial<CreateClientInformationRecordRequest> {}

export interface DocumentApproval {
    approvalId: string;
    recordId: string;
    signedBy?: string;
    signerName?: string;
    signingReason?: string;
    signingTime?: string;
    signatureHash?: string;
}

export interface ClientRecordDetails extends ClientRecord {
    products: Product[];
    organizations: Organization[];
    sites: Site[];
    contacts: Contact[];
    sops: SOP[];
    licensableActivities: LicensableActivity[];
    dispositionConfig?: DispositionProcessConfig;
    hcLotReleaseConfigs: HCLotReleaseConfig[];
    complaintsConfig?: ComplaintsProcessConfig;
    pvConfig?: PVProcessConfig;
    recallConfig?: RecallProcessConfig;
    tempExcursionConfig?: TempExcursionPostReleaseConfig;
    warehouseDetails: WarehouseDetails[];
    warehouseProductManagement: WarehouseProductManagement[];
    shippingConfigs: ShippingProcessConfig[];
    returnsConfig?: ReturnsProcessConfig;
    destructionConfig?: DestructionProcessConfig;
    documentApprovals: DocumentApproval[];
    productSiteRoles: ProductSiteRole[];
    productOrganizationRoles: ProductOrganizationRole[];
    productTesterDetails: ProductTesterDetails[];
    entityContacts: EntityContact[];
    annualActivitiesConfig?: AnnualActivitiesConfig;
    medicalDeviceReleaseConfig?: MedicalDeviceReleaseConfig;
    mandatoryProblemReportingConfig?: MandatoryProblemReportingConfig;
} 