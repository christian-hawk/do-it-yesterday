import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { OrganizationResponseDto, ContactWithRoleResponseDto } from '@qc/shared';

type ContactWithRole = ContactWithRoleResponseDto;

@Component({
    selector: 'qc-organizations-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Organizations</h3>
                <p class=" text-gray-600 mt-1">
                    Importers, MAH, distributors, 3PL providers and their licensing information
                </p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()" class="divide-y divide-gray-200">
                <div *ngFor="let org of organizations()" class="p-6">
                    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div class="lg:col-span-2">
                            <div class="flex items-start justify-between mb-4">
                                <div>
                                    <h4 class="text-lg font-medium text-gray-900">{{ org.organizationName }}</h4>
                                    <span
                                        class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800 mt-1"
                                    >
                                        {{ org.organizationType }}
                                    </span>
                                </div>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Address</label>
                                    <div class="text-sm font-medium text-gray-900">{{ org.address || 'Not specified' }}</div>
                                </div>
                            </div>

                            <div class="space-y-3">
                                <div>
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Facility Licensing Information</label>
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div class="border border-gray-200 rounded-lg p-3">
                                            <div class="flex items-start gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="org.hasDel" disabled />
                                                <div class="min-w-0">
                                                    <div class="text-xs uppercase tracking-wide text-gray-500">DEL Number</div>
                                                    <div *ngIf="org.hasDel" class="text-sm font-medium text-gray-900 font-mono">
                                                        {{ org.delNumber || 'Not specified' }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div class="border border-gray-200 rounded-lg p-3">
                                            <div class="flex items-start gap-2">
                                                <input
                                                    type="checkbox"
                                                    class="mt-0.5"
                                                    [checked]="org.hasNhpSiteLicence"
                                                    disabled
                                                />
                                                <div class="min-w-0">
                                                    <div class="text-xs uppercase tracking-wide text-gray-500">NHP Site Licence</div>
                                                    <div *ngIf="org.hasNhpSiteLicence" class="text-sm font-medium text-gray-900 font-mono">
                                                        {{ org.nhpSiteLicence || 'Not specified' }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div class="border border-gray-200 rounded-lg p-3">
                                            <div class="flex items-start gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="org.hasMdel" disabled />
                                                <div class="min-w-0">
                                                    <div class="text-xs uppercase tracking-wide text-gray-500">MDEL Number</div>
                                                    <div *ngIf="org.hasMdel" class="text-sm font-medium text-gray-900 font-mono">
                                                        {{ org.mdelNumber || 'Not specified' }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div class="border border-gray-200 rounded-lg p-3">
                                            <div class="flex items-start gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="org.hasDealersLicence" disabled />
                                                <div class="min-w-0">
                                                    <div class="text-xs uppercase tracking-wide text-gray-500">Dealer's Licence</div>
                                                    <div *ngIf="org.hasDealersLicence" class="text-sm font-medium text-gray-900 font-mono">
                                                        {{ org.dealersLicence || 'Not specified' }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div
                                        *ngIf="
                                            !org.hasDel &&
                                            !org.hasNhpSiteLicence &&
                                            !org.hasMdel &&
                                            !org.hasDealersLicence
                                        "
                                        class="text-gray-500"
                                    >
                                        No licensing information available
                                    </div>

                                    <div class="border border-gray-200 rounded-lg p-3 md:col-span-2">
                                        <div class="text-xs uppercase tracking-wide text-gray-500">
                                            Is the Wholesale Licence Confirmed?
                                        </div>
                                        <div class="mt-2 space-y-1">
                                            <div class="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    class="mt-0.5"
                                                    [checked]="
                                                        org.isWholesaleLicenseConfirmed === true &&
                                                        org.wholesaleLicenseMethod === 'licence_on_hand'
                                                    "
                                                    disabled
                                                />
                                                <div class="text-sm font-medium text-gray-900">
                                                    Confirmed, copy of licence on hand
                                                </div>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <input
                                                    type="checkbox"
                                                    class="mt-0.5"
                                                    [checked]="
                                                        org.isWholesaleLicenseConfirmed === true &&
                                                        org.wholesaleLicenseMethod === 'health_canada_database'
                                                    "
                                                    disabled
                                                />
                                                <div class="text-sm font-medium text-gray-900">
                                                    Confirmed on Health Canada Inspection Database
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="border border-gray-200 rounded-lg p-3 md:col-span-2">
                                        <div class="text-xs uppercase tracking-wide text-gray-500">Quality Agreement</div>
                                        <div class="text-sm font-medium text-gray-900">
                                            {{ org.qualityAgreement || 'Not specified' }}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="lg:col-span-1">
                            <div class="bg-gray-50 rounded-lg p-4">
                                <h5 class=" font-medium text-gray-900 mb-3">Key Contacts</h5>
                                <div class="space-y-2">
                                    <div *ngFor="let contact of getOrganizationContacts(org.id)" class="">
                                        <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                        <div class="text-gray-600">{{ contact.positionTitle || '-' }}</div>
                                        <div *ngIf="contact.roleDescription" class="text-blue-600 text-xs">
                                            {{ contact.roleDescription }}
                                        </div>
                                        <div *ngIf="contact.context" class="text-gray-500 text-xs">
                                            {{ contact.context }}
                                        </div>
                                        <div class="text-gray-500">{{ contact.email || '-' }}</div>
                                    </div>
                                    <div *ngIf="getOrganizationContacts(org.id).length === 0" class=" text-gray-500">
                                        No contacts assigned
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div *ngIf="org.organizationType === 'TESTER'" class="mt-4 pt-4 border-t border-gray-200">
                        <label class="block text-xs uppercase tracking-wide text-gray-500 mb-3">Testing Services</label>
                        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="flex items-center gap-2">
                                    <input type="checkbox" [checked]="org.testingServiceApi" disabled />
                                    <div class="text-sm font-medium text-gray-900">API</div>
                                </div>
                            </div>
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="flex items-center gap-2">
                                    <input type="checkbox" [checked]="org.testingServiceId" disabled />
                                    <div class="text-sm font-medium text-gray-900">ID</div>
                                </div>
                            </div>
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="flex items-center gap-2">
                                    <input type="checkbox" [checked]="org.testingServiceConfirmatory" disabled />
                                    <div class="text-sm font-medium text-gray-900">CONFIRMATORY</div>
                                </div>
                            </div>
                            <div class="border border-gray-200 rounded-lg p-3">
                                <div class="flex items-center gap-2">
                                    <input type="checkbox" [checked]="org.testingServiceStability" disabled />
                                    <div class="text-sm font-medium text-gray-900">STABILITY</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div *ngIf="org.notes" class="mt-4 pt-4 border-t border-gray-200">
                        <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                        <div class="text-sm font-medium text-gray-900 whitespace-pre-wrap">{{ org.notes }}</div>
                    </div>
                </div>
                <div *ngIf="organizations().length === 0" class="text-center py-8 text-gray-500">
                    No organizations found for this client record
                </div>
            </div>
        </div>
    `,
})
export class OrganizationsTabComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);

    @Input() clientRecordId!: string;

    isLoading = signal<boolean>(false);
    organizations = signal<OrganizationResponseDto[]>([]);
    organizationContacts = signal<Map<string, ContactWithRole[]>>(new Map());

    ngOnInit(): void {
        this.loadOrganizations();
    }

    private loadOrganizations() {
        this.isLoading.set(true);

        this.clientRecordsService
            .getOrganizationsForClient(this.clientRecordId)
            .pipe(
                map((organizations) => {
                    const orgList = Array.isArray(organizations) ? organizations : [];
                    this.organizations.set(orgList);

                    // Build contacts map from organization.contacts field
                    const contactsMap = new Map<string, ContactWithRole[]>();
                    orgList.forEach((org) => {
                        if (org.contacts && Array.isArray(org.contacts)) {
                            contactsMap.set(org.id, org.contacts);
                        } else {
                            contactsMap.set(org.id, []);
                        }
                    });
                    return contactsMap;
                }),
                catchError((error) => {
                    console.error('Error loading organizations:', error);
                    this.organizations.set([]);
                    return of(new Map());
                }),
            )
            .subscribe({
                next: (contactsMap) => {
                    this.organizationContacts.set(contactsMap);
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Unexpected error:', error);
                    this.organizations.set([]);
                    this.organizationContacts.set(new Map());
                    this.isLoading.set(false);
                },
            });
    }

    getOrganizationContacts(organizationId: string): ContactWithRole[] {
        return this.organizationContacts().get(organizationId) || [];
    }
}
