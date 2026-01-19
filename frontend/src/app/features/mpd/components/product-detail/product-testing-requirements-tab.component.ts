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
                <div *ngIf="testingRequirements().length > 0; else noRequirements" class="divide-y divide-gray-200">
                    <div *ngFor="let requirement of testingRequirements()" class="p-6">
                        <div class="mb-4">
                            <h4 class="text-lg font-semibold text-gray-900">{{ requirement.testMethod }}</h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                    [class]="
                                        requirement.isRequired
                                            ? 'bg-green-100 text-green-800'
                                            : 'bg-gray-100 text-gray-800'
                                    "
                                >
                                    {{ requirement.isRequired ? 'Required' : 'Optional' }}
                                </span>
                                <span
                                    *ngIf="requirement.uicRequired"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800"
                                >
                                    UIC Required
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Frequency</label>
                                <div class="text-gray-900">{{ requirement.frequency || 'Not specified' }}</div>
                            </div>

                            <div *ngIf="requirement.testDescription">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Test Description</label>
                                <div class="text-gray-900">{{ requirement.testDescription }}</div>
                            </div>

                            <div *ngIf="getTestSpecifications(requirement)" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Test Specifications</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ getTestSpecifications(requirement) }}
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-700 mb-1">Testing Organization</label>
                                <div class="text-gray-900">
                                    {{
                                        requirement.organizationName ||
                                            requirement.testingOrganizationId ||
                                            'Not specified'
                                    }}
                                </div>
                            </div>
                            <div *ngIf="requirement.uiCertExpiryDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">UI Cert Expiry Date</label>
                                <div class="text-gray-900">{{ requirement.uiCertExpiryDate | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="requirement.certificateValidationDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1"
                                    >Certificate Validation Date</label
                                >
                                <div class="text-gray-900">
                                    {{ requirement.certificateValidationDate | date: 'mediumDate' }}
                                </div>
                            </div>
                            <div *ngIf="requirement.testRevision">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Test Revision</label>
                                <div class="text-gray-900">{{ requirement.testRevision }}</div>
                            </div>
                            <div *ngIf="requirement.testValidation">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Test Validation</label>
                                <div class="text-gray-900">{{ requirement.testValidation }}</div>
                            </div>
                            <div *ngIf="requirement.testValidationApprovalDate">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Test Validation Approval Date</label>
                                <div class="text-gray-900">
                                    {{ requirement.testValidationApprovalDate | date: 'mediumDate' }}
                                </div>
                            </div>
                            <div *ngIf="requirement.uicExemptReason" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">UIC Exempt Reason</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ requirement.uicExemptReason }}
                                </div>
                            </div>
                            <div *ngIf="requirement.exemptionNotes" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Exemption Notes</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ requirement.exemptionNotes }}
                                </div>
                            </div>
                            <div *ngIf="requirement.comments" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Comments</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ requirement.comments }}
                                </div>
                            </div>
                        </div>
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
