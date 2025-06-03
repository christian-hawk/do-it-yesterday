import { 
    ClientRecord, 
    ClientRecordDetails, 
    Product, 
    Organization, 
    Contact, 
    SOP, 
    DispositionProcessConfig, 
    LicensableActivity,
    Site,
    HCLotReleaseConfig,
    ComplaintsProcessConfig,
    PVProcessConfig,
    RecallProcessConfig,
    TempExcursionPostReleaseConfig,
    WarehouseDetails,
    WarehouseProductManagement,
    ShippingProcessConfig,
    ReturnsProcessConfig,
    DestructionProcessConfig,
    DocumentApproval,
    ProductSiteRole,
    ProductTesterDetails,
    EntityContact
} from '@/app/shared/interfaces';

export const mockClientRecords: ClientRecord[] = [
    {
        recordId: 1,
        documentNumber: 'QR-043-5',
        clientName: 'ACME Pharmaceuticals Canada Inc.',
        clientAddress: '123 Business Parkway, Suite 400, Toronto, ON M1A 2B3',
        clientWebsite: 'www.acmepharma.com/canada/',
        asOfDate: '2025-03-26',
        servicesProvidedByQC: 'Quality Control Officer (QCO) services',
        generalOverviewNotes: 'Q&C\'s SOPs & systems are used for all quality activities including disposition, complaint handling, and pharmacovigilance.',
        qualityManualRef: 'QM-DOC-12345',
        createdAt: '2025-01-15T10:00:00Z',
        updatedAt: '2025-03-26T14:30:00Z'
    },
    {
        recordId: 2,
        documentNumber: 'QR-043-6',
        clientName: 'BioTech Solutions Ltd.',
        clientAddress: '456 Innovation Drive, Vancouver, BC V6B 1A1',
        clientWebsite: 'www.biotechsolutions.ca',
        asOfDate: '2025-02-15',
        servicesProvidedByQC: 'Quality Assurance and Regulatory Affairs support',
        generalOverviewNotes: 'Specialized in biologics and cell therapy products with enhanced cold chain requirements.',
        qualityManualRef: 'BTS-QM-2025',
        createdAt: '2025-02-01T09:15:00Z',
        updatedAt: '2025-02-15T16:45:00Z'
    },
    {
        recordId: 3,
        documentNumber: 'QR-043-7',
        clientName: 'Northern Health Products Inc.',
        clientAddress: '789 Medical Center Way, Calgary, AB T2P 1J9',
        clientWebsite: 'www.northernhealth.ca',
        asOfDate: '2025-01-10',
        servicesProvidedByQC: 'Full regulatory compliance and quality oversight',
        generalOverviewNotes: 'Multi-product portfolio with focus on specialty pharmaceuticals and medical devices.',
        qualityManualRef: 'NHP-QM-001',
        createdAt: '2025-01-05T11:30:00Z',
        updatedAt: '2025-01-10T13:20:00Z'
    }
];

export const mockProducts: Product[] = [
    {
        productId: 1,
        productName: 'MediProduct',
        alternateName: 'MPD-123',
        mahOrganizationId: 1,
        discontinuationNotes: '',
        approvalLaunchNotes: 'ProductB received Health Canada approval on 2024-08-15 and was launched in Q4 2024.',
        clientRecordId: 1
    },
    {
        productId: 2,
        productName: 'Defitelio',
        alternateName: 'DEF-456',
        mahOrganizationId: 1,
        discontinuationNotes: 'ProductA was discontinued as of 3Q2021 due to market conditions.',
        approvalLaunchNotes: 'Originally approved in 2018, discontinued in 2021.',
        clientRecordId: 1
    },
    {
        productId: 3,
        productName: 'BioTherapy-X',
        alternateName: 'BTX-789',
        mahOrganizationId: 2,
        discontinuationNotes: '',
        approvalLaunchNotes: 'Under review by Health Canada, expected approval Q2 2025.',
        clientRecordId: 2
    }
];

export const mockOrganizations: Organization[] = [
    {
        organizationId: 1,
        organizationName: 'ACME Pharmaceuticals Canada Inc. (as Importer)',
        address: '123 Business Parkway, Suite 400, Toronto, ON M1A 2B3',
        organizationType: 'Importer',
        delNumber: '3-001234 - B',
        nhpSiteLicence: '',
        mdelNumber: '',
        dealersLicence: '',
        notes: 'Primary importer for Canadian operations',
        clientRecordId: 1
    },
    {
        organizationId: 2,
        organizationName: 'ACME PHARMACEUTICALS GLOBAL LIMITED',
        address: 'Global Headquarters, Dublin, Ireland',
        organizationType: 'MAH',
        delNumber: '',
        nhpSiteLicence: '',
        mdelNumber: '',
        dealersLicence: '',
        notes: 'Marketing Authorization Holder',
        clientRecordId: 1
    },
    {
        organizationId: 3,
        organizationName: 'Lynden Logistics Canada',
        address: '999 Warehouse Boulevard, Mississauga, ON L5T 1A1',
        organizationType: '3PL',
        delNumber: '',
        nhpSiteLicence: '',
        mdelNumber: '',
        dealersLicence: '',
        notes: 'Third-party logistics and warehousing services',
        clientRecordId: 1
    }
];

export const mockSites: Site[] = [
    {
        siteId: 1,
        siteName: 'MANUFACTURECO EUROPE S.p.A.',
        address: '123 Industrial Zone, Milan, Italy',
        country: 'Italy',
        del: true,
        nhpSiteLicence: false,
        mdel: false,
        isMRA: true,
        notes: 'For APQR, send a request to their QA department'
    },
    {
        siteId: 2,
        siteName: 'BioLab Testing Solutions',
        address: '456 Science Park, Munich, Germany',
        country: 'Germany',
        del: false,
        nhpSiteLicence: false,
        mdel: false,
        isMRA: true,
        notes: 'Specialized in API and confirmatory testing'
    },
    {
        siteId: 3,
        siteName: 'Canadian Packaging Corp',
        address: '789 Industrial Ave, Toronto, ON',
        country: 'Canada',
        del: true,
        nhpSiteLicence: true,
        mdel: false,
        isMRA: false,
        notes: 'Primary and secondary packaging services'
    }
];

export const mockContacts: Contact[] = [
    {
        contactId: 1,
        fullName: 'Jane Smith',
        positionTitle: 'Director, Quality and Regulatory (Canada)',
        email: 'jane.smith@acmepharma.com',
        phone: '+1 800 555 1234'
    },
    {
        contactId: 2,
        fullName: 'Dr. Michael Johnson',
        positionTitle: 'VP Quality Assurance',
        email: 'michael.johnson@acmepharma.com',
        phone: '+1 800 555 5678'
    },
    {
        contactId: 3,
        fullName: 'Sarah Chen',
        positionTitle: 'Regulatory Affairs Manager',
        email: 'sarah.chen@biotechsolutions.ca',
        phone: '+1 604 555 9876'
    },
    {
        contactId: 4,
        fullName: 'Marco Rossi',
        positionTitle: 'QA Manager - Manufacturing',
        email: 'marco.rossi@manufactureco.it',
        phone: '+39 02 555 1234'
    },
    {
        contactId: 5,
        fullName: 'Emma Thompson',
        positionTitle: 'Emergency Response Coordinator',
        email: 'emergency@acmepharma.com',
        phone: '+1 800 555 9999'
    }
];

export const mockSOPs: SOP[] = [
    {
        sopId: 1,
        zenQmsId: 'ZEN-5432',
        sopNumber: 'ACME-QA-SOP-042',
        sopTitle: 'Product Complaint',
        sopRevision: '4.0',
        revisionDate: '2025-02-15',
        nextReviewDate: '2026-02-15',
        documentUrl: 'https://qnc.zenqms.com/docs/ACME-QA-SOP-042',
        managedBy: 'MAH',
        context: 'ClientComplaint',
        lastSyncedAt: '2025-04-05T14:30:22Z',
        syncStatus: 'Success'
    },
    {
        sopId: 2,
        zenQmsId: 'ZEN-5433',
        sopNumber: 'ACME-QA-SOP-123',
        sopTitle: 'Temperature Excursion Management',
        sopRevision: '3.2',
        revisionDate: '2025-01-20',
        nextReviewDate: '2026-01-20',
        documentUrl: 'https://qnc.zenqms.com/docs/ACME-QA-SOP-123',
        managedBy: '3PL QA',
        context: 'TempExcursion',
        lastSyncedAt: '2025-04-05T14:30:22Z',
        syncStatus: 'Success'
    }
];

export const mockDispositionConfig: DispositionProcessConfig = {
    dispositionConfigId: 1,
    clientRecordId: 1,
    productId: 1,
    qaDocPackageProviderContactId: 1,
    receivingDocsProviderContactId: 2,
    samplingRequired: true,
    samplingNotes: 'Samples required for all incoming lots for API testing',
    packagingInspectionByQnC: true,
    testSampleRequiresDatalogger: true,
    sampleRequestEmailTo: 'samples@acmepharma.com',
    sampleRequestEmailCC: 'qa-team@acmepharma.com,quality@qncservices.com',
    releaseNotificationFormat: 'ACME - [Product Name] - Lot [Lot Number] - RELEASED',
    approvalEmailTo: 'approvals@acmepharma.com',
    approvalEmailCC: 'qco@qncservices.com',
    tempDataLoggerContactId: 3,
    assessmentNotes: 'Standard disposition process applies with enhanced documentation requirements for controlled substances.'
};

export const mockHCLotReleaseConfigs: HCLotReleaseConfig[] = [
    {
        hcLotReleaseConfigId: 1,
        clientRecordId: 1,
        productId: 1,
        submittedBy: 'Q&C',
        submissionEmailTo: 'cerb.lot_release@hc-sc.gc.ca',
        notes: 'Standard Health Canada lot release process for biologics'
    }
];

export const mockComplaintsConfig: ComplaintsProcessConfig = {
    complaintsConfigId: 1,
    clientRecordId: 1,
    intakeReportOrganizationId: 3,
    intakeReportEmail: 'complaints@eversana.com',
    intakeReportPhone: '+1 800 555 2468',
    firstProvidedToEmail: 'complaints-intake@acmepharma.com',
    qncReceivesFromEmail: 'complaints@acmepharma.com',
    qncSendsToEmail: 'regulatory@acmepharma.com',
    reconciliationRequired: true,
    reconciliationFrequency: 'Monthly',
    investigationReportFrom: 'Jazz Pharmaceuticals',
    notes: 'Uses iEnvision system for complaint tracking and Veeva for regulatory reporting'
};

export const mockPVConfig: PVProcessConfig = {
    pvConfigId: 1,
    clientRecordId: 1,
    aeAssessmentOrganizationId: 2,
    aeReportingEmail: 'pharmacovigilance@acmepharma.com',
    pmsOrganizationId: 2,
    pmsEmail: 'pms@acmepharma.com',
    literatureSearchOrganizationId: 2,
    notes: 'Q&C not involved in AE assessment - handled by MAH directly'
};

export const mockRecallConfig: RecallProcessConfig = {
    recallConfigId: 1,
    clientRecordId: 1,
    emergencyContact1Id: 5,
    emergencyContact2Id: 1,
    reportingToHCContactId: 1,
    followUpToHCContactId: 2
};

export const mockTempExcursionConfig: TempExcursionPostReleaseConfig = {
    tempExcursionConfigId: 1,
    clientRecordId: 1,
    howEventLogged: 'Deviation',
    intakeOrganizationId: 3,
    clientQAContactEmail: 'qa-team@acmepharma.com',
    clientProcedureRef: 'ACME-QA-SOP-123',
    notes: '3PL deviations require CAPA and trending analysis'
};

export const mockWarehouseDetails: WarehouseDetails[] = [
    {
        warehouseDetailId: 1,
        organizationId: 3,
        clientImporterDELAnnex: true,
        hasOwnQMS: false,
        usesQnCQMS: true,
        tempMonitoringVendor: 'TempTracker Pro',
        tempMonitoringReportFrequency: 'Weekly',
        tempMonitoringAutomatedAlerts: true,
        tempMonitoringClientDownloads: false,
        tempMonitoringSelfInspection: true,
        sanitationPerformedBy: 'Warehouse staff',
        sanitationSelfInspectionFreq: 'Monthly',
        pestControlVendor: 'Orkin Canada',
        pestControlSelfInspectionFreq: 'Quarterly',
        notes: 'Short-dated product reports generated monthly. Client manual updated annually.'
    }
];

export const mockReturnsConfig: ReturnsProcessConfig = {
    returnsConfigId: 1,
    clientRecordId: 1,
    warehouseDetailId: 1,
    noReturnPolicyForSterile: true,
    allowReturnToStock: true,
    returnsFormUsedRef: 'QR-022',
    notes: 'Temperature excursions and damaged products require QCO assessment before return to stock decision'
};

export const mockDestructionConfig: DestructionProcessConfig = {
    destructionConfigId: 1,
    clientRecordId: 1,
    warehouseDetailId: 1,
    approvedByQnCOnly: false,
    approvedByQnCAndClient: true,
    warehouseDamageReportRef: 'W-017',
    productOnHoldReportDetails: 'Monthly Product on Hold by Location report generated automatically',
    shortDatedReportDetails: 'Short-dated products identified 6 months before expiry',
    certificateOfDestructionReq: true,
    notes: 'All QA-authorized items require dual approval before destruction'
};

export const mockDocumentApprovals: DocumentApproval[] = [
    {
        approvalId: 1,
        recordId: 1,
        signedBy: 'digital_signature_1',
        signerName: 'Jane Smith',
        signingReason: 'Initial client information record approval',
        signingTime: '2025-03-26T15:30:00Z',
        signatureHash: 'da39a3ee5e6b4b0d3255bfef95601890afd80709'
    },
    {
        approvalId: 2,
        recordId: 1,
        signedBy: 'digital_signature_2',
        signerName: 'Dr. Michael Johnson',
        signingReason: 'Annual review and update approval',
        signingTime: '2025-03-26T16:45:00Z',
        signatureHash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4'
    }
];

export const mockProductSiteRoles: ProductSiteRole[] = [
    {
        productSiteRoleId: 1,
        productId: 1,
        siteId: 1,
        roleType: 'Fabricator',
        isPrimarySiteForRole: true,
        notes: 'Primary manufacturing site for MediProduct API'
    },
    {
        productSiteRoleId: 2,
        productId: 1,
        siteId: 2,
        roleType: 'Tester',
        isPrimarySiteForRole: true,
        notes: 'Confirmatory testing for release'
    },
    {
        productSiteRoleId: 3,
        productId: 1,
        siteId: 3,
        roleType: 'PrimaryPackager',
        isPrimarySiteForRole: true,
        notes: 'Primary packaging for Canadian market'
    }
];

export const mockProductTesterDetails: ProductTesterDetails[] = [
    {
        productTesterDetailId: 1,
        productSiteRoleId: 2,
        testingServiceAPI: true,
        testingServiceID: true,
        testingServiceConfirmatory: true,
        confirmatoryTestReleaseHold: true,
        specialLabNotes: 'API testing requires 72-hour incubation period. Special handling for light-sensitive compounds.',
        testRequisitionDetails: 'Test requisitions must be submitted 5 business days before lot arrival. Include COA and specifications.'
    }
];

export const mockEntityContacts: EntityContact[] = [
    {
        entityContactId: 1,
        contactId: 1,
        entityId: 1,
        entityType: 'ClientRecord',
        roleDescription: 'Main Contact Customer Update',
        context: 'Primary point of contact for all client communications'
    },
    {
        entityContactId: 2,
        contactId: 4,
        entityId: 1,
        entityType: 'Site',
        roleDescription: 'Defitelio Fabricator QA',
        context: 'Quality assurance contact for Defitelio manufacturing'
    },
    {
        entityContactId: 3,
        contactId: 5,
        entityId: 1,
        entityType: 'ClientRecord',
        roleDescription: 'Emergency Contact',
        context: 'After-hours emergency response coordination'
    }
];

export const mockLicensableActivities: LicensableActivity[] = [
    {
        recordActivityId: 1,
        recordId: 1,
        activityType: 'Importer',
        isSelected: true,
        productStorageDetail: '3PL warehouse'
    },
    {
        recordActivityId: 2,
        recordId: 1,
        activityType: 'OTC Drug',
        isSelected: true,
        productStorageDetail: 'Direct ship'
    },
    {
        recordActivityId: 3,
        recordId: 1,
        activityType: 'Prescription Drug',
        isSelected: true,
        productStorageDetail: '3PL warehouse'
    },
    {
        recordActivityId: 4,
        recordId: 1,
        activityType: 'Controlled Drug',
        isSelected: false,
        productStorageDetail: ''
    },
    {
        recordActivityId: 5,
        recordId: 1,
        activityType: 'Medical Device',
        isSelected: false,
        productStorageDetail: ''
    },
    {
        recordActivityId: 6,
        recordId: 1,
        activityType: 'Natural Health Product',
        isSelected: true,
        productStorageDetail: 'Own warehouse'
    }
];

export const mockClientRecordDetails: ClientRecordDetails = {
    ...mockClientRecords[0],
    products: mockProducts.filter(p => p.clientRecordId === 1),
    organizations: mockOrganizations.filter(o => o.clientRecordId === 1),
    sites: mockSites,
    contacts: mockContacts,
    sops: mockSOPs,
    dispositionConfig: mockDispositionConfig,
    hcLotReleaseConfigs: mockHCLotReleaseConfigs,
    complaintsConfig: mockComplaintsConfig,
    pvConfig: mockPVConfig,
    recallConfig: mockRecallConfig,
    tempExcursionConfig: mockTempExcursionConfig,
    warehouseDetails: mockWarehouseDetails,
    returnsConfig: mockReturnsConfig,
    destructionConfig: mockDestructionConfig,
    documentApprovals: mockDocumentApprovals,
    productSiteRoles: mockProductSiteRoles,
    productTesterDetails: mockProductTesterDetails,
    entityContacts: mockEntityContacts
}; 