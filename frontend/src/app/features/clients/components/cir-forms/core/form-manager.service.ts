import { Injectable, inject, signal } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { FormSection, FormConfiguration, NavigationItem, FormSectionType, FormValidationDetails } from './form-section.interface';
import { FormSectionConfigService } from './form-section-config.service';
import { FormDataService } from './form-data.service';
import { FormValidationService } from './form-validation.service';
import { FormNavigationService } from './form-navigation.service';
import { FormSectionManagerService } from './form-section-manager.service';
import { FormDataTransformService } from './form-data-transform.service';
import { FormChangeTrackingService } from './form-change-tracking.service';

@Injectable({
    providedIn: 'root',
})
export class FormManagerService {
    private hasChangesSignal = signal<boolean>(false);
    private isPopulating = false;

    constructor(
        private configService: FormSectionConfigService,
        private dataService: FormDataService,
        private validationService: FormValidationService,
        private navigationService: FormNavigationService,
        private sectionManagerService: FormSectionManagerService,
        private transformService: FormDataTransformService,
        private changeTrackingService: FormChangeTrackingService,
    ) { }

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

    get hasChanges(): boolean {
        return this.hasChangesSignal();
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
        const sections = this.sectionManagerService.getCurrentSections();
        const newSection = sections.find((s) => s.id.startsWith(sectionType));
        if (newSection) {
            this.navigationService.setActiveSection(newSection.id);
        }
    }

    removeSection(sectionId: string): void {
        const sectionData = this.dataService.getSectionData(sectionId);

        if (sectionData?.id) {
            this.changeTrackingService.trackSectionRemoval(sectionId, sectionData);
        }

        this.sectionManagerService.removeSection(sectionId);
        this.dataService.removeSectionData(sectionId);
        this.validationService.removeSectionValidation(sectionId);
    }

    updateSectionData(sectionId: string, data: any): void {
        this.dataService.updateSectionData(sectionId, data);
        const isValid = this.validationService.getSectionValidation(sectionId);
        this.sectionManagerService.updateSectionCompletion(sectionId, data, isValid);
        this.changeTrackingService.trackSectionChange(sectionId, data);

        // Update hasChanges signal only if not populating
        if (!this.isPopulating) {
            this.hasChangesSignal.set(this.changeTrackingService.hasAnyChanges());
        }
    }

    updateSectionValidation(sectionId: string, isValid: boolean): void {
        this.validationService.updateSectionValidation(sectionId, isValid);
        const data = this.dataService.getSectionData(sectionId);
        this.sectionManagerService.updateSectionCompletion(sectionId, data, isValid);
    }

    updateSectionValidationDetails(sectionId: string, details: FormValidationDetails): void {
        this.validationService.updateSectionValidationDetails(sectionId, details);
        const data = this.dataService.getSectionData(sectionId);
        this.sectionManagerService.updateSectionCompletion(sectionId, data, details.isValid);
    }

    getFormData(): any {
        return this.dataService.getFormData();
    }

    getSectionData(sectionId: string): any {
        return this.dataService.getSectionData(sectionId);
    }

    resetForm(): void {
        this.dataService.resetForm();
        this.validationService.resetValidation();
        this.sectionManagerService.resetSections();
        this.changeTrackingService.resetChangeTracking();
        this.navigationService.setActiveSection(FormSectionType.BASIC_INFORMATION);

        // Reset hasChanges signal
        this.hasChangesSignal.set(false);
    }

    populateFromRecord(record: any): void {
        if (!record) return;

        this.isPopulating = true;

        const populatedData = this.transformService.populateFormDataFromRecord(record);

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
            } else if (sectionId === 'regulatory-details') {
                sectionsByType.set(FormSectionType.REGULATORY_DETAILS, [sectionId]);
            } else if (sectionId.startsWith('shipping-process')) {
                const existing = sectionsByType.get(FormSectionType.SHIPPING_PROCESS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.SHIPPING_PROCESS, existing);
            } else if (sectionId.startsWith('medical-device-release')) {
                const existing = sectionsByType.get(FormSectionType.MEDICAL_DEVICE_RELEASE) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.MEDICAL_DEVICE_RELEASE, existing);
            } else if (sectionId.startsWith('warehouse-details')) {
                const existing = sectionsByType.get(FormSectionType.WAREHOUSE_DETAILS) || [];
                existing.push(sectionId);
                sectionsByType.set(FormSectionType.WAREHOUSE_DETAILS, existing);
            } else if (sectionId === 'recall-process') {
                sectionsByType.set(FormSectionType.RECALL_PROCESS, [sectionId]);
            } else if (sectionId === 'complaints-process') {
                sectionsByType.set(FormSectionType.COMPLAINTS_PROCESS, [sectionId]);
            } else if (sectionId.startsWith('disposition-process')) {
                sectionsByType.set(FormSectionType.DISPOSITION_PROCESS, [sectionId]);
            } else if (sectionId === 'pv-process') {
                sectionsByType.set(FormSectionType.PV_PROCESS, [sectionId]);
            } else if (sectionId === 'temp-excursion-post-release') {
                sectionsByType.set(FormSectionType.TEMP_EXCURSION_POST_RELEASE, [sectionId]);
            } else if (sectionId === 'returns-process') {
                sectionsByType.set(FormSectionType.RETURNS_PROCESS, [sectionId]);
            }
        });

        sectionsByType.forEach((sectionIds, sectionType) => {
            const currentCount = this.sectionManagerService.getSectionCount(sectionType);
            const requiredCount = sectionIds.length;
            for (let i = currentCount; i < requiredCount; i++) {
                this.addSection(sectionType);
            }
        });

        Object.keys(populatedData).forEach((sectionId) => {
            const data = populatedData[sectionId];
            this.updateSectionData(sectionId, data);
        });

        this.isPopulating = false;
    }

    getFormDataForApi(includeRelations: boolean = true): any {
        const formData = this.dataService.getFormData();
        return this.transformService.getFormDataForApi(formData, includeRelations);
    }

    setBaselineData(data: Map<string, any>): void {
        this.changeTrackingService.setBaselineData(data);

        // Reset hasChanges signal after setting baseline
        this.hasChangesSignal.set(false);
    }

    isSectionChanged(sectionId: string): boolean {
        return this.changeTrackingService.isSectionChanged(sectionId);
    }

    getChangedSections(): string[] {
        return this.changeTrackingService.getChangedSections();
    }

    hasAnyChanges(): boolean {
        return this.changeTrackingService.hasAnyChanges();
    }

    getRemovedSections(): Map<string, any> {
        return this.changeTrackingService.getRemovedSections();
    }
}
