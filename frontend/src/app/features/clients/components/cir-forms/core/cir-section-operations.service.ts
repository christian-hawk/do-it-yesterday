import { Injectable, signal } from '@angular/core';
import { FormSectionType } from './form-section.interface';
import { FormManagerService } from './form-manager.service';
import { DynamicFormSection } from './cir-navigation.service';

@Injectable({
    providedIn: 'root'
})
export class CirSectionOperationsService {
    private dynamicSections = signal<DynamicFormSection[]>([]);

    constructor(private formManagerService: FormManagerService) {}

    getDynamicSections() {
        return this.dynamicSections.asReadonly();
    }

    updateDynamicSections(sections: any[]): void {
        const nonBasicSections = sections.filter((s) => s.id !== FormSectionType.BASIC_INFORMATION);
        const current = this.dynamicSections();
        
        if (current.length !== nonBasicSections.length) {
            console.log('Updating dynamic sections - section count changed:', {
                before: current.length,
                after: nonBasicSections.length,
            });

            const newDynamicSections: DynamicFormSection[] = nonBasicSections.map((formSection) => ({
                id: formSection.id,
                type: this.getSectionTypeFromId(formSection.id),
                title: formSection.title,
                isExpanded: true,
            }));

            this.dynamicSections.set(newDynamicSections);
        }
    }

    getSectionTypeFromId(sectionId: string): string {
        if (sectionId.startsWith('organizations')) return 'organizations';
        if (sectionId.startsWith('products')) return 'products';
        if (sectionId.startsWith('contacts')) return 'contacts';
        if (sectionId.startsWith('recall-process')) return 'recall-process';
        if (sectionId.startsWith('disposition-process')) return 'disposition-process';
        if (sectionId.startsWith('complaints-process')) return 'complaints-process';
        if (sectionId.startsWith('pv-process')) return 'pv-process';
        if (sectionId.startsWith('temp-excursion-post-release')) return 'temp-excursion-post-release';
        if (sectionId.startsWith('returns-process')) return 'returns-process';
        if (sectionId.startsWith('destruction-process')) return 'destruction-process';
        if (sectionId.startsWith('hc-lot-release')) return 'hc-lot-release';
        if (sectionId.startsWith('medical-device-release')) return 'medical-device-release';
        if (sectionId.startsWith('mandatory-problem-reporting')) return 'mandatory-problem-reporting';
        if (sectionId.startsWith('shipping-process')) return 'shipping-process';
        if (sectionId.startsWith('document-approvals')) return 'document-approvals';
        if (sectionId.startsWith('warehouse-details')) return 'warehouse-details';
        return sectionId;
    }

    getSectionTitleForType(type: string): string {
        const titleMap: { [key: string]: string } = {
            organizations: 'Organization',
            products: 'Product',
            contacts: 'Contact',
            'recall-process': 'Recall Process',
            'pv-process': 'Pharmacovigilance',
            'disposition-process': 'Disposition Process',
            'hc-lot-release': 'Health Canada Lot Release',
            'temp-excursion-post-release': 'Temperature Excursion',
            'returns-process': 'Returns Process',
            'destruction-process': 'Destruction Process',
            'medical-device-release': 'Medical Device Release',
            'mandatory-problem-reporting': 'Mandatory Problem Reporting',
            'shipping-process': 'Shipping Process',
            'complaints-process': 'Complaints Process',
            'document-approvals': 'Document Approval',
            'warehouse-details': 'Warehouse Details',
        };
        return titleMap[type] || type;
    }

    getSectionTitle(section: DynamicFormSection): string {
        const baseType = this.getSectionTypeFromId(section.id);
        const sectionsOfSameType = this.dynamicSections().filter((s) => s.id.startsWith(baseType));

        if (sectionsOfSameType.length > 1) {
            const currentIndex = sectionsOfSameType.findIndex((s) => s.id === section.id);
            const instanceNumber = currentIndex + 1;
            return `${this.getSectionTitleForType(baseType)} #${instanceNumber}`;
        }

        return this.getSectionTitleForType(baseType);
    }

    toggleSection(index: number): void {
        this.dynamicSections.update((sections) => {
            const updated = [...sections];
            updated[index].isExpanded = !updated[index].isExpanded;
            return updated;
        });
    }

    removeSection(index: number): void {
        const sectionToRemove = this.dynamicSections()[index];
        this.formManagerService.removeSection(sectionToRemove.id);
        this.dynamicSections.update((sections) => sections.filter((_, i) => i !== index));
    }

    addSection(type: string): void {
        console.log('Adding section of type:', type);
        const sectionType = type as FormSectionType;
        this.formManagerService.addSection(sectionType);
    }

    isSupportedSection(type: string): boolean {
        const supportedTypes = [
            'basic-information',
            'organizations',
            'products',
            'contacts',
            'recall-process',
            'disposition-process',
            'complaints-process',
            'pv-process',
            'temp-excursion-post-release',
            'returns-process',
            'destruction-process',
            'hc-lot-release',
            'medical-device-release',
            'mandatory-problem-reporting',
            'shipping-process',
            'warehouse-details',
            'document-approvals',
        ];
        return supportedTypes.includes(type);
    }

    resetDynamicSections(): void {
        this.dynamicSections.set([]);
    }
} 