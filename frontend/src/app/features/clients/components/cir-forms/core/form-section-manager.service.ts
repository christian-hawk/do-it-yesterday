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
        const currentSections = this.formSections$.value;
        const sectionConfig = this.configService.getSectionConfiguration(sectionType);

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
    }

    updateSectionCompletion(sectionId: string, data: any, isValid: boolean): void {
        const currentSections = this.formSections$.value;
        const sectionIndex = currentSections.findIndex((s) => s.id === sectionId);

        if (sectionIndex >= 0) {
            const hasData = data && Object.keys(data).some((key) => data[key] !== null && data[key] !== '');
            const isCompleted = hasData && isValid;

            const currentSection = currentSections[sectionIndex];
            if (currentSection.hasData !== hasData || currentSection.isCompleted !== isCompleted) {
                currentSections[sectionIndex] = {
                    ...currentSections[sectionIndex],
                    hasData,
                    isCompleted,
                };

                this.formSections$.next([...currentSections]);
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
        this.initializeDefaultSections();
    }

    private initializeDefaultSections(): void {
        const defaultSections = this.configService.getDefaultSections();
        this.formSections$.next(defaultSections);
    }
}
