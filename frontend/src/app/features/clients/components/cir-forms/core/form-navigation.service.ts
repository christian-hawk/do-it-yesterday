import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest, fromEvent, Subject } from 'rxjs';
import { map, takeUntil, debounceTime } from 'rxjs/operators';
import { FormSection, NavigationItem } from './form-section.interface';

export interface DynamicFormSection {
    id: string;
    type: string;
    title: string;
    isExpanded: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class FormNavigationService {
    private activeSection$ = new BehaviorSubject<string>('');
    private destroy$ = new Subject<void>();
    private scrollSpyEnabled = false;
    private isScrollingProgrammatically = false;

    get activeSection(): Observable<string> {
        return this.activeSection$.asObservable();
    }

    setActiveSection(sectionId: string): void {
        this.activeSection$.next(sectionId);
    }

    getActiveSection(): string {
        return this.activeSection$.value;
    }

    createNavigationItems$(
        sections$: Observable<FormSection[]>,
        validationState$: Observable<Map<string, boolean>>,
    ): Observable<NavigationItem[]> {
        return combineLatest([sections$, validationState$, this.activeSection$]).pipe(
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

    setupScrollSpy(getDynamicSections: () => DynamicFormSection[]): void {
        if (this.scrollSpyEnabled) {
            return;
        }

        setTimeout(() => {
            fromEvent(window, 'scroll')
                .pipe(
                    debounceTime(50),
                    takeUntil(this.destroy$)
                )
                .subscribe(() => {
                    if (!this.isScrollingProgrammatically) {
                        this.updateActiveSection(getDynamicSections());
                    }
                });

            this.updateActiveSection(getDynamicSections());
            this.scrollSpyEnabled = true;
        }, 500);
    }

    private updateActiveSection(dynamicSections: DynamicFormSection[]): void {
        const sections = [
            { id: 'basic-information', element: document.getElementById('section-basic-information') },
            ...dynamicSections.map((section) => ({
                id: section.id,
                element: document.getElementById(`section-${section.id}`),
            })),
        ].filter((section) => section.element);

        if (sections.length === 0) return;

        let activeSection = sections[0];
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const windowHeight = window.innerHeight;
        const threshold = windowHeight * 0.3;

        for (const section of sections) {
            if (section.element) {
                const rect = section.element.getBoundingClientRect();
                const elementTop = rect.top + scrollTop;

                if (scrollTop + threshold >= elementTop) {
                    activeSection = section;
                }
            }
        }

        if (activeSection && this.getActiveSection() !== activeSection.id) {
            this.setActiveSection(activeSection.id);
        }
    }

    scrollToSection(sectionId: string): void {
        this.isScrollingProgrammatically = true;
        this.setActiveSection(sectionId);

        setTimeout(() => {
            const element = document.getElementById(`section-${sectionId}`);
            if (element) {
                const offsetTop = element.offsetTop - 130; // 130px offset od góry
                window.scrollTo({
                    top: offsetTop,
                    behavior: 'smooth'
                });
                
                setTimeout(() => {
                    this.isScrollingProgrammatically = false;
                }, 800);
            } else {
                console.warn(`Element with ID 'section-${sectionId}' not found`);
                this.isScrollingProgrammatically = false;
            }
        }, 100);
    }

    scrollToNewSection(sectionId: string): void {
        setTimeout(() => {
            const newSectionElement = document.getElementById(`section-${sectionId}`);
            if (newSectionElement) {
                const offsetTop = newSectionElement.offsetTop - 130; // 130px offset od góry
                window.scrollTo({
                    top: offsetTop,
                    behavior: 'smooth'
                });
                newSectionElement.classList.add('highlight-section');
                setTimeout(() => {
                    newSectionElement.classList.remove('highlight-section');
                }, 2000);
            }
        }, 100);
    }

    destroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.scrollSpyEnabled = false;
        this.isScrollingProgrammatically = false;
    }
}
