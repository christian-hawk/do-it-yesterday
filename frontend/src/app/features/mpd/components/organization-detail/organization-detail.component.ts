import { Component, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Button } from 'primeng/button';
import { Router } from '@angular/router';
import { OrganizationService } from '@/app/core/services/organization.service';
import { HeaderComponent } from '@/app/shared/components';
import { OrganizationResponseDto } from '@qc/shared/dto';
import { EntityCacheService } from '@/app/core/services/entity-cache.service';
import { ContactWithRole } from '@/app/shared/interfaces/contact.interface';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';

@Component({
    selector: 'qc-organization-detail',
    standalone: true,
    imports: [HeaderComponent, CommonModule, RouterLink, Button, CanAccessDirective],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <div *canAccess="'update'; canAccessSubject: 'organizations'">
                    <p-button [routerLink]="['/mpd/organizations', organizationId(), 'edit']"> Edit Organization </p-button>
                </div>
            </div>
        </qc-header>

        <div class="p-10" *ngIf="organization() as organizationData">
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <div class="xl:col-span-2">
                    <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-lg font-semibold text-gray-900">Organization Information</h3>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Organization Name</label
                                    >
                                    <div class="text-gray-900">{{ organizationData.organizationName }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Organization Type</label
                                    >
                                    <div class="text-gray-900">{{ organizationData.organizationType }}</div>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Address</label>
                                    <div class="text-gray-900">
                                        {{ organizationData.address || 'No address provided' }}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc mt-6">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-lg font-semibold text-gray-900">Licenses</h3>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">DEL</label>
                                    <div class="text-gray-900">{{ organizationData.hasDel ? 'Yes' : 'No' }}</div>
                                    <div
                                        *ngIf="organizationData.hasDel && organizationData.delNumber"
                                        class="text-sm text-gray-600 mt-1"
                                    >
                                        Number: {{ organizationData.delNumber }}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">NHP Site Licence</label>
                                    <div class="text-gray-900">
                                        {{ organizationData.hasNhpSiteLicence ? 'Yes' : 'No' }}
                                    </div>
                                    <div
                                        *ngIf="organizationData.hasNhpSiteLicence && organizationData.nhpSiteLicence"
                                        class="text-sm text-gray-600 mt-1"
                                    >
                                        Number: {{ organizationData.nhpSiteLicence }}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">MDEL</label>
                                    <div class="text-gray-900">{{ organizationData.hasMdel ? 'Yes' : 'No' }}</div>
                                    <div
                                        *ngIf="organizationData.hasMdel && organizationData.mdelNumber"
                                        class="text-sm text-gray-600 mt-1"
                                    >
                                        Number: {{ organizationData.mdelNumber }}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Dealer's Licence</label>
                                    <div class="text-gray-900">
                                        {{ organizationData.hasDealersLicence ? 'Yes' : 'No' }}
                                    </div>
                                    <div
                                        *ngIf="organizationData.hasDealersLicence && organizationData.dealersLicence"
                                        class="text-sm text-gray-600 mt-1"
                                    >
                                        Number: {{ organizationData.dealersLicence }}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc mt-6">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-lg font-semibold text-gray-900">Additional Information</h3>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Testing Service API</label
                                    >
                                    <div class="text-gray-900">
                                        {{ organizationData.testingServiceApi ? 'Yes' : 'No' }}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Testing Service ID</label
                                    >
                                    <div class="text-gray-900">
                                        {{ organizationData.testingServiceId ? 'Yes' : 'No' }}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Testing Service Confirmatory</label
                                    >
                                    <div class="text-gray-900">
                                        {{ organizationData.testingServiceConfirmatory ? 'Yes' : 'No' }}
                                    </div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Lot Release Blocked Until Confirmatory</label
                                    >
                                    <div class="text-gray-900">
                                        {{ organizationData.lotReleaseBlockedUntilConfirmatory ? 'Yes' : 'No' }}
                                    </div>
                                </div>
                                <div class="md:col-span-2" *ngIf="organizationData.notes">
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                                    <div class="text-gray-900 whitespace-pre-wrap">{{ organizationData.notes }}</div>
                                </div>
                                <div class="md:col-span-2" *ngIf="organizationData.specialLabNotes">
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Special Lab Notes</label
                                    >
                                    <div class="text-gray-900 whitespace-pre-wrap">
                                        {{ organizationData.specialLabNotes }}
                                    </div>
                                </div>
                                <div class="md:col-span-2" *ngIf="organizationData.lotReleaseComments">
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Lot Release Comments</label
                                    >
                                    <div class="text-gray-900 whitespace-pre-wrap">
                                        {{ organizationData.lotReleaseComments }}
                                    </div>
                                </div>
                                <div class="md:col-span-2" *ngIf="organizationData.sampleRetentionComments">
                                    <label class="block text-sm font-medium text-gray-700 mb-1"
                                        >Sample Retention Comments</label
                                    >
                                    <div class="text-gray-900 whitespace-pre-wrap">
                                        {{ organizationData.sampleRetentionComments }}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc mt-6">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-lg font-semibold text-gray-900">Contacts</h3>
                        </div>
                        <div class="p-6">
                            <div *ngIf="loadingContacts()" class="flex justify-center py-8">
                                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
                            </div>
                            <div
                                *ngIf="!loadingContacts() && contacts().length === 0"
                                class="text-center py-8 text-gray-500"
                            >
                                No contacts assigned to this organization yet.
                            </div>
                            <div *ngIf="!loadingContacts() && contacts().length > 0" class="space-y-3">
                                <div
                                    *ngFor="let contact of contacts()"
                                    class="flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-lg"
                                >
                                    <div class="flex-1">
                                        <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                        <div class="text-sm text-gray-500">{{ contact.email }}</div>
                                        <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">
                                            {{ contact.roleDescription }}
                                        </div>
                                        <div *ngIf="contact.context" class="text-sm opacity-50">
                                            {{ contact.context }}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="xl:col-span-1">
                    <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-lg font-semibold text-gray-900">Timestamps</h3>
                        </div>
                        <div class="p-6">
                            <div class="space-y-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Created</label>
                                    <div class="text-gray-900">{{ formatDate(organizationData.createdAt) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Last Updated</label>
                                    <div class="text-gray-900">{{ formatDate(organizationData.updatedAt) }}</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="p-10" *ngIf="!organization() && !loading()">
            <div class="text-center">
                <h2 class="text-xl font-semibold text-gray-900 mb-2">Organization not found</h2>
                <p class="text-gray-600 mb-4">The organization you're looking for doesn't exist or has been removed.</p>
                <p-button label="Back to Organizations" [routerLink]="['/mpd/organizations']" />
            </div>
        </div>

        <div class="p-10" *ngIf="loading()">
            <div class="text-center">
                <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
                <p class="mt-2 text-gray-600">Loading organization...</p>
            </div>
        </div>
    `,
})
export class OrganizationDetailComponent implements OnInit {
    organization = signal<OrganizationResponseDto | null>(null);
    loading = signal<boolean>(false);
    organizationId = signal<string>('');
    contacts = signal<ContactWithRole[]>([]);
    loadingContacts = signal<boolean>(false);

    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private organizationService = inject(OrganizationService);
    private entityCacheService = inject(EntityCacheService);

    ngOnInit(): void {
        this.route.params.subscribe((params) => {
            const id = params['id'];
            if (id) {
                this.organizationId.set(id);
                this.loadOrganization(id);
            }
        });
    }

    private loadOrganization(id: string): void {
        this.loading.set(true);
        this.organizationService.getOrganization(id).subscribe({
            next: (organization: OrganizationResponseDto) => {
                this.organization.set(organization);
                this.loading.set(false);
                this.loadContacts(id);
            },
            error: (error: any) => {
                console.error('Error loading organization:', error);
                this.organization.set(null);
                this.loading.set(false);
            },
        });
    }

    private loadContacts(organizationId: string): void {
        this.loadingContacts.set(true);
        this.entityCacheService.getOrganizationContacts(organizationId).subscribe({
            next: (contacts: ContactWithRole[]) => {
                this.contacts.set(contacts);
                this.loadingContacts.set(false);
            },
            error: (error: any) => {
                console.error('Error loading contacts:', error);
                this.contacts.set([]);
                this.loadingContacts.set(false);
            },
        });
    }

    getHeaderTitle(): string {
        return this.organization()?.organizationName || 'Organization Details';
    }

    formatDate(date: Date | string | undefined): string {
        if (!date) return 'N/A';
        const dateObj = typeof date === 'string' ? new Date(date) : date;
        return dateObj.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }
}
