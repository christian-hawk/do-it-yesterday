import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { FormSection, FormSectionType } from './form-section.interface';
import { FormSectionConfigService } from './form-section-config.service';

@Injectable({
    providedIn: 'root',
})
export class FormSectionManagerService {
    private formSections$ = new BehaviorSubject<FormSection[]>([]);

    constructor(private configService: FormSectionConfigService) {
        this.initializeDefaultSections();
    }

    get sections$(): Observable<FormSection[]> {
        return this.formSections$.asObservable();
    }

    getCurrentSections(): FormSection[] {
        return this.formSections$.value;
    }

    addSection(sectionType: FormSectionType): void {
        console.log(`FormSectionManagerService.addSection(${sectionType})`);
        const currentSections = this.formSections$.value;
        const sectionConfig = this.configService.getSectionConfiguration(sectionType);

        if (!sectionConfig.allowMultiple && currentSections.some((s) => s.id.startsWith(sectionConfig.id))) {
            console.log(`Section ${sectionType} already exists and multiple not allowed`);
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
            // Update first section to show numbering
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

        console.log(`Added section: ${sectionInstanceId}`, newSection);
    }

    removeSection(sectionId: string): void {
        console.log(`FormSectionManagerService.removeSection(${sectionId})`);
        const currentSections = this.formSections$.value;
        const sectionToRemove = currentSections.find((s) => s.id === sectionId);

        if (!sectionToRemove || sectionToRemove.isRequired) {
            console.log(`Cannot remove section ${sectionId} - not found or required`);
            return;
        }

        const sectionsAfterRemoval = currentSections.filter((s) => s.id !== sectionId);

        if (sectionToRemove.allowMultiple) {
            const baseType = sectionToRemove.id.split('-')[0];
            const sectionConfig = this.configService.getSectionConfiguration(baseType as FormSectionType);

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

        console.log(`Removed section: ${sectionId}`);
    }

    updateSectionCompletion(sectionId: string, data: any, isValid: boolean): void {
        const currentSections = this.formSections$.value;
        const sectionIndex = currentSections.findIndex((s) => s.id === sectionId);

        if (sectionIndex >= 0) {
            const hasData = data && Object.keys(data).some((key) => data[key] !== null && data[key] !== '');
            const isCompleted = hasData && isValid;

            // Only emit if the completion status actually changed
            const currentSection = currentSections[sectionIndex];
            if (currentSection.hasData !== hasData || currentSection.isCompleted !== isCompleted) {
                currentSections[sectionIndex] = {
                    ...currentSections[sectionIndex],
                    hasData,
                    isCompleted,
                };

                this.formSections$.next([...currentSections]);
                console.log(`Updated section completion for ${sectionId}:`, {
                    hasData,
                    isCompleted: hasData && isValid,
                });
            }
        }
    }

    getSectionCount(sectionType: FormSectionType): number {
        const sections = this.formSections$.value.filter((s) => s.id.startsWith(sectionType));
        return sections.length;
    }

    getAvailableSections(): FormSection[] {
        const currentSections = this.formSections$.value;
        return this.configService.getAvailableSections(currentSections);
    }

    resetSections(): void {
        console.log('FormSectionManagerService.resetSections() - resetting to default sections');
        this.initializeDefaultSections();
    }

    findSection(sectionId: string): FormSection | undefined {
        return this.formSections$.value.find((s) => s.id === sectionId);
    }

    updateSection(sectionId: string, updates: Partial<FormSection>): void {
        const currentSections = this.formSections$.value;
        const sectionIndex = currentSections.findIndex((s) => s.id === sectionId);

        if (sectionIndex >= 0) {
            currentSections[sectionIndex] = {
                ...currentSections[sectionIndex],
                ...updates,
            };
            this.formSections$.next([...currentSections]);
            console.log(`Updated section ${sectionId}:`, updates);
        }
    }

    hasSection(sectionType: FormSectionType): boolean {
        return this.formSections$.value.some((s) => s.id.startsWith(sectionType));
    }

    getSectionsOfType(sectionType: FormSectionType): FormSection[] {
        return this.formSections$.value.filter((s) => s.id.startsWith(sectionType));
    }

    private initializeDefaultSections(): void {
        console.log('FormSectionManagerService.initializeDefaultSections()');
        const defaultSections = this.configService.getDefaultSections();
        this.formSections$.next(defaultSections);
    }
}
