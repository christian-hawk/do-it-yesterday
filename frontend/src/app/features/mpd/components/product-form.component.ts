import { Component, OnInit, Input, Output, EventEmitter, inject, signal, computed, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ProductResponseDto, CreateProductRequestDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { DosageForm, SizeUnit, Schedule, DiscontinuationStatus } from '@qc/shared/enums';
import { OrganizationType } from '@qc/shared/enums';
import { ProductTestingRequirementsService, ProductTestingRequirementsResponseDto } from '../../../core/services/product-testing-requirements.service';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { OrganizationSelectorComponent } from '../../../shared/components/entity-selection/organization-selector.component';
import { OrganizationResponseDto } from '@qc/shared';
import { Subject, takeUntil, forkJoin, Observable } from 'rxjs';

// Add local interface for organization roles with organization name
interface LocalProductOrganizationRole extends ProductOrganizationRoleResponseDto {
    organizationName?: string;
}

@Component({
    selector: 'qc-product-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        DropdownModule,
        InputNumberModule,
        TextareaModule,
        CheckboxModule,
        TableModule,
        ButtonModule,
        DialogModule,
        OrganizationSelectorComponent
    ],
    template: `
        <form [formGroup]="productForm" class="space-y-8">
            <!-- Basic Information Section -->
            <div class="bg-white p-6 rounded-lg border border-gray-200">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">Basic Information</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Product Name *</label>
                        <input
                            pInputText
                            formControlName="productName"
                            placeholder="Enter product name"
                            class="w-full"
                            [class.border-rose-500]="hasFieldError('productName')"
                        />
                        <div *ngIf="getFieldError('productName')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('productName') }}
                        </div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Alternate Name</label>
                        <input
                            pInputText
                            formControlName="alternateName"
                            placeholder="Research code or alternate name"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Client Product Number</label>
                        <input
                            pInputText
                            formControlName="clientProductNumber"
                            placeholder="Internal product number"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Size</label>
                        <div class="flex gap-2">
                            <p-inputNumber
                                formControlName="size"
                                placeholder="Size"
                                [showButtons]="false"
                                [min]="0"
                                styleClass="flex-1"
                            />
                            <p-dropdown
                                formControlName="sizeUnit"
                                [options]="sizeUnitOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Unit"
                                styleClass="flex-1"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Dosage Form</label>
                        <p-dropdown
                            formControlName="dosageForm"
                            [options]="dosageFormOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select dosage form"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Schedule</label>
                        <p-dropdown
                            formControlName="schedule"
                            [options]="scheduleOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select schedule"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">DIN</label>
                        <input
                            pInputText
                            formControlName="din"
                            placeholder="Drug Identification Number"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">NPN</label>
                        <input
                            pInputText
                            formControlName="npn"
                            placeholder="Natural Product Number"
                            class="w-full"
                        />
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Active Ingredients</label>
                        <textarea
                            pInputTextarea
                            formControlName="activeIngredients"
                            placeholder="List of active ingredients and strengths"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Shelf Life (Months)</label>
                        <p-inputNumber
                            formControlName="shelfLifeMonths"
                            placeholder="Shelf life in months"
                            [showButtons]="false"
                            [min]="0"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2">Discontinuation Status</label>
                        <p-dropdown
                            formControlName="discontinuationStatus"
                            [options]="discontinuationStatusOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select status"
                            class="w-full"
                        />
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Storage Conditions</label>
                        <textarea
                            pInputTextarea
                            formControlName="labelledStorageConditions"
                            placeholder="Storage conditions as per label"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Approval/Launch Notes</label>
                        <textarea
                            pInputTextarea
                            formControlName="approvalLaunchNotes"
                            placeholder="Health Canada approval and launch information"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2">Discontinuation Notes</label>
                        <textarea
                            pInputTextarea
                            formControlName="discontinuationNotes"
                            placeholder="Discontinuation details (if applicable)"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>
                </div>
            </div>

            <!-- Organization Roles Section -->
            <div class="bg-white p-6 rounded-lg border border-gray-200">
                <div class="flex justify-between items-center mb-4">
                    <h3 class="text-lg font-semibold text-gray-800">Organization Roles</h3>
                    <p-button
                        label="Add Organization Role"
                        icon="pi pi-plus"
                        size="small"
                        (onClick)="showOrganizationRoleDialog = true"
                    />
                </div>

                <p-table
                    [value]="displayedOrganizationRoles()"
                    [loading]="loading"
                    responsiveLayout="scroll"
                    styleClass="p-datatable-sm"
                >
                    <ng-template pTemplate="header">
                        <tr>
                            <th>Organization</th>
                            <th>Role Type</th>
                            <th>Primary</th>
                            <th>Notes</th>
                            <th>Actions</th>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="body" let-item>
                        <tr>
                            <td>{{ item.organizationName || item.organizationId }}</td>
                            <td>{{ item.roleType }}</td>
                            <td>
                                <i class="pi" [ngClass]="item.isPrimaryForRole ? 'pi-check text-green-500' : 'pi-times text-red-500'"></i>
                            </td>
                            <td>{{ item.notes || '-' }}</td>
                            <td>
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (onClick)="editOrganizationRole(item)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (onClick)="deleteOrganizationRole(item.id)"
                                />
                            </td>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="emptymessage">
                        <tr>
                            <td colspan="5" class="text-center p-4 text-gray-500">
                                No organization roles defined yet
                            </td>
                        </tr>
                    </ng-template>
                </p-table>
            </div>

            <!-- Testing Requirements Section -->
            <div class="bg-white p-6 rounded-lg border border-gray-200">
                <div class="flex justify-between items-center mb-4">
                    <h3 class="text-lg font-semibold text-gray-800">Testing Requirements</h3>
                    <p-button
                        label="Add Testing Requirement"
                        icon="pi pi-plus"
                        size="small"
                        (onClick)="showTestingRequirementDialog = true"
                    />
                </div>

                <p-table
                    [value]="displayedTestingRequirements()"
                    [loading]="loading"
                    responsiveLayout="scroll"
                    styleClass="p-datatable-sm"
                >
                    <ng-template pTemplate="header">
                        <tr>
                            <th>Testing Requirements</th>
                            <th>Test Method</th>
                            <th>Acceptance Criteria</th>
                            <th>Frequency</th>
                            <th>Actions</th>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="body" let-item>
                        <tr>
                            <td>{{ item.testingRequirements || '-' }}</td>
                            <td>{{ item.testingMethod || '-' }}</td>
                            <td>{{ item.acceptanceCriteria || '-' }}</td>
                            <td>{{ item.testingFrequency || '-' }}</td>
                            <td>
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (onClick)="editTestingRequirement(item)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (onClick)="deleteTestingRequirement(item.id)"
                                />
                            </td>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="emptymessage">
                        <tr>
                            <td colspan="5" class="text-center p-4 text-gray-500">
                                No testing requirements defined yet
                            </td>
                        </tr>
                    </ng-template>
                </p-table>
            </div>
        </form>

        <!-- Organization Role Dialog -->
        <p-dialog
            header="Organization Role"
            [(visible)]="showOrganizationRoleDialog"
            [modal]="true"
            [style]="{ width: '500px' }"
            [closable]="true"
        >
            <form [formGroup]="organizationRoleForm" class="space-y-4">
                <div>
                    <qc-organization-selector
                        label="Organization"
                        [required]="true"
                        [showCreateButton]="true"
                        [useInlineForm]="true"
                        [initialValue]="selectedOrganization"
                        (organizationSelected)="onOrganizationSelected($event)"
                        (organizationCleared)="onOrganizationCleared()"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Role Type *</label>
                    <p-dropdown
                        formControlName="roleType"
                        [options]="organizationTypeOptions"
                        optionLabel="label"
                        optionValue="value"
                        placeholder="Select role type"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">
                        <input
                            type="checkbox"
                            formControlName="isPrimaryForRole"
                            class="mr-2"
                        />
                        Primary for this role
                    </label>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Notes</label>
                    <textarea
                        pInputTextarea
                        formControlName="notes"
                        placeholder="Additional notes..."
                        rows="3"
                        class="w-full"
                    ></textarea>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    label="Cancel"
                    severity="secondary"
                    variant="outlined"
                    (onClick)="onOrganizationRoleCancel()"
                />
                <p-button
                    label="Save"
                    severity="primary"
                    (onClick)="onOrganizationRoleSubmit()"
                    [disabled]="!organizationRoleForm.valid || !selectedOrganization"
                />
            </div>
        </p-dialog>

        <!-- Testing Requirements Dialog -->
        <p-dialog
            header="Testing Requirement"
            [(visible)]="showTestingRequirementDialog"
            [modal]="true"
            [style]="{ width: '600px' }"
            [closable]="true"
        >
            <form [formGroup]="testingRequirementForm" class="space-y-4">
                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="testingRequirements"
                        placeholder="Enter testing requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Method *</label>
                    <input
                        pInputText
                        formControlName="testingMethod"
                        placeholder="Enter testing method"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Acceptance Criteria *</label>
                    <textarea
                        pInputTextarea
                        formControlName="acceptanceCriteria"
                        placeholder="Enter acceptance criteria"
                        rows="3"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Frequency *</label>
                    <input
                        pInputText
                        formControlName="testingFrequency"
                        placeholder="Enter testing frequency"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Location *</label>
                    <input
                        pInputText
                        formControlName="testingLocation"
                        placeholder="Enter testing location"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Testing Contact ID</label>
                    <input
                        pInputText
                        formControlName="testingContactId"
                        placeholder="Enter testing contact ID"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Retesting Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="retestingRequirements"
                        placeholder="Enter retesting requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Stability Study Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="stabilityStudyRequirements"
                        placeholder="Enter stability study requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block font-medium text-gray-700 mb-2">Additional Testing Notes</label>
                    <textarea
                        pInputTextarea
                        formControlName="additionalTestingNotes"
                        placeholder="Enter additional testing notes"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    label="Cancel"
                    severity="secondary"
                    variant="outlined"
                    (onClick)="onTestingRequirementCancel()"
                />
                <p-button
                    label="Save"
                    severity="primary"
                    (onClick)="onTestingRequirementSubmit()"
                    [disabled]="!testingRequirementForm.valid"
                />
            </div>
        </p-dialog>
    `
})
export class ProductFormComponent implements OnInit, OnDestroy {
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() isCreateMode: boolean = false;
    @Output() formSubmit = new EventEmitter<CreateProductRequestDto>();
    @Output() validationChange = new EventEmitter<boolean>();

    private fb = inject(FormBuilder);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private clientRecordsService = inject(ClientRecordsService);
    private destroy$ = new Subject<void>();

    productForm!: FormGroup;
    loading = false;

    localTestingRequirements = signal<ProductTestingRequirementsResponseDto[]>([]);
    localOrganizationRoles = signal<LocalProductOrganizationRole[]>([]);
    serverTestingRequirements = signal<ProductTestingRequirementsResponseDto[]>([]);
    serverOrganizationRoles = signal<ProductOrganizationRoleResponseDto[]>([]);

    displayedTestingRequirements = computed(() => 
        this.isCreateMode ? this.localTestingRequirements() : this.serverTestingRequirements()
    );

    displayedOrganizationRoles = computed(() => 
        this.isCreateMode ? this.localOrganizationRoles() : this.serverOrganizationRoles()
    );

    dosageFormOptions = Object.values(DosageForm).map(value => ({ label: value, value }));
    sizeUnitOptions = Object.values(SizeUnit).map(value => ({ label: value, value }));
    scheduleOptions = Object.values(Schedule).map(value => ({ label: value, value }));
    discontinuationStatusOptions = Object.values(DiscontinuationStatus).map(value => ({ label: value, value }));
    organizationTypeOptions = Object.values(OrganizationType).map(value => ({ label: value, value }));

    showOrganizationRoleDialog = false;
    organizationRoleForm!: FormGroup;
    selectedOrganization: OrganizationResponseDto | null = null;

    showTestingRequirementDialog = false;
    testingRequirementForm!: FormGroup;

    ngOnInit() {
        this.initializeForm();
        
        if (this.initialProduct && !this.isCreateMode) {
            this.loadServerData();
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.productForm = this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            clientProductNumber: ['', [Validators.maxLength(100)]],
            size: [null, [Validators.min(0)]],
            sizeUnit: [''],
            dosageForm: [''],
            din: ['', [Validators.maxLength(50)]],
            npn: ['', [Validators.maxLength(50)]],
            activeIngredients: [''],
            shelfLifeMonths: [null, [Validators.min(0)]],
            schedule: [''],
            labelledStorageConditions: ['', [Validators.maxLength(255)]],
            discontinuationStatus: [''],
            approvalLaunchNotes: [''],
            discontinuationNotes: ['']
        });

        this.organizationRoleForm = this.fb.group({
            roleType: ['', [Validators.required]],
            isPrimaryForRole: [false],
            notes: ['']
        });

        this.testingRequirementForm = this.fb.group({
            testingRequirements: [''],
            testingMethod: ['', [Validators.required]],
            testingFrequency: ['', [Validators.required]],
            acceptanceCriteria: ['', [Validators.required]],
            testingLocation: ['', [Validators.required]],
            testingContactId: [''],
            retestingRequirements: [''],
            stabilityStudyRequirements: [''],
            additionalTestingNotes: ['']
        });

        this.productForm.statusChanges.subscribe(() => {
            this.validationChange.emit(this.productForm.valid);
        });
    }

    private loadServerData() {
        if (!this.initialProduct?.id) return;

        this.loading = true;
        
        forkJoin({
            testingRequirements: this.testingRequirementsService.getByProductId(this.initialProduct.id),
            organizationRoles: this.clientRecordsService.getProductOrganizationRoles(this.initialProduct.id)
        }).pipe(
            takeUntil(this.destroy$)
        ).subscribe({
            next: (data) => {
                this.serverTestingRequirements.set(data.testingRequirements);
                this.serverOrganizationRoles.set(data.organizationRoles);
                this.loading = false;
            },
            error: (error) => {
                console.error('Error loading server data:', error);
                this.loading = false;
            }
        });
    }

    saveLocalDataForProduct(productId: string) {
        const saveOperations: Observable<any>[] = [];

        if (this.localTestingRequirements().length > 0) {
            const testingRequirementsToSave = this.localTestingRequirements().map(item => ({
                ...item,
                productId,
                id: undefined
            }));
            
            testingRequirementsToSave.forEach(item => {
                saveOperations.push(this.testingRequirementsService.create(item));
            });
        }

        if (this.localOrganizationRoles().length > 0) {
            const organizationRolesToSave = this.localOrganizationRoles().map(item => ({
                productId,
                organizationId: item.organizationId,
                roleType: item.roleType,
                isPrimaryForRole: item.isPrimaryForRole,
                notes: item.notes
            }));
            
            organizationRolesToSave.forEach(item => {
                saveOperations.push(this.clientRecordsService.createProductOrganizationRole(item));
            });
        }

        if (saveOperations.length > 0) {
            return forkJoin(saveOperations);
        }

        return null;
    }

    getFormValue(): CreateProductRequestDto {
        return this.productForm.value;
    }

    resetForm() {
        this.productForm.reset();
        this.localTestingRequirements.set([]);
        this.localOrganizationRoles.set([]);
        this.serverTestingRequirements.set([]);
        this.serverOrganizationRoles.set([]);
    }

    hasFieldError(fieldName: string): boolean {
        const field = this.productForm.get(fieldName);
        return field ? field.invalid && (field.dirty || field.touched) : false;
    }

    getFieldError(fieldName: string): string | null {
        const field = this.productForm.get(fieldName);
        if (!field?.errors || !field.touched) return null;

        if (field.errors['required']) return 'This field is required';
        if (field.errors['maxlength']) return `Maximum length is ${field.errors['maxlength'].requiredLength}`;
        if (field.errors['min']) return `Minimum value is ${field.errors['min'].min}`;

        return null;
    }

    onOrganizationSelected(organization: OrganizationResponseDto) {
        this.selectedOrganization = organization;
    }

    onOrganizationCleared() {
        this.selectedOrganization = null;
    }

    onOrganizationRoleCancel() {
        this.showOrganizationRoleDialog = false;
        this.organizationRoleForm.reset();
        this.selectedOrganization = null;
    }

    onOrganizationRoleSubmit() {
        if (this.organizationRoleForm.valid && this.selectedOrganization) {
            const newOrganizationRole: LocalProductOrganizationRole = {
                id: 'temp-' + Date.now(),
                productId: '',
                organizationId: this.selectedOrganization.id,
                organizationName: this.selectedOrganization.organizationName,
                roleType: this.organizationRoleForm.value.roleType,
                isPrimaryForRole: this.organizationRoleForm.value.isPrimaryForRole,
                notes: this.organizationRoleForm.value.notes,
                createdAt: new Date(),
                updatedAt: new Date()
            };
            this.localOrganizationRoles.set([...this.localOrganizationRoles(), newOrganizationRole]);
            this.showOrganizationRoleDialog = false;
            this.organizationRoleForm.reset();
            this.selectedOrganization = null;
        }
    }

    editOrganizationRole(item: LocalProductOrganizationRole | ProductOrganizationRoleResponseDto) {
        // TODO: Load organization by ID for editing
        this.selectedOrganization = null;
        this.organizationRoleForm.patchValue({
            roleType: item.roleType,
            isPrimaryForRole: item.isPrimaryForRole,
            notes: item.notes
        });
        this.showOrganizationRoleDialog = true;
    }

    deleteOrganizationRole(id: string) {
        if (this.isCreateMode) {
            const current = this.localOrganizationRoles();
            this.localOrganizationRoles.set(current.filter(item => item.id !== id));
        } else if (this.initialProduct?.id) {
            this.clientRecordsService.deleteProductOrganizationRole(id).pipe(
                takeUntil(this.destroy$)
            ).subscribe({
                next: () => {
                    const current = this.serverOrganizationRoles();
                    this.serverOrganizationRoles.set(current.filter(item => item.id !== id));
                },
                error: (error: any) => console.error('Error deleting organization role:', error)
            });
        }
    }

    onTestingRequirementCancel() {
        this.showTestingRequirementDialog = false;
        this.testingRequirementForm.reset();
    }

    onTestingRequirementSubmit() {
        if (this.testingRequirementForm.valid) {
            const newTestingRequirement: ProductTestingRequirementsResponseDto = {
                id: 'temp-' + Date.now(),
                productId: '',
                testingRequirements: this.testingRequirementForm.value.testingRequirements || '',
                testingMethod: this.testingRequirementForm.value.testingMethod || '',
                testingFrequency: this.testingRequirementForm.value.testingFrequency || '',
                acceptanceCriteria: this.testingRequirementForm.value.acceptanceCriteria || '',
                testingLocation: this.testingRequirementForm.value.testingLocation || '',
                testingContactId: this.testingRequirementForm.value.testingContactId || '',
                retestingRequirements: this.testingRequirementForm.value.retestingRequirements || '',
                stabilityStudyRequirements: this.testingRequirementForm.value.stabilityStudyRequirements || '',
                additionalTestingNotes: this.testingRequirementForm.value.additionalTestingNotes || '',
                createdAt: new Date(),
                updatedAt: new Date()
            };
            this.localTestingRequirements.set([...this.localTestingRequirements(), newTestingRequirement]);
            this.showTestingRequirementDialog = false;
            this.testingRequirementForm.reset();
        }
    }

    editTestingRequirement(item: ProductTestingRequirementsResponseDto) {
        this.testingRequirementForm.patchValue({
            testingRequirements: item.testingRequirements,
            testingMethod: item.testingMethod,
            testingFrequency: item.testingFrequency,
            acceptanceCriteria: item.acceptanceCriteria,
            testingLocation: item.testingLocation,
            testingContactId: item.testingContactId,
            retestingRequirements: item.retestingRequirements,
            stabilityStudyRequirements: item.stabilityStudyRequirements,
            additionalTestingNotes: item.additionalTestingNotes
        });
        this.showTestingRequirementDialog = true;
    }

    deleteTestingRequirement(id: string) {
        if (this.isCreateMode) {
            const current = this.localTestingRequirements();
            this.localTestingRequirements.set(current.filter(item => item.id !== id));
        } else if (this.initialProduct?.id) {
            this.testingRequirementsService.deleteById(id).pipe(
                takeUntil(this.destroy$)
            ).subscribe({
                next: () => {
                    const current = this.serverTestingRequirements();
                    this.serverTestingRequirements.set(current.filter(item => item.id !== id));
                },
                error: (error: any) => console.error('Error deleting testing requirement:', error)
            });
        }
    }
} 