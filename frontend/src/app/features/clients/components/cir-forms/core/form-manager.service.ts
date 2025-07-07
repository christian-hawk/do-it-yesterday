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
        private changeTrackingService: FormChangeTrackingService
    ) {}

    get sections$(): Observable<FormSection[]> {
        return this.sectionManagerService.sections$;
    }

    get navigationItems$(): Observable<NavigationItem[]> {
        return this.navigationService.createNavigationItems$(
            this.sectionManagerService.sections$,
            this.validationService.validationState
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
        const newSection = sections.find(s => s.id.startsWith(sectionType));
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

        // Add sections and populate data
        Object.keys(populatedData).forEach(sectionId => {
            const data = populatedData[sectionId];
            
            // Determine section type and add if needed
            if (sectionId.startsWith('organizations')) {
                if (!this.sectionManagerService.hasSection(FormSectionType.ORGANIZATIONS)) {
                    this.addSection(FormSectionType.ORGANIZATIONS);
                }
            } else if (sectionId.startsWith('products')) {
                if (!this.sectionManagerService.hasSection(FormSectionType.PRODUCTS)) {
                    this.addSection(FormSectionType.PRODUCTS);
                }
            } else if (sectionId.startsWith('contacts')) {
                if (!this.sectionManagerService.hasSection(FormSectionType.CONTACTS)) {
                    this.addSection(FormSectionType.CONTACTS);
                }
            } else if (sectionId.startsWith('document-approvals')) {
                if (!this.sectionManagerService.hasSection(FormSectionType.DOCUMENT_APPROVALS)) {
                    this.addSection(FormSectionType.DOCUMENT_APPROVALS);
                }
            } else if (sectionId === 'recall-process') {
                this.addSection(FormSectionType.RECALL_PROCESS);
            } else if (sectionId === 'disposition-process') {
                this.addSection(FormSectionType.DISPOSITION_PROCESS);
            } else if (sectionId === 'complaints-process') {
                this.addSection(FormSectionType.COMPLAINTS_PROCESS);
            } else if (sectionId === 'temp-excursion-post-release') {
                this.addSection(FormSectionType.TEMP_EXCURSION_POST_RELEASE);
            } else if (sectionId.startsWith('hc-lot-release')) {
                if (!this.sectionManagerService.hasSection(FormSectionType.HC_LOT_RELEASE)) {
                    this.addSection(FormSectionType.HC_LOT_RELEASE);
                }
            } else if (sectionId.startsWith('shipping-process')) {
                if (!this.sectionManagerService.hasSection(FormSectionType.SHIPPING_PROCESS)) {
                    this.addSection(FormSectionType.SHIPPING_PROCESS);
                }
            }

            // Update section data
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

    hasAnyChanges(): boolean {
        return this.changeTrackingService.hasAnyChanges();
    }
}
