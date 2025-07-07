import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { FormSection, NavigationItem } from './form-section.interface';

@Injectable({
    providedIn: 'root'
})
export class FormNavigationService {
    private activeSection$ = new BehaviorSubject<string>('');

    get activeSection(): Observable<string> {
        return this.activeSection$.asObservable();
    }

    setActiveSection(sectionId: string): void {
        console.log(`FormNavigationService.setActiveSection(${sectionId})`);
        this.activeSection$.next(sectionId);
    }

    getActiveSection(): string {
        return this.activeSection$.value;
    }

    resetActiveSection(): void {
        console.log('FormNavigationService.resetActiveSection()');
        this.activeSection$.next('');
    }

    createNavigationItems$(
        sections$: Observable<FormSection[]>,
        validationState$: Observable<Map<string, boolean>>
    ): Observable<NavigationItem[]> {
        return combineLatest([sections$, validationState$, this.activeSection$]).pipe(
            map(([sections, validationState, activeSection]) =>
                sections.map(section => ({
                    id: section.id,
                    title: section.title,
                    isActive: section.id === activeSection,
                    isCompleted: section.isCompleted,
                    isRequired: section.isRequired,
                    hasErrors: !validationState.get(section.id),
                }))
            )
        );
    }

    findSectionIndex(sections: FormSection[], sectionId: string): number {
        return sections.findIndex(section => section.id === sectionId);
    }

    getNextSection(sections: FormSection[], currentSectionId: string): FormSection | null {
        const currentIndex = this.findSectionIndex(sections, currentSectionId);
        if (currentIndex < 0 || currentIndex >= sections.length - 1) {
            return null;
        }
        return sections[currentIndex + 1];
    }

    getPreviousSection(sections: FormSection[], currentSectionId: string): FormSection | null {
        const currentIndex = this.findSectionIndex(sections, currentSectionId);
        if (currentIndex <= 0) {
            return null;
        }
        return sections[currentIndex - 1];
    }

    navigateToNext(sections: FormSection[]): boolean {
        const nextSection = this.getNextSection(sections, this.getActiveSection());
        if (nextSection) {
            this.setActiveSection(nextSection.id);
            return true;
        }
        return false;
    }

    navigateToPrevious(sections: FormSection[]): boolean {
        const previousSection = this.getPreviousSection(sections, this.getActiveSection());
        if (previousSection) {
            this.setActiveSection(previousSection.id);
            return true;
        }
        return false;
    }

    navigateToFirstIncompleteSection(sections: FormSection[]): boolean {
        const incompleteSection = sections.find(section => 
            section.isRequired && !section.isCompleted
        );
        
        if (incompleteSection) {
            this.setActiveSection(incompleteSection.id);
            return true;
        }
        return false;
    }

    navigateToFirstErrorSection(
        sections: FormSection[], 
        validationState: Map<string, boolean>
    ): boolean {
        const errorSection = sections.find(section => 
            validationState.get(section.id) === false
        );
        
        if (errorSection) {
            this.setActiveSection(errorSection.id);
            return true;
        }
        return false;
    }
} 