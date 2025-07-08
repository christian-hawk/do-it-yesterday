import { Component, OnInit, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Button } from 'primeng/button';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ClientRecordsService } from '../../../../../../core/services/client-records.service';
import { ContactResponseDto } from '@qc/shared';

interface OrganizationOption {
    id: string;
    organizationName: string;
    organizationType: string;
    address?: string;
    hasDel?: boolean;
    delNumber?: string;
    hasNhpSiteLicence?: boolean;
    nhpSiteLicence?: string;
    hasMdel?: boolean;
    mdelNumber?: string;
    hasDealersLicence?: boolean;
    dealersLicence?: string;
    notes?: string;
}

interface ContactWithRole extends ContactResponseDto {
    roleDescription?: string;
    context?: string;
}

@Component({
    selector: 'qc-organization-display',
    standalone: true,
    imports: [CommonModule, Button],
    template: `
        <div class="space-y-4">
            <div class="mb-4 flex justify-between items-center">
                <h3 class="text-lg font-bold">{{ organization()?.organizationName }}</h3>
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="editRequested.emit()"
                    icon="pi pi-pencil"
                    label="Edit Organization"
                    size="small"
                />
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label class="block text-sm mb-1">Organization Type</label>
                    <div>{{ organization()?.organizationType }}</div>
                </div>

                <div *ngIf="organization()?.address" class="md:col-span-2">
                    <label class="block text-sm mb-1">Address</label>
                    <div>{{ organization()?.address }}</div>
                </div>

                <div
                    *ngIf="
                        organization()?.delNumber ||
                        organization()?.nhpSiteLicence ||
                        organization()?.mdelNumber ||
                        organization()?.dealersLicence
                    "
                    class="md:col-span-2"
                >
                    <label class="block text-lg font-semibold mb-2">Facility Licences</label>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div *ngIf="organization()?.delNumber">
                            <label class="block text-sm mb-1">DEL Number</label>
                            <div class="text-gray-900">{{ organization()?.delNumber }}</div>
                        </div>

                        <div *ngIf="organization()?.nhpSiteLicence">
                            <label class="block text-sm mb-1">NHP Site Licence</label>
                            <div class="text-gray-900">{{ organization()?.nhpSiteLicence }}</div>
                        </div>

                        <div *ngIf="organization()?.mdelNumber">
                            <label class="block text-sm mb-1">MDEL Number</label>
                            <div class="text-gray-900">{{ organization()?.mdelNumber }}</div>
                        </div>

                        <div *ngIf="organization()?.dealersLicence">
                            <label class="block text-sm mb-1">Dealer's Licence</label>
                            <div class="text-gray-900">{{ organization()?.dealersLicence }}</div>
                        </div>
                    </div>
                </div>

                <div *ngIf="organizationContacts().length > 0" class="md:col-span-2">
                    <label class="block text-sm mb-1">Contacts</label>

                    <div class="border-b border-b-gray-200 -mx-6 mt-2">
                        <div
                            *ngFor="let contact of organizationContacts()"
                            class="py-3 px-6 bg-gray-50 border-t border-t-gray-200"
                        >
                            <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                            <div class="text-sm text-gray-500">{{ contact.email }}</div>
                            <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">
                                {{ contact.roleDescription }}
                            </div>
                        </div>
                    </div>
                </div>

                <div *ngIf="organization()?.notes" class="md:col-span-2">
                    <label class="block font-medium text-gray-700 mb-2">Notes</label>
                    <div class="text-gray-900">{{ organization()?.notes }}</div>
                </div>
            </div>
        </div>
    `,
})
export class OrganizationDisplayComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);
    private destroy$ = new Subject<void>();

    organization = input<OrganizationOption | null>();
    organizationContacts = signal<ContactWithRole[]>([]);

    editRequested = output<void>();

    ngOnInit(): void {
        const org = this.organization();
        if (org?.id) {
            this.loadOrganizationContacts(org.id);
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private loadOrganizationContacts(organizationId: string): void {
        this.clientRecordsService
            .getContactsForOrganization(organizationId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (contacts) => {
                    this.organizationContacts.set(contacts);
                },
                error: (error) => {
                    console.error('Error loading organization contacts:', error);
                    this.organizationContacts.set([]);
                },
            });
    }
}
