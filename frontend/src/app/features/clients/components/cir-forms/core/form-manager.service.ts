import { Injectable } from '@angular/core';
import { Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { FormSection, FormConfiguration, NavigationItem, FormSectionType } from './form-section.interface';
import { FormSectionConfigService } from './form-section-config.service';
import { FormDataService } from './form-data.service';
import { FormValidationService } from './form-validation.service';
import { FormNavigationService } from './form-navigation.service';
import { FormSectionManagerService } from './form-section-manager.service';
import { FormDataTransformService } from './form-data-transform.service';
import { FormChangeTrackingService } from './form-change-tracking.service';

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
    constructor(
        private configService: FormSectionConfigService,
        private dataService: FormDataService,
        private validationService: FormValidationService,
        private navigationService: FormNavigationService,
        private sectionManagerService: FormSectionManagerService,
        private transformService: FormDataTransformService,
        private changeTrackingService: FormChangeTrackingService,
    ) {}

    get sections$(): Observable<FormSection[]> {
        return this.sectionManagerService.sections$;
    }

    get navigationItems$(): Observable<NavigationItem[]> {
        return this.navigationService.createNavigationItems$(
            this.sectionManagerService.sections$,
            this.validationService.validationState,
        );
    }

    get formConfiguration$(): Observable<FormConfiguration> {
        return combineLatest([this.sections$, this.navigationItems$]).pipe(
            map(([sections, navigationItems]) => ({
                sections,
                allowedSections: this.sectionManagerService.getAvailableSections(),
                navigationItems,
            })),
        );
    }

    get activeSection$(): Observable<string> {
        return this.navigationService.activeSection;
    }

    get isFormValid$(): Observable<boolean> {
        return this.validationService.isFormValid$(this.sectionManagerService.sections$);
    }

    get formData$(): Observable<Map<string, any>> {
        return this.dataService.formData$;
    }

    getCurrentConfiguration(): FormConfiguration {
        const sections = this.sectionManagerService.getCurrentSections();
        const validationState = this.validationService.getValidationMap();
        const activeSection = this.navigationService.getActiveSection();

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
            allowedSections: this.sectionManagerService.getAvailableSections(),
            navigationItems,
        };
    }

    setActiveSection(sectionId: string): void {
        this.navigationService.setActiveSection(sectionId);
    }

    getActiveSection(): string {
        return this.navigationService.getActiveSection();
    }

    getCurrentSections(): FormSection[] {
        return this.sectionManagerService.getCurrentSections();
    }

    addSection(sectionType: FormSectionType): void {
        this.sectionManagerService.addSection(sectionType);

        // After adding, set the new section as active
        const sections = this.sectionManagerService.getCurrentSections();
        const newSection = sections.find((s) => s.id.startsWith(sectionType));
        if (newSection) {
            this.navigationService.setActiveSection(newSection.id);
        }
    }

    hasDataInSection(sectionType: FormSectionType): boolean {
        return this.dataService.hasDataInSection(sectionType);
    }

    getSectionCount(sectionType: FormSectionType): number {
        return this.sectionManagerService.getSectionCount(sectionType);
    }

    removeSection(sectionId: string): void {
        const sectionData = this.dataService.getSectionData(sectionId);
        console.log(`FormManagerService.removeSection(${sectionId}) - section data:`, sectionData);

        if (sectionData?.id) {
            this.changeTrackingService.trackSectionRemoval(sectionId, sectionData);
        }

        this.sectionManagerService.removeSection(sectionId);
        this.dataService.removeSectionData(sectionId);
        this.validationService.removeSectionValidation(sectionId);
    }

    updateSectionData(sectionId: string, data: any): void {
        this.dataService.updateSectionData(sectionId, data);

        // Update section completion status
        const isValid = this.validationService.getSectionValidation(sectionId);
        this.sectionManagerService.updateSectionCompletion(sectionId, data, isValid);

        // Track changes
        this.changeTrackingService.trackSectionChange(sectionId, data);
    }

    updateSectionValidation(sectionId: string, isValid: boolean): void {
        this.validationService.updateSectionValidation(sectionId, isValid);

        // Update section completion status
        const data = this.dataService.getSectionData(sectionId);
        this.sectionManagerService.updateSectionCompletion(sectionId, data, isValid);
    }

    getFormData(): any {
        return this.dataService.getFormData();
    }

    getSectionData(sectionId: string): any {
        return this.dataService.getSectionData(sectionId);
    }

    isFormValid(): boolean {
        const sections = this.sectionManagerService.getCurrentSections();
        return this.validationService.isFormValid(sections);
    }

    resetForm(): void {
        this.dataService.resetForm();
        this.validationService.resetValidation();
        this.sectionManagerService.resetSections();
        this.changeTrackingService.resetChangeTracking();
        this.navigationService.setActiveSection(FormSectionType.BASIC_INFORMATION);
    }

    populateFromRecord(record: any): void {
        if (!record) return;

        // Use transform service to convert record to form data
        const populatedData = this.transformService.populateFormDataFromRecord(record);

        // Group sections by type to determine how many of each type we need
        const sectionsByType = new Map<FormSectionType, string[]>();

        Object.keys(populatedData).forEach((sectionId) => {
            if (sectionId.startsWith('organizations')) {
                const existing = sectionsByType.get(FormSectionType.ORGANIZATIONS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.ORGANIZATIONS, existing);
            } else if (sectionId.startsWith('products')) {
                const existing = sectionsByType.get(FormSectionType.PRODUCTS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.PRODUCTS, existing);
            } else if (sectionId.startsWith('contacts')) {
                const existing = sectionsByType.get(FormSectionType.CONTACTS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.CONTACTS, existing);
            } else if (sectionId.startsWith('document-approvals')) {
                const existing = sectionsByType.get(FormSectionType.DOCUMENT_APPROVALS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.DOCUMENT_APPROVALS, existing);
            } else if (sectionId.startsWith('hc-lot-release')) {
                const existing = sectionsByType.get(FormSectionType.HC_LOT_RELEASE) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.HC_LOT_RELEASE, existing);
            } else if (sectionId.startsWith('shipping-process')) {
                const existing = sectionsByType.get(FormSectionType.SHIPPING_PROCESS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.SHIPPING_PROCESS, existing);
            } else if (sectionId.startsWith('warehouse-details')) {
                const existing = sectionsByType.get(FormSectionType.WAREHOUSE_DETAILS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.WAREHOUSE_DETAILS, existing);
            } else if (sectionId === 'recall-process') {
                sectionsByType.set(FormSectionType.RECALL_PROCESS, [sectionId]);
            } else if (sectionId.startsWith('disposition-process')) {
                const existing = sectionsByType.get(FormSectionType.DISPOSITION_PROCESS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.DISPOSITION_PROCESS, existing);
            } else if (sectionId === 'complaints-process') {
                sectionsByType.set(FormSectionType.COMPLAINTS_PROCESS, [sectionId]);
            } else if (sectionId === 'pv-process') {
                sectionsByType.set(FormSectionType.PV_PROCESS, [sectionId]);
            } else if (sectionId === 'temp-excursion-post-release') {
                sectionsByType.set(FormSectionType.TEMP_EXCURSION_POST_RELEASE, [sectionId]);
            } else if (sectionId === 'returns-process') {
                sectionsByType.set(FormSectionType.RETURNS_PROCESS, [sectionId]);
            }
        });

        // Add required sections for each type
        sectionsByType.forEach((sectionIds, sectionType) => {
            const currentCount = this.sectionManagerService.getSectionCount(sectionType);
            const requiredCount = sectionIds.length;

            // Add sections until we have enough
            for (let i = currentCount; i < requiredCount; i++) {
                this.addSection(sectionType);
            }
        });

        // Now populate data for all sections
        Object.keys(populatedData).forEach((sectionId) => {
            const data = populatedData[sectionId];
            this.updateSectionData(sectionId, data);
        });

        console.log('FormManagerService.populateFromRecord completed using transform service');
    }

    getFormDataForApi(includeRelations: boolean = true): any {
        const formData = this.dataService.getFormData();
        return this.transformService.getFormDataForApi(formData, includeRelations);
    }

    // Change tracking methods
    setBaselineData(data: Map<string, any>): void {
        this.changeTrackingService.setBaselineData(data);
    }

    isSectionChanged(sectionId: string): boolean {
        return this.changeTrackingService.isSectionChanged(sectionId);
    }

    getChangedSections(): string[] {
        return this.changeTrackingService.getChangedSections();
    }

    getRemovedSections(): Map<string, any> {
        return this.changeTrackingService.getRemovedSections();
    }

    hasAnyChanges(): boolean {
        return this.changeTrackingService.hasAnyChanges();
    }

    resetChangeTracking(): void {
        this.changeTrackingService.resetChangeTracking();
    }
}
