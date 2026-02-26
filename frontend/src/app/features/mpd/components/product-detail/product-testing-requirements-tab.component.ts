import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import {
    ProductTestingRequirementsService,
    ProductTestingRequirementsResponseDto,
} from '@/app/core/services/product-testing-requirements.service';
import { OrganizationService } from '@/app/core/services/organization.service';

interface TestingRequirementWithOrganizationName extends ProductTestingRequirementsResponseDto {
    organizationName?: string;
}

@Component({
    selector: 'qc-product-testing-requirements-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="testingRequirements().length > 0; else noRequirements">
                    <div class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Method
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Parameter (Description)
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Specification
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Test Revision
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Release
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Full
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Confirmatory
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Identity
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Organization
                                    </th>
                                    <th scope="col" class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Comments
                                    </th>
                                </tr>
                            </thead>
                            <tbody class="bg-white divide-y divide-gray-200">
                                <tr *ngFor="let requirement of testingRequirements()" class="hover:bg-gray-50">
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <div class="text-sm font-medium text-gray-900">{{ requirement.testMethod }}</div>
                                    </td>
                                    <td class="px-6 py-4">
                                        <div class="text-sm text-gray-900">
                                            {{ requirement.testDescription || '—' }}
                                        </div>
                                    </td>
                                    <td class="px-6 py-4">
                                        <div class="text-sm text-gray-900 whitespace-pre-wrap" *ngIf="getTestSpecifications(requirement)">
                                            {{ getTestSpecifications(requirement) }}
                                        </div>
                                        <div class="text-sm text-gray-400" *ngIf="!getTestSpecifications(requirement)">
                                            —
                                        </div>
                                    </td>
                                    <td class="px-6 py-4">
                                        <div class="text-sm text-gray-900">{{ requirement.testRevision || '—' }}</div>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <div class="text-sm text-gray-900">{{ requirement.isRelease ? 'Yes' : 'No' }}</div>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <div class="text-sm text-gray-900">{{ requirement.isFull ? 'Yes' : 'No' }}</div>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <div class="text-sm text-gray-900">{{ requirement.isConfirmatory ? 'Yes' : 'No' }}</div>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <div class="text-sm text-gray-900">{{ requirement.isIdentity ? 'Yes' : 'No' }}</div>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <div class="text-sm text-gray-900">{{ requirement.organizationName || '—' }}</div>
                                    </td>
                                    <td class="px-6 py-4">
                                        <div class="text-sm text-gray-900 whitespace-pre-wrap">{{ requirement.comments || '—' }}</div>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
                <ng-template #noRequirements>
                    <div class="text-center py-8 text-gray-500">No testing requirements found for this product</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class ProductTestingRequirementsTabComponent implements OnInit {
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private organizationService = inject(OrganizationService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    testingRequirements = signal<TestingRequirementWithOrganizationName[]>([]);

    ngOnInit(): void {
        this.loadTestingRequirements();
    }

    getTestSpecifications(requirement: any): string {
        return requirement?.testSpecifications || requirement?.test_specifications || '';
    }

    private loadTestingRequirements() {
        this.isLoading.set(true);
        this.testingRequirementsService
            .getByProductId(this.productId)
            .pipe(
                map((requirements) => {
                    const arr = Array.isArray(requirements) ? requirements : [];
                    return arr.filter((r: any) => !r.status || r.status === 'Complete');
                }),
                switchMap((requirements) => {
                    const requirementsArray = Array.isArray(requirements) ? requirements : [];

                    if (requirementsArray.length === 0) {
                        return of([]);
                    }

                    // Load organization names for requirements that have testingOrganizationId
                    const requirementsWithOrgNames$ = requirementsArray.map((requirement) => {
                        if (requirement.testingOrganizationId) {
                            return this.organizationService.getOrganization(requirement.testingOrganizationId).pipe(
                                map(
                                    (org) =>
                                        ({
                                            ...requirement,
                                            organizationName: org.organizationName,
                                        }) as TestingRequirementWithOrganizationName,
                                ),
                                catchError((error) => {
                                    console.warn(
                                        `Failed to load organization ${requirement.testingOrganizationId}:`,
                                        error,
                                    );
                                    return of(requirement as TestingRequirementWithOrganizationName);
                                }),
                            );
                        } else {
                            return of(requirement as TestingRequirementWithOrganizationName);
                        }
                    });

                    return forkJoin(requirementsWithOrgNames$);
                }),
                catchError((error) => {
                    console.error('Error loading testing requirements:', error);
                    return of([]);
                }),
            )
            .subscribe({
                next: (requirements) => {
                    this.testingRequirements.set(requirements);
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Error in testing requirements subscription:', error);
                    this.testingRequirements.set([]);
                    this.isLoading.set(false);
                },
            });
    }
}
