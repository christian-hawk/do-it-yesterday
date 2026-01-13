import { Injectable } from '@angular/core';
import { FormSection, FormSectionType } from './form-section.interface';

@Injectable({
    providedIn: 'root',
})
export class FormSectionConfigService {
    getSectionConfiguration(sectionType: FormSectionType): FormSection {
        const configurations = this.getAllSectionConfigurations();
        return configurations.find((config) => config.id === sectionType) || configurations[0];
    }

    getAllSectionConfigurations(): FormSection[] {
        return [
            {
                id: FormSectionType.BASIC_INFORMATION,
                title: 'Basic Information',
                description: 'Client details and general information',
                icon: 'business',
                order: 1,
                isRequired: true,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.PRODUCTS,
                title: 'Product',
                description: 'Pharmaceutical products managed',
                icon: 'inventory_2',
                order: 2,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.ORGANIZATIONS,
                title: 'Organization',
                description: 'Related organizations and partners',
                icon: 'domain',
                order: 3,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.CONTACTS,
                title: 'Contact',
                description: 'Key personnel and contact information',
                icon: 'contacts',
                order: 4,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.WAREHOUSE_DETAILS,
                title: 'Warehouse Details',
                description: 'Storage and warehouse configurations',
                icon: 'warehouse',
                order: 5,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.DISPOSITION_PROCESS,
                title: 'Disposition Process',
                description: 'Product disposition and release processes',
                icon: 'assignment_turned_in',
                order: 6,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.HC_LOT_RELEASE,
                title: 'HC Lot Release',
                description: 'Health Canada lot release configurations',
                icon: 'verified',
                order: 7,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.REGULATORY_DETAILS,
                title: 'Regulatory Details',
                description: 'Regulatory responsibilities and notes',
                icon: 'gavel',
                order: 8,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.COMPLAINTS_PROCESS,
                title: 'Complaints Process',
                description: 'Customer complaint handling procedures',
                icon: 'report_problem',
                order: 9,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.PV_PROCESS,
                title: 'Pharmacovigilance',
                description: 'Adverse event reporting and monitoring',
                icon: 'medical_services',
                order: 10,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.RECALL_PROCESS,
                title: 'Recall Process',
                description: 'Product recall procedures and contacts',
                icon: 'cancel',
                order: 11,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.RETURNS_PROCESS,
                title: 'Returns Process',
                description: 'Product return handling and policies',
                icon: 'assignment_return',
                order: 12,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.DESTRUCTION_PROCESS,
                title: 'Destruction Process',
                description: 'Product destruction procedures and approvals',
                icon: 'delete_forever',
                order: 13,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.MEDICAL_DEVICE_RELEASE,
                title: 'Medical Device Release',
                description: 'Medical device handling and release procedures',
                icon: 'medical_services',
                order: 14,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.MANDATORY_PROBLEM_REPORTING,
                title: 'Mandatory Problem Reporting',
                description: 'Medical device problem reporting procedures',
                icon: 'report_problem',
                order: 15,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.SHIPPING_PROCESS,
                title: 'Shipping Process',
                description: 'Shipping procedures and temperature control',
                icon: 'local_shipping',
                order: 16,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.TEMP_EXCURSION_POST_RELEASE,
                title: 'Temperature Excursion Post-Release',
                description: 'Temperature excursion handling after product release',
                icon: 'thermostat',
                order: 17,
                isRequired: false,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 0,
            },
            {
                id: FormSectionType.DOCUMENT_APPROVALS,
                title: 'Document Approval',
                description: 'Digital signatures and approval tracking',
                icon: 'verified_user',
                order: 18,
                isRequired: false,
                isCompleted: false,
                allowMultiple: true,
                hasData: false,
                count: 0,
            },
        ];
    }

    getDefaultSections(): FormSection[] {
        return [
            {
                id: FormSectionType.BASIC_INFORMATION,
                title: 'Basic Information',
                description: 'Client details and general information',
                icon: 'business',
                order: 1,
                isRequired: true,
                isCompleted: false,
                allowMultiple: false,
                hasData: false,
                count: 1,
            },
        ];
    }

    getAvailableSections(currentSections: FormSection[]): FormSection[] {
        const allSections = this.getAllSectionConfigurations();

        return allSections
            .map((section) => {
                const existingSections = currentSections.filter((current) => current.id.startsWith(section.id));
                const sectionCount = existingSections.length;
                const hasData = existingSections.some((s) => s.hasData);
                const isCompleted = existingSections.every((s) => s.isCompleted) && existingSections.length > 0;

                return {
                    ...section,
                    count: sectionCount,
                    hasData: hasData,
                    isCompleted: isCompleted,
                };
            })
            .filter((section) => section.id !== FormSectionType.BASIC_INFORMATION);
    }
}
