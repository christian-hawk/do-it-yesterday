export interface ClientRecord {
    recordId: number;
    documentNumber: string;
    clientName: string;
    clientAddress?: string;
    clientWebsite?: string;
    asOfDate: string;
    servicesProvidedByQC?: string;
    generalOverviewNotes?: string;
    qualityManualRef?: string;
    createdAt: string;
    updatedAt: string;
}

export interface Product {
    productId: number;
    productName: string;
    alternateName?: string;
    mahOrganizationId?: number;
    discontinuationNotes?: string;
    approvalLaunchNotes?: string;
    clientRecordId: number;
}

export interface Organization {
    organizationId: number;
    organizationName: string;
    address?: string;
    organizationType: 'Importer' | 'Distributor' | 'MAH' | '3PL' | 'Client';
    delNumber?: string;
    nhpSiteLicence?: string;
    mdelNumber?: string;
    dealersLicence?: string;
    notes?: string;
    clientRecordId: number;
}

export interface Site {
    siteId: number;
    siteName: string;
    address?: string;
    country?: string;
    del: boolean;
    nhpSiteLicence: boolean;
    mdel: boolean;
    isMRA: boolean;
    notes?: string;
}

export interface Contact {
    contactId: number;
    fullName: string;
    positionTitle?: string;
    email?: string;
    phone?: string;
}

export interface SOP {
    sopId: number;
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
    syncStatus?: 'Success' | 'Pending' | 'Error';
}

export interface LicensableActivity {
    recordActivityId: number;
    recordId: number;
    activityType: string;
    isSelected: boolean;
    productStorageDetail?: string;
}

export interface EntityContact {
    entityContactId: number;
    contactId: number;
    entityId: number;
    entityType: 'ClientRecord' | 'Organization' | 'Site' | 'ProductProcess';
    roleDescription?: string;
    context?: string;
}

export interface ProductSiteRole {
    productSiteRoleId: number;
    productId: number;
    siteId: number;
    roleType: 'Fabricator' | 'PrimaryPackager' | 'SecondaryPackager' | 'Tester';
    isPrimarySiteForRole: boolean;
    notes?: string;
}

export interface ProductTesterDetails {
    productTesterDetailId: number;
    productSiteRoleId: number;
    testingServiceAPI: boolean;
    testingServiceID: boolean;
    testingServiceConfirmatory: boolean;
    confirmatoryTestReleaseHold: boolean;
    specialLabNotes?: string;
    testRequisitionDetails?: string;
}

export interface DispositionProcessConfig {
    dispositionConfigId: number;
    clientRecordId: number;
    productId?: number;
    qaDocPackageProviderContactId?: number;
    receivingDocsProviderContactId?: number;
    samplingRequired: boolean;
    samplingNotes?: string;
    packagingInspectionByQnC: boolean;
    testSampleRequiresDatalogger: boolean;
    sampleRequestEmailTo?: string;
    sampleRequestEmailCC?: string;
    releaseNotificationFormat?: string;
    approvalEmailTo?: string;
    approvalEmailCC?: string;
    tempDataLoggerContactId?: number;
    assessmentNotes?: string;
}

export interface HCLotReleaseConfig {
    hcLotReleaseConfigId: number;
    clientRecordId: number;
    productId: number;
    submittedBy?: string;
    submissionEmailTo?: string;
    notes?: string;
}

export interface ComplaintsProcessConfig {
    complaintsConfigId: number;
    clientRecordId: number;
    intakeReportOrganizationId?: number;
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
    pvConfigId: number;
    clientRecordId: number;
    aeAssessmentOrganizationId?: number;
    aeReportingEmail?: string;
    pmsOrganizationId?: number;
    pmsEmail?: string;
    literatureSearchOrganizationId?: number;
    notes?: string;
}

export interface RecallProcessConfig {
    recallConfigId: number;
    clientRecordId: number;
    emergencyContact1Id?: number;
    emergencyContact2Id?: number;
    reportingToHCContactId?: number;
    followUpToHCContactId?: number;
}

export interface TempExcursionPostReleaseConfig {
    tempExcursionConfigId: number;
    clientRecordId: number;
    howEventLogged?: string;
    intakeOrganizationId?: number;
    clientQAContactEmail?: string;
    clientProcedureRef?: string;
    notes?: string;
}

export interface WarehouseDetails {
    warehouseDetailId: number;
    organizationId: number;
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
    warehouseProdMgmtId: number;
    warehouseDetailId: number;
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
    shippingConfigId: number;
    warehouseDetailId: number;
    productId: number;
    direction: 'Inbound' | 'Outbound';
    controlledTempShippingUsed: boolean;
    containerOrVehicleType?: string;
    tempDataLoggersUsed: boolean;
    loggerType?: string;
    loggerLocation?: string;
    heatedServiceRequired: boolean;
    heatedServiceDateRange?: string;
    protectFromFreezingRequired: boolean;
    transportationProviderName?: string;
    logisticsContactId?: number;
    notes?: string;
}

export interface ReturnsProcessConfig {
    returnsConfigId: number;
    clientRecordId: number;
    warehouseDetailId?: number;
    noReturnPolicyForSterile: boolean;
    allowReturnToStock: boolean;
    returnsFormUsedRef?: string;
    notes?: string;
}

export interface DestructionProcessConfig {
    destructionConfigId: number;
    clientRecordId: number;
    warehouseDetailId?: number;
    approvedByQnCOnly: boolean;
    approvedByQnCAndClient: boolean;
    warehouseDamageReportRef?: string;
    productOnHoldReportDetails?: string;
    shortDatedReportDetails?: string;
    certificateOfDestructionReq: boolean;
    notes?: string;
}

export interface DocumentApproval {
    approvalId: number;
    recordId: number;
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
    dispositionConfig?: DispositionProcessConfig;
    hcLotReleaseConfigs: HCLotReleaseConfig[];
    complaintsConfig?: ComplaintsProcessConfig;
    pvConfig?: PVProcessConfig;
    recallConfig?: RecallProcessConfig;
    tempExcursionConfig?: TempExcursionPostReleaseConfig;
    warehouseDetails: WarehouseDetails[];
    returnsConfig?: ReturnsProcessConfig;
    destructionConfig?: DestructionProcessConfig;
    documentApprovals: DocumentApproval[];
    productSiteRoles: ProductSiteRole[];
    productTesterDetails: ProductTesterDetails[];
    entityContacts: EntityContact[];
} 