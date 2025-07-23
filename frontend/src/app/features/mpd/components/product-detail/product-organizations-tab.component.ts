import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { OrganizationService } from '@/app/core/services/organization.service';
import { ProductOrganizationRoleResponseDto, OrganizationResponseDto } from '@qc/shared/dto';

interface OrganizationRoleWithDetails {
    id: string;
    organizationId: string;
    roleType: string;
    isPrimaryForRole: boolean;
    notes?: string;
    organization?: OrganizationResponseDto;
}

@Component({
    selector: 'qc-product-organizations-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Organizations</h3>
                <p class="text-gray-600 mt-1">Organizations associated with this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
            </div>
            <div *ngIf="!isLoading() && organizationRoles().length === 0" class="p-6 text-center text-gray-500">
                No organizations assigned to this product
            </div>
            <div *ngIf="!isLoading() && organizationRoles().length > 0" class="divide-y divide-gray-200">
                <div *ngFor="let role of organizationRoles()" class="p-6">
                    <div class="flex items-start justify-between">
                        <div class="flex-1">
                            <h4 class="text-lg font-semibold text-gray-900">
                                {{ role.organization?.organizationName || 'Unknown Organization' }}
                            </h4>
                            <p class="text-sm text-gray-500 mt-1">{{ role.roleType }}</p>
                            <div class="mt-3 text-sm text-gray-600">
                                {{ role.organization?.address || 'Address not available' }}
                            </div>
                            <div *ngIf="role.notes" class="mt-2 text-sm text-gray-600">
                                <strong>Notes:</strong> {{ role.notes }}
                            </div>
                        </div>
                        <div class="ml-6 text-right">
                            <span
                                *ngIf="role.isPrimaryForRole"
                                class="inline-block px-2 py-1 text-xs font-medium text-green-800 bg-green-100 rounded-full"
                            >
                                Primary
                            </span>
                        </div>
                    </div>
                    <div *ngIf="role.organization" class="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div *ngIf="role.organization.delNumber">
                            <span class="text-xs font-medium text-gray-500">DEL Number</span>
                            <div class="font-mono text-gray-900">{{ role.organization.delNumber }}</div>
                        </div>
                        <div *ngIf="role.organization.nhpSiteLicence">
                            <span class="text-xs font-medium text-gray-500">NHP Site Licence</span>
                            <div class="font-mono text-gray-900">
                                {{ role.organization.nhpSiteLicence }}
                            </div>
                        </div>
                        <div *ngIf="role.organization.mdelNumber">
                            <span class="text-xs font-medium text-gray-500">MDEL Number</span>
                            <div class="font-mono text-gray-900">{{ role.organization.mdelNumber }}</div>
                        </div>
                        <div *ngIf="role.organization.dealersLicence">
                            <span class="text-xs font-medium text-gray-500">Dealers Licence</span>
                            <div class="font-mono text-gray-900">
                                {{ role.organization.dealersLicence }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProductOrganizationsTabComponent implements OnInit {
    @Input() productId!: string;

    private clientRecordsService = inject(ClientRecordsService);
    private organizationService = inject(OrganizationService);

    organizationRoles = signal<OrganizationRoleWithDetails[]>([]);
    isLoading = signal<boolean>(false);

    ngOnInit(): void {
        if (this.productId) {
            this.loadOrganizations();
        }
    }

    private loadOrganizations(): void {
        this.isLoading.set(true);

        this.clientRecordsService
            .getProductOrganizationRoles(this.productId)
            .pipe(
                switchMap((roles) => {
                    if (roles.length === 0) {
                        return of([]);
                    }

                    const organizationRequests = roles.map((role) =>
                        this.organizationService.getOrganization(role.organizationId).pipe(
                            catchError(() => of(null)),
                            switchMap((organization) =>
                                of({
                                    ...role,
                                    organization,
                                }),
                            ),
                        ),
                    );

                    return forkJoin(organizationRequests);
                }),
                catchError((error) => {
                    console.error('Error loading organization roles:', error);
                    return of([]);
                }),
            )
            .subscribe({
                next: (rolesWithOrganizations) => {
                    this.organizationRoles.set(rolesWithOrganizations);
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Error loading organizations:', error);
                    this.organizationRoles.set([]);
                    this.isLoading.set(false);
                },
            });
    }
}
