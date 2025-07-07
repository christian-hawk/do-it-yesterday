import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest } from 'rxjs';
import { map, distinctUntilChanged } from 'rxjs/operators';
import { FormSection, FormConfiguration, NavigationItem, FormSectionType } from './form-section.interface';

interface FormSectionData {
    sectionId: string;
    data: any;
    isValid: boolean;
    isDirty: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class FormManagerService {
    private formSections$ = new BehaviorSubject<FormSection[]>([]);
    private _formData$ = new BehaviorSubject<Map<string, any>>(new Map());
    private validationState$ = new BehaviorSubject<Map<string, boolean>>(new Map());
    private activeSection$ = new BehaviorSubject<string>('');
    private originalData = new Map<string, any>();
    private changeTracker = new Map<string, boolean>();

    constructor() {
        this.initializeDefaultSections();
    }

    get sections$(): Observable<FormSection[]> {
        return this.formSections$.asObservable();
    }

    get navigationItems$(): Observable<NavigationItem[]> {
        return combineLatest([this.formSections$, this.validationState$, this.activeSection$]).pipe(
            map(([sections, validationState, activeSection]) =>
                sections.map((section) => ({
                    id: section.id,
                    title: section.title,
                    isActive: section.id === activeSection,
                    isCompleted: section.isCompleted,
                    isRequired: section.isRequired,
                    hasErrors: !validationState.get(section.id),
                })),
            ),
        );
    }

    get formConfiguration$(): Observable<FormConfiguration> {
        return combineLatest([this.sections$, this.navigationItems$]).pipe(
            map(([sections, navigationItems]) => ({
                sections,
                allowedSections: this.getAvailableSections(sections),
                navigationItems,
            })),
        );
    }

    get isFormValid$(): Observable<boolean> {
        return combineLatest([this.formSections$, this.validationState$]).pipe(
            map(([sections, validationState]) => {
                const requiredSections = sections.filter((s) => s.isRequired);
                return requiredSections.every((section) => validationState.get(section.id) === true);
            }),
        );
    }

    get formData$(): Observable<Map<string, any>> {
        return this._formData$.asObservable();
    }

    getCurrentConfiguration(): FormConfiguration {
        const sections = this.formSections$.value;
        const validationState = this.validationState$.value;
        const activeSection = this.activeSection$.value;

        const navigationItems: NavigationItem[] = sections.map((section) => ({
            id: section.id,
            title: section.title,
            isActive: section.id === activeSection,
            isCompleted: section.isCompleted,
            isRequired: section.isRequired,
            hasErrors: !validationState.get(section.id),
        }));

        return {
            sections,
            allowedSections: this.getAvailableSections(sections),
            navigationItems,
        };
    }

    setActiveSection(sectionId: string): void {
        this.activeSection$.next(sectionId);
    }

    getActiveSection(): string {
        return this.activeSection$.value;
    }

    getCurrentSections(): FormSection[] {
        return this.formSections$.value;
    }

    addSection(sectionType: FormSectionType): void {
        const currentSections = this.formSections$.value;
        const sectionConfig = this.getSectionConfiguration(sectionType);

        if (!sectionConfig.allowMultiple && currentSections.some((s) => s.id.startsWith(sectionConfig.id))) {
            return;
        }

        const existingCount = currentSections.filter((s) => s.id.startsWith(sectionConfig.id)).length;
        const sectionInstanceId = existingCount === 0 ? sectionConfig.id : `${sectionConfig.id}-${existingCount + 1}`;

        const sectionNumber = existingCount + 1;
        const sectionTitle =
            sectionConfig.allowMultiple && sectionNumber > 1
                ? `${sectionConfig.title} #${sectionNumber}`
                : sectionConfig.title;

        const newSection: FormSection = {
            ...sectionConfig,
            id: sectionInstanceId,
            title: sectionTitle,
            count: existingCount + 1,
            hasData: false,
            isCompleted: false,
        };

        if (sectionConfig.allowMultiple && existingCount === 1) {
            const updatedSections = currentSections.map((section) => {
                if (section.id === sectionConfig.id) {
                    return {
                        ...section,
                        title: `${sectionConfig.title} #1`,
                    };
                }
                return section;
            });
            this.formSections$.next([...updatedSections, newSection]);
        } else {
            this.formSections$.next([...currentSections, newSection]);
        }

        this.setActiveSection(sectionInstanceId);
    }

    hasDataInSection(sectionType: FormSectionType): boolean {
        const data = this._formData$.value.get(sectionType);
        if (!data) return false;

        if (Array.isArray(data)) {
            return data.length > 0;
        }

        return Object.keys(data).some((key) => {
            const value = data[key];
            return value !== null && value !== undefined && value !== '';
        });
    }

    getSectionCount(sectionType: FormSectionType): number {
        const sections = this.formSections$.value.filter((s) => s.id.startsWith(sectionType));
        return sections.length;
    }

    removeSection(sectionId: string): void {
        const currentSections = this.formSections$.value;
        const sectionToRemove = currentSections.find((s) => s.id === sectionId);

        if (!sectionToRemove || sectionToRemove.isRequired) {
            return;
        }

        const sectionsAfterRemoval = currentSections.filter((s) => s.id !== sectionId);

        if (sectionToRemove.allowMultiple) {
            const baseType = sectionToRemove.id.split('-')[0];
            const sectionConfig = this.getSectionConfiguration(baseType as FormSectionType);

            const sectionsOfType = sectionsAfterRemoval.filter((s) => s.id.startsWith(baseType));

            const updatedSections = sectionsAfterRemoval.map((section) => {
                if (section.id.startsWith(baseType)) {
                    if (sectionsOfType.length === 1) {
                        return {
                            ...section,
                            title: sectionConfig.title,
                        };
                    } else {
                        const index = sectionsOfType.findIndex((s) => s.id === section.id) + 1;
                        return {
                            ...section,
                            title: `${sectionConfig.title} #${index}`,
                        };
                    }
                }
                return section;
            });

            this.formSections$.next(updatedSections);
        } else {
            this.formSections$.next(sectionsAfterRemoval);
        }

        this._formData$.next(new Map([...this._formData$.value].filter(([key]) => key !== sectionId)));
        this.validationState$.next(new Map([...this.validationState$.value].filter(([key]) => key !== sectionId)));
    }

    updateSectionData(sectionId: string, data: any): void {
        console.log(`FormManagerService.updateSectionData(${sectionId}):`, data);
        const currentData = this._formData$.value;
        const existingData = currentData.get(sectionId);

        if (JSON.stringify(existingData) !== JSON.stringify(data)) {
            currentData.set(sectionId, data);
            this._formData$.next(new Map(currentData));
            console.log('FormData updated, current map:', this._formData$.value);

            this.updateSectionCompletion(sectionId, data);
            this.trackSectionChange(sectionId, data);
        }
    }

    updateSectionValidation(sectionId: string, isValid: boolean): void {
        const currentValidation = this.validationState$.value;
        currentValidation.set(sectionId, isValid);
        this.validationState$.next(new Map(currentValidation));
    }

    getFormData(): any {
        const data = this._formData$.value;
        const result: any = {};

        data.forEach((value, key) => {
            result[key] = value;
        });

        return result;
    }

    getSectionData(sectionId: string): any {
        return this._formData$.value.get(sectionId) || null;
    }

    isFormValid(): boolean {
        const validationState = this.validationState$.value;
        const requiredSections = this.formSections$.value.filter((s) => s.isRequired);

        return requiredSections.every((section) => validationState.get(section.id) === true);
    }

    resetForm(): void {
        this._formData$.next(new Map());
        this.validationState$.next(new Map());
        this.initializeDefaultSections();
    }

    populateFromRecord(record: any): void {
        if (!record) return;

        console.log('FormManagerService.populateFromRecord called with:', record);

        const basicInfoData: any = {
            id: record.id || null,
            documentNumber: record.documentNumber || '',
            clientName: record.clientName || '',
            clientAddress: record.clientAddress || '',
            clientWebsite: record.clientWebsite || '',
            asOfDate: record.asOfDate ? new Date(record.asOfDate) : null,
            servicesProvidedByQc: record.servicesProvidedByQc || null,
            generalOverviewNotes: record.generalOverviewNotes || '',
            documentControlToClient: record.documentControlToClient || null,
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
        this.updateSectionData(FormSectionType.BASIC_INFORMATION, basicInfoData);

        if (record.organizations && Array.isArray(record.organizations)) {
            console.log('Adding', record.organizations.length, 'organization sections');
            record.organizations.forEach((org: any, index: number) => {
                const sectionId = index === 0 ? 'organizations' : `organizations-${index + 1}`;
                this.addSection(FormSectionType.ORGANIZATIONS);
                this.updateSectionData(sectionId, {
                    id: org.id,
                    organizationName: org.organizationName || '',
                    organizationType: org.organizationType || '',
                    address: org.address || '',
                    delNumber: org.delNumber || '',
                    nhpSiteLicence: org.nhpSiteLicence || '',
                    mdelNumber: org.mdelNumber || '',
                    dealersLicence: org.dealersLicence || '',
                    notes: org.notes || '',
                });
                console.log(`Populated organization section ${sectionId} with:`, org);
            });
        }

        if (record.products && Array.isArray(record.products)) {
            console.log('Adding', record.products.length, 'product sections');
            record.products.forEach((product: any, index: number) => {
                const sectionId = index === 0 ? 'products' : `products-${index + 1}`;
                this.addSection(FormSectionType.PRODUCTS);
                this.updateSectionData(sectionId, {
                    id: product.id,
                    productName: product.productName || '',
                    alternateName: product.alternateName || '',
                    approvalLaunchNotes: product.approvalLaunchNotes || '',
                    discontinuationNotes: product.discontinuationNotes || '',
                });
                console.log(`Populated product section ${sectionId} with:`, product);
            });
        }

        if (record.contacts && Array.isArray(record.contacts)) {
            console.log('Adding', record.contacts.length, 'contact sections');
            record.contacts.forEach((contact: any, index: number) => {
                const sectionId = index === 0 ? 'contacts' : `contacts-${index + 1}`;
                this.addSection(FormSectionType.CONTACTS);
                this.updateSectionData(sectionId, {
                    id: contact.id,
                    contactId: contact.id,
                    entityContactId: contact.entityContactId,
                    fullName: contact.fullName || '',
                    positionTitle: contact.positionTitle || '',
                    email: contact.email || '',
                    phone: contact.phone || '',
                    context: contact.context || '',
                    roleDescription: contact.roleDescription || '',
                });
                console.log(`Populated contact section ${sectionId} with:`, contact);
            });
        }

        if (record.documentApprovals && Array.isArray(record.documentApprovals)) {
            console.log('Adding', record.documentApprovals.length, 'document approval sections');
            record.documentApprovals.forEach((approval: any, index: number) => {
                const sectionId = index === 0 ? 'document-approvals' : `document-approvals-${index + 1}`;
                this.addSection(FormSectionType.DOCUMENT_APPROVALS);
                this.updateSectionData(sectionId, {
                    id: approval.id,
                    signerName: approval.signerName || '',
                    signedBy: approval.signedBy || '',
                    signingReason: approval.signingReason || '',
                    signingTime: approval.signingTime ? new Date(approval.signingTime) : null,
                    signatureHash: approval.signatureHash || '',
                });
                console.log(`Populated document approval section ${sectionId} with:`, approval);
            });
        }

        if (record.processConfigs) {
            const configs = record.processConfigs;

            if (configs.recall) {
                console.log('Adding recall process section');
                this.addSection(FormSectionType.RECALL_PROCESS);
                this.updateSectionData('recall-process', {
                    id: configs.recall.id, // Include ID for existing configs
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
                });
            }

            if (configs.disposition) {
                console.log('Adding disposition process section');
                this.addSection(FormSectionType.DISPOSITION_PROCESS);
                this.updateSectionData('disposition-process', {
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
                });
            }

            if (configs.complaints) {
                console.log('Adding complaints process section');
                this.addSection(FormSectionType.COMPLAINTS_PROCESS);
                this.updateSectionData('complaints-process', {
                    complaintReceiptProcess: configs.complaints.complaintReceiptProcess || '',
                    investigationProcess: configs.complaints.investigationProcess || '',
                    reportingProcess: configs.complaints.reportingProcess || '',
                    correctionProcess: configs.complaints.correctionProcess || '',
                    notes: configs.complaints.notes || '',
                });
            }

            if (configs.pv) {
                console.log('Adding pv process section');
                this.addSection(FormSectionType.PV_PROCESS);
                this.updateSectionData('pv-process', {
                    adverseEventReporting: configs.pv.adverseEventReporting || '',
                    signalDetection: configs.pv.signalDetection || '',
                    riskAssessment: configs.pv.riskAssessment || '',
                    riskMinimization: configs.pv.riskMinimization || '',
                    notes: configs.pv.notes || '',
                });
            }

            if (configs.tempExcursion) {
                console.log('Adding temp excursion process section');
                this.addSection(FormSectionType.TEMP_EXCURSION_POST_RELEASE);
                this.updateSectionData('temp-excursion-post-release', {
                    monitoringProtocol: configs.tempExcursion.monitoringProtocol || '',
                    escalationProcess: configs.tempExcursion.escalationProcess || '',
                    investigationProcess: configs.tempExcursion.investigationProcess || '',
                    correctionProcess: configs.tempExcursion.correctionProcess || '',
                    notes: configs.tempExcursion.notes || '',
                });
            }

            if (configs.returns) {
                console.log('Adding returns process section');
                this.addSection(FormSectionType.RETURNS_PROCESS);
                this.updateSectionData('returns-process', {
                    returnCriteria: configs.returns.returnCriteria || '',
                    receiptProcess: configs.returns.receiptProcess || '',
                    evaluationProcess: configs.returns.evaluationProcess || '',
                    dispositionProcess: configs.returns.dispositionProcess || '',
                    notes: configs.returns.notes || '',
                });
            }

            if (configs.destruction) {
                console.log('Adding destruction process section');
                this.addSection(FormSectionType.DESTRUCTION_PROCESS);
                this.updateSectionData('destruction-process', {
                    destructionCriteria: configs.destruction.destructionCriteria || '',
                    destructionMethod: configs.destruction.destructionMethod || '',
                    witnessRequirements: configs.destruction.witnessRequirements || '',
                    documentationRequirements: configs.destruction.documentationRequirements || '',
                    notes: configs.destruction.notes || '',
                });
            }

            if (configs.hcLotRelease && Array.isArray(configs.hcLotRelease)) {
                console.log('Adding', configs.hcLotRelease.length, 'HC lot release sections');
                configs.hcLotRelease.forEach((config: any, index: number) => {
                    const sectionId = index === 0 ? 'hc-lot-release' : `hc-lot-release-${index + 1}`;
                    this.addSection(FormSectionType.HC_LOT_RELEASE);
                    this.updateSectionData(sectionId, {
                        productName: config.productName || '',
                        testingProtocol: config.testingProtocol || '',
                        releaseProtocol: config.releaseProtocol || '',
                        hcSubmissionProtocol: config.hcSubmissionProtocol || '',
                        notes: config.notes || '',
                    });
                });
            }

            if (configs.medicalDevice) {
                console.log('Adding medical device release section');
                this.addSection(FormSectionType.MEDICAL_DEVICE_RELEASE);
                this.updateSectionData('medical-device-release', {
                    deviceClassification: configs.medicalDevice.deviceClassification || '',
                    releaseProtocol: configs.medicalDevice.releaseProtocol || '',
                    testingRequirements: configs.medicalDevice.testingRequirements || '',
                    documentationRequirements: configs.medicalDevice.documentationRequirements || '',
                    notes: configs.medicalDevice.notes || '',
                });
            }

            if (configs.mandatoryProblemReporting) {
                console.log('Adding mandatory problem reporting section');
                this.addSection(FormSectionType.MANDATORY_PROBLEM_REPORTING);
                this.updateSectionData('mandatory-problem-reporting', {
                    reportingCriteria: configs.mandatoryProblemReporting.reportingCriteria || '',
                    reportingTimeline: configs.mandatoryProblemReporting.reportingTimeline || '',
                    reportingProcess: configs.mandatoryProblemReporting.reportingProcess || '',
                    followUpProcess: configs.mandatoryProblemReporting.followUpProcess || '',
                    notes: configs.mandatoryProblemReporting.notes || '',
                });
            }

            if (configs.shipping && Array.isArray(configs.shipping)) {
                console.log('Adding', configs.shipping.length, 'shipping process sections');
                configs.shipping.forEach((config: any, index: number) => {
                    const sectionId = index === 0 ? 'shipping-process' : `shipping-process-${index + 1}`;
                    this.addSection(FormSectionType.SHIPPING_PROCESS);
                    this.updateSectionData(sectionId, {
                        shippingProtocol: config.shippingProtocol || '',
                        packagingRequirements: config.packagingRequirements || '',
                        temperatureRequirements: config.temperatureRequirements || '',
                        documentationRequirements: config.documentationRequirements || '',
                        notes: config.notes || '',
                    });
                });
            }
        }

        console.log('FormManagerService.populateFromRecord completed');
    }

    getFormDataForApi(includeRelations: boolean = true): any {
        const formData = this.getFormData();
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
            sopTrainingDeliveryElectronically: basicInfo.sopTrainingDeliveryElectronically || false,
            sopTrainingDeliveryOnsite: basicInfo.sopTrainingDeliveryOnsite || false,
            sopTrainingArrangedBy: basicInfo.sopTrainingArrangedBy || null,
            generalOverview: this.extractSelectedItems(basicInfo, 'generalOverview_'),
            licensableActivities: this.extractSelectedItems(basicInfo, 'licensableActivity_'),
            productStorageConfigs: this.extractSelectedItems(basicInfo, 'productStorage_'),
        };

        if (includeRelations) {
            apiData.products = this.collectSectionData(formData, 'products');
            apiData.organizations = this.collectSectionData(formData, 'organizations');
            apiData.contacts = this.collectSectionData(formData, 'contacts');
        }

        return apiData;
    }

    private extractSelectedItems(data: any, prefix: string): string[] {
        if (!data) return [];

        return Object.keys(data)
            .filter((key) => key.startsWith(prefix) && data[key] === true)
            .map((key) => key.replace(prefix, ''));
    }

    private collectSectionData(formData: any, sectionPrefix: string): any[] {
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

    private initializeDefaultSections(): void {
        const defaultSections: FormSection[] = [
            {
                id: FormSectionType.BASIC_INFORMATION,
                title: 'Basic Information',
                description: 'Client details and general information',
                icon: 'business',
                order: 1,
                isRequired: true,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 1,
            },
        ];

        this.formSections$.next(defaultSections);
        this.setActiveSection(FormSectionType.BASIC_INFORMATION);
    }

    private updateSectionCompletion(sectionId: string, data: any): void {
        const currentSections = this.formSections$.value;
        const sectionIndex = currentSections.findIndex((s) => s.id === sectionId);

        if (sectionIndex >= 0) {
            const hasData = data && Object.keys(data).some((key) => data[key] !== null && data[key] !== '');
            currentSections[sectionIndex] = {
                ...currentSections[sectionIndex],
                hasData,
                isCompleted: hasData && this.validationState$.value.get(sectionId) === true,
            };

            this.formSections$.next([...currentSections]);
        }
    }

    private getAvailableSections(currentSections: FormSection[]): FormSection[] {
        const allSections = this.getAllSectionConfigurations();

        return allSections
            .map((section) => {
                const existingSections = currentSections.filter((current) => current.id.startsWith(section.id));
                const sectionCount = existingSections.length;
                const hasData = existingSections.some((s) => s.hasData);
                const isCompleted = existingSections.every((s) => s.isCompleted) && existingSections.length > 0;

                return {
                    ...section,
                    count: sectionCount,
                    hasData: hasData,
                    isCompleted: isCompleted,
                };
            })
            .filter((section) => section.id !== FormSectionType.BASIC_INFORMATION);
    }

    private getSectionConfiguration(sectionType: FormSectionType): FormSection {
        const configurations = this.getAllSectionConfigurations();
        return configurations.find((config) => config.id === sectionType) || configurations[0];
    }

    private getAllSectionConfigurations(): FormSection[] {
        return [
            {
                id: FormSectionType.BASIC_INFORMATION,
                title: 'Basic Information',
                description: 'Client details and general information',
                icon: 'business',
                order: 1,
                isRequired: true,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.PRODUCTS,
                title: 'Product',
                description: 'Pharmaceutical products managed',
                icon: 'inventory_2',
                order: 2,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.ORGANIZATIONS,
                title: 'Organization',
                description: 'Related organizations and partners',
                icon: 'domain',
                order: 3,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.CONTACTS,
                title: 'Contact',
                description: 'Key personnel and contact information',
                icon: 'contacts',
                order: 4,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.WAREHOUSE_DETAILS,
                title: 'Warehouse Details',
                description: 'Storage and warehouse configurations',
                icon: 'warehouse',
                order: 5,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.DISPOSITION_PROCESS,
                title: 'Disposition Process',
                description: 'Product disposition and release processes',
                icon: 'assignment_turned_in',
                order: 6,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.HC_LOT_RELEASE,
                title: 'HC Lot Release',
                description: 'Health Canada lot release configurations',
                icon: 'verified',
                order: 7,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.COMPLAINTS_PROCESS,
                title: 'Complaints Process',
                description: 'Customer complaint handling procedures',
                icon: 'report_problem',
                order: 8,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.PV_PROCESS,
                title: 'Pharmacovigilance',
                description: 'Adverse event reporting and monitoring',
                icon: 'medical_services',
                order: 9,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.RECALL_PROCESS,
                title: 'Recall Process',
                description: 'Product recall procedures and contacts',
                icon: 'cancel',
                order: 10,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.RETURNS_PROCESS,
                title: 'Returns Process',
                description: 'Product return handling and policies',
                icon: 'assignment_return',
                order: 11,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.DESTRUCTION_PROCESS,
                title: 'Destruction Process',
                description: 'Product destruction procedures and approvals',
                icon: 'delete_forever',
                order: 12,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.MEDICAL_DEVICE_RELEASE,
                title: 'Medical Device Release',
                description: 'Medical device handling and release procedures',
                icon: 'medical_services',
                order: 13,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.MANDATORY_PROBLEM_REPORTING,
                title: 'Mandatory Problem Reporting',
                description: 'Medical device problem reporting procedures',
                icon: 'report_problem',
                order: 14,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.SHIPPING_PROCESS,
                title: 'Shipping Process',
                description: 'Shipping procedures and temperature control',
                icon: 'local_shipping',
                order: 15,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.TEMP_EXCURSION_POST_RELEASE,
                title: 'Temperature Excursion Post-Release',
                description: 'Temperature excursion handling after product release',
                icon: 'thermostat',
                order: 16,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.DOCUMENT_APPROVALS,
                title: 'Document Approval',
                description: 'Digital signatures and approval tracking',
                icon: 'verified_user',
                order: 17,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
        ];
    }

    setBaselineData(data: Map<string, any>): void {
        this.originalData.clear();
        this.changeTracker.clear();

        data.forEach((value, key) => {
            this.originalData.set(key, this.deepClone(value));
            this.changeTracker.set(key, false);
        });

        console.log('Baseline data set for change tracking:', this.originalData);
    }

    private trackSectionChange(sectionId: string, currentData: any): void {
        const originalData = this.originalData.get(sectionId);
        const hasChanged = !this.deepEqual(originalData, currentData);

        this.changeTracker.set(sectionId, hasChanged);

        if (hasChanged) {
            console.log(`Section ${sectionId} has changes:`, {
                original: originalData,
                current: currentData,
            });
        }
    }

    isSectionChanged(sectionId: string): boolean {
        return this.changeTracker.get(sectionId) || false;
    }

    getChangedSections(): string[] {
        const changedSections: string[] = [];
        this.changeTracker.forEach((hasChanged, sectionId) => {
            if (hasChanged) {
                changedSections.push(sectionId);
            }
        });
        return changedSections;
    }

    hasAnyChanges(): boolean {
        return Array.from(this.changeTracker.values()).some((changed) => changed);
    }

    private deepClone(obj: any): any {
        if (obj === null || typeof obj !== 'object') return obj;
        if (obj instanceof Date) return new Date(obj.getTime());
        if (obj instanceof Array) return obj.map((item) => this.deepClone(item));
        if (typeof obj === 'object') {
            const cloned: any = {};
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    cloned[key] = this.deepClone(obj[key]);
                }
            }
            return cloned;
        }
        return obj;
    }

    private deepEqual(obj1: any, obj2: any): boolean {
        if (obj1 === obj2) return true;
        if (obj1 == null || obj2 == null) return obj1 === obj2;
        if (obj1 instanceof Date && obj2 instanceof Date) return obj1.getTime() === obj2.getTime();
        if (typeof obj1 !== typeof obj2) return false;
        if (typeof obj1 !== 'object') return obj1 === obj2;

        if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;

        if (Array.isArray(obj1)) {
            if (obj1.length !== obj2.length) return false;
            for (let i = 0; i < obj1.length; i++) {
                if (!this.deepEqual(obj1[i], obj2[i])) return false;
            }
            return true;
        }

        const keys1 = Object.keys(obj1);
        const keys2 = Object.keys(obj2);

        if (keys1.length !== keys2.length) return false;

        for (const key of keys1) {
            if (!keys2.includes(key)) return false;
            if (!this.deepEqual(obj1[key], obj2[key])) return false;
        }

        return true;
    }
}
