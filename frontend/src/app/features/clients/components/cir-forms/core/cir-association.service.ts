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
    }

    async handleRemovedAssociations(clientRecordId: string, formData: any): Promise<void> {
        console.log('=== HANDLING REMOVED ASSOCIATIONS (GENERIC) ===');

        const removalPromises = this.relationConfigs.map(async (config) => {
            const currentItems = config.getCurrentItems(formData);
            const currentItemIds = currentItems.map((item) => item.id).filter((id) => id);

            const originalItems = this.originalAssociations.get(config.recordProperty) || [];
            const originalItemIds = originalItems.map((item) => item.id);

            console.log(`${config.recordProperty}: Current IDs in form:`, currentItemIds);
            console.log(`${config.recordProperty}: Original associated IDs:`, originalItemIds);

            const removedItemIds = originalItemIds.filter((id) => id && !currentItemIds.includes(id));
            console.log(`${config.recordProperty}: Removed IDs:`, removedItemIds);

            for (const itemId of removedItemIds) {
                try {
                    console.log(
                        `Disassociating ${config.recordProperty} ${itemId} from client record ${clientRecordId}`,
                    );
                    await config.disassociateMethod(clientRecordId, itemId).toPromise();
                    console.log(`Successfully disassociated ${config.recordProperty} ${itemId}`);
                } catch (error) {
                    console.error(`Error disassociating ${config.recordProperty} ${itemId}:`, error);
                    throw error;
                }
            }
        });

        await Promise.all(removalPromises);
        await this.handleRemovedContacts(clientRecordId, formData);
        console.log('=== REMOVED ASSOCIATIONS HANDLED ===');
    }

    private async handleRemovedContacts(clientRecordId: string, formData: any): Promise<void> {
        const currentContacts = this.collectSectionData(formData, 'contacts');
        const currentContactIds = currentContacts.map((item) => item.id).filter((id) => id);

        const originalContacts = this.originalAssociations.get('contacts') || [];
        const originalContactIds = originalContacts.map((item) => item.id);

        console.log('contacts: Current IDs in form:', currentContactIds);
        console.log('contacts: Original associated IDs:', originalContactIds);

        const removedContactIds = originalContactIds.filter((id) => id && !currentContactIds.includes(id));
        console.log('contacts: Removed IDs:', removedContactIds);

        for (const contactId of removedContactIds) {
            try {
                console.log(
                    `Removing entity_contact relationship for contact ${contactId} from client record ${clientRecordId}`,
                );
                const entityContacts = await this.clientRecordsService
                    .getEntityContacts(clientRecordId, 'CLIENT_RECORD')
                    .toPromise();
                if (entityContacts) {
                    const entityContactToRemove = entityContacts.find((ec) => ec.contactId === contactId);
                    if (entityContactToRemove) {
                        await this.clientRecordsService.deleteEntityContact(entityContactToRemove.id).toPromise();
                        console.log(`Successfully removed entity_contact relationship for contact ${contactId}`);
                    }
                }
            } catch (error) {
                console.error(`Error removing contact ${contactId}:`, error);
                throw error;
            }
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
    }
}
