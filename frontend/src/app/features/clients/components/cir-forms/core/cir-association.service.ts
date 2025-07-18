import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { EntityType } from '@qc/shared';

interface RelationConfig {
    recordProperty: string;
    sectionPrefix: string;
    disassociateMethod: (clientRecordId: string, resourceId: string) => Observable<void>;
    getCurrentItems: (formData: any) => any[];
}

@Injectable({
    providedIn: 'root',
})
export class CirAssociationService {
    private originalAssociations = new Map<string, any[]>();
    private originalConfigurations = new Map<string, any>();
    private relationConfigs: RelationConfig[];

    constructor(private clientRecordsService: ClientRecordsService) {
        this.relationConfigs = [
            {
                recordProperty: 'products',
                sectionPrefix: 'products',
                disassociateMethod: (clientRecordId: string, resourceId: string) =>
                    this.clientRecordsService.disassociateProduct(clientRecordId, resourceId),
                getCurrentItems: (formData: any) => this.collectSectionData(formData, 'products'),
            },
            {
                recordProperty: 'organizations',
                sectionPrefix: 'organizations',
                disassociateMethod: (clientRecordId: string, resourceId: string) =>
                    this.clientRecordsService.disassociateOrganization(clientRecordId, resourceId),
                getCurrentItems: (formData: any) => this.collectSectionData(formData, 'organizations'),
            },
        ];
    }

    storeOriginalAssociations(record: any): void {
        this.relationConfigs.forEach((config) => {
            const originalItems = record[config.recordProperty] || [];
            this.originalAssociations.set(config.recordProperty, originalItems);
            console.log(`Original associated ${config.recordProperty}:`, originalItems);
        });

        const originalContacts = record.contacts || [];
        this.originalAssociations.set('contacts', originalContacts);
        console.log('Original associated contacts:', originalContacts);

        this.storeOriginalConfigurations(record);
    }

    private storeOriginalConfigurations(record: any): void {
        const processConfigs = record.processConfigs || {};

        if (processConfigs.complaints) {
            this.originalConfigurations.set('complaints-process', processConfigs.complaints);
            console.log('Original complaints process config:', processConfigs.complaints);
        }

        if (processConfigs.recall) {
            this.originalConfigurations.set('recall-process', processConfigs.recall);
            console.log('Original recall process config:', processConfigs.recall);
        }

        if (processConfigs.disposition && Array.isArray(processConfigs.disposition)) {
            processConfigs.disposition.forEach((config: any, index: number) => {
                const sectionId = index === 0 ? 'disposition-process' : `disposition-process-${index + 1}`;
                this.originalConfigurations.set(sectionId, config);
                console.log(`Original disposition process config ${sectionId}:`, config);
            });
        }

        if (processConfigs.pv) {
            this.originalConfigurations.set('pv-process', processConfigs.pv);
            console.log('Original PV process config:', processConfigs.pv);
        }

        if (processConfigs.tempExcursion) {
            this.originalConfigurations.set('temp-excursion-post-release', processConfigs.tempExcursion);
            console.log('Original temp excursion config:', processConfigs.tempExcursion);
        }

        if (processConfigs.returns) {
            this.originalConfigurations.set('returns-process', processConfigs.returns);
            console.log('Original returns process config:', processConfigs.returns);
        }

        if (processConfigs.destruction) {
            this.originalConfigurations.set('destruction-process', processConfigs.destruction);
            console.log('Original destruction process config:', processConfigs.destruction);
        }

        if (processConfigs.medicalDevice) {
            this.originalConfigurations.set('medical-device-release', processConfigs.medicalDevice);
            console.log('Original medical device release config:', processConfigs.medicalDevice);
        }

        if (processConfigs.mandatoryProblemReporting) {
            this.originalConfigurations.set('mandatory-problem-reporting', processConfigs.mandatoryProblemReporting);
            console.log('Original mandatory problem reporting config:', processConfigs.mandatoryProblemReporting);
        }

        if (record.warehouseDetails && Array.isArray(record.warehouseDetails)) {
            record.warehouseDetails.forEach((warehouse: any, index: number) => {
                const configKey = index === 0 ? 'warehouse-details' : `warehouse-details-${index + 1}`;
                this.originalConfigurations.set(configKey, warehouse);
                console.log(`Original warehouse details config ${configKey}:`, warehouse);
            });
        }
    }

    collectSectionData(formData: any, sectionPrefix: string): any[] {
        const items: any[] = [];

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (sectionId.startsWith(sectionPrefix) && sectionData && typeof sectionData === 'object') {
                const data = sectionData as any;
                const hasValidData = this.hasMeaningfulData(data, sectionPrefix);
                if (hasValidData) {
                    items.push(data);
                }
            }
        }

        return items;
    }

    private hasMeaningfulData(data: any, sectionPrefix: string): boolean {
        switch (sectionPrefix) {
            case 'products':
                return data.productName && data.productName.trim();
            case 'organizations':
                return (
                    data.organizationName &&
                    data.organizationName.trim() &&
                    data.organizationType &&
                    data.organizationType.trim()
                );
            case 'contacts':
                return data.fullName && data.fullName.trim();
            default:
                return Object.values(data).some((value) => typeof value === 'string' && value.trim());
        }
    }

    isNewAssignment(sectionData: any, recordProperty: string): boolean {
        const originalItems = this.originalAssociations.get(recordProperty) || [];
        return !originalItems.some((item) => item.id === sectionData.id);
    }

    clearOriginalAssociations(): void {
        this.originalAssociations.clear();
        this.originalConfigurations.clear();
    }
}
