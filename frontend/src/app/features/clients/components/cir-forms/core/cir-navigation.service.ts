import { Injectable, signal } from '@angular/core';
import { fromEvent, Subject } from 'rxjs';
import { takeUntil, throttleTime } from 'rxjs/operators';
import { FormManagerService } from './form-manager.service';

export interface DynamicFormSection {
    id: string;
    type: string;
    title: string;
    isExpanded: boolean;
}

@Injectable({
    providedIn: 'root',
})
export class CirNavigationService {
    private destroy$ = new Subject<void>();
    private activeSection = signal<string>('');
    private scrollSpyEnabled = false;

    constructor(private formManagerService: FormManagerService) {}

    getActiveSection() {
        return this.activeSection.asReadonly();
    }

    setupScrollSpy(): void {
        if (this.scrollSpyEnabled) {
            return;
        }

        setTimeout(() => {
            fromEvent(window, 'scroll')
                .pipe(throttleTime(100), takeUntil(this.destroy$))
                .subscribe(() => {
                    this.updateActiveSection();
                });

            this.updateActiveSection();
            this.scrollSpyEnabled = true;
        }, 500);
    }

    updateActiveSection(dynamicSections: DynamicFormSection[] = []): void {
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

        if (activeSection && this.formManagerService.getActiveSection() !== activeSection.id) {
            this.formManagerService.setActiveSection(activeSection.id);
            this.activeSection.set(activeSection.id);
        }
    }

    scrollToSection(sectionId: string): void {
        this.formManagerService.setActiveSection(sectionId);

        setTimeout(() => {
            const element = document.getElementById(`section-${sectionId}`);
            if (element) {
                element.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                });
            } else {
                console.warn(`Element with ID 'section-${sectionId}' not found`);
            }
        }, 100);
    }

    scrollToNewSection(sectionId: string): void {
        setTimeout(() => {
            const newSectionElement = document.getElementById(`section-${sectionId}`);
            if (newSectionElement) {
                newSectionElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                newSectionElement.classList.add('section-highlight');
                setTimeout(() => {
                    newSectionElement.classList.remove('section-highlight');
                }, 2000);
            }
        }, 100);
    }

    destroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.scrollSpyEnabled = false;
    }
}
