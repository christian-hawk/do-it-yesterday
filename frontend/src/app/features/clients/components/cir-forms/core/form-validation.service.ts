import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { FormSection, FormValidationDetails } from './form-section.interface';

@Injectable({
    providedIn: 'root',
})
export class FormValidationService {
    private validationState$ = new BehaviorSubject<Map<string, boolean>>(new Map());
    private validationDetailsState$ = new BehaviorSubject<Map<string, FormValidationDetails>>(new Map());

    get validationState(): Observable<Map<string, boolean>> {
        return this.validationState$.asObservable();
    }

    updateSectionValidation(sectionId: string, isValid: boolean): void {
        const currentValidation = this.validationState$.value;
        currentValidation.set(sectionId, isValid);
        this.validationState$.next(new Map(currentValidation));
    }

    updateSectionValidationDetails(sectionId: string, details: FormValidationDetails): void {
        const currentDetails = this.validationDetailsState$.value;
        currentDetails.set(sectionId, details);
        this.validationDetailsState$.next(new Map(currentDetails));

        // Keep legacy boolean state in sync
        this.updateSectionValidation(sectionId, details.isValid);
    }

    getSectionValidation(sectionId: string): boolean {
        return this.validationState$.value.get(sectionId) || false;
    }

    isFormValid$(sections$: Observable<FormSection[]>): Observable<boolean> {
        return combineLatest([sections$, this.validationState$]).pipe(
            map(([sections, validationState]) => {
                const requiredSections = sections.filter((s) => s.isRequired);
                return requiredSections.every((section) => validationState.get(section.id) === true);
            }),
        );
    }

    resetValidation(): void {
        this.validationState$.next(new Map());
        this.validationDetailsState$.next(new Map());
    }

    removeSectionValidation(sectionId: string): void {
        const currentValidation = this.validationState$.value;
        currentValidation.delete(sectionId);
        this.validationState$.next(new Map(currentValidation));

        const currentDetails = this.validationDetailsState$.value;
        currentDetails.delete(sectionId);
        this.validationDetailsState$.next(new Map(currentDetails));
    }

    getValidationMap(): Map<string, boolean> {
        return new Map(this.validationState$.value);
    }

    getSectionValidationDetails(sectionId: string): FormValidationDetails | null {
        return this.validationDetailsState$.value.get(sectionId) || null;
    }

    getValidationDetailsMap(): Map<string, FormValidationDetails> {
        return new Map(this.validationDetailsState$.value);
    }
}
