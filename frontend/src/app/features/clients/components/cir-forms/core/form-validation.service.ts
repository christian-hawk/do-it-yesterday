import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { FormSection } from './form-section.interface';

@Injectable({
    providedIn: 'root',
})
export class FormValidationService {
    private validationState$ = new BehaviorSubject<Map<string, boolean>>(new Map());

    get validationState(): Observable<Map<string, boolean>> {
        return this.validationState$.asObservable();
    }

    updateSectionValidation(sectionId: string, isValid: boolean): void {
        const currentValidation = this.validationState$.value;
        currentValidation.set(sectionId, isValid);
        this.validationState$.next(new Map(currentValidation));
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
    }

    removeSectionValidation(sectionId: string): void {
        const currentValidation = this.validationState$.value;
        currentValidation.delete(sectionId);
        this.validationState$.next(new Map(currentValidation));
    }

    getValidationMap(): Map<string, boolean> {
        return new Map(this.validationState$.value);
    }
}
