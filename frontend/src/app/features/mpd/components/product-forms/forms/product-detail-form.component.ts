import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { Subject, takeUntil } from 'rxjs';
import { ProductResponseDto, CreateProductRequestDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { ProductTestingRequirementsResponseDto } from '@/app/core/services/product-testing-requirements.service';
import { ProductOrganizationRolesComponent } from '../sections/product-organization-roles.component';
import { ProductTestingRequirementsComponent } from '../sections/product-testing-requirements.component';
import { ProductFormService, ProductValidationService, LocalProductOrganizationRole, ProductFormData } from '../shared';

@Component({
    selector: 'qc-product-detail-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        DropdownModule,
        InputNumberModule,
        TextareaModule,
        ButtonModule,
        ProductOrganizationRolesComponent,
        ProductTestingRequirementsComponent,
    ],
    providers: [ProductFormService, ProductValidationService],
    template: `
        <form [formGroup]="form" class="space-y-8">
            <!-- Basic Information Section -->
            <div class="bg-white p-6 rounded-lg border border-gray-200">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">Basic Information</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block mb-2">Product Name *</label>
                        <input
                            pInputText
                            formControlName="productName"
                            placeholder="Enter product name"
                            class="w-full"
                            [class.border-rose-500]="validationService.hasFieldErrorByName(form, 'productName')"
                        />
                        <div
                            *ngIf="validationService.hasFieldErrorByName(form, 'productName')"
                            class="text-rose-500 text-sm mt-1"
                        >
                            {{ validationService.getFieldErrorByName(form, 'productName') }}
                        </div>
                    </div>

                    <div>
                        <label class="block mb-2">Alternate Name</label>
                        <input
                            pInputText
                            formControlName="alternateName"
                            placeholder="Research code or alternate name"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Client Product Number</label>
                        <input
                            pInputText
                            formControlName="clientProductNumber"
                            placeholder="Internal product number"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Size</label>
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
                                [options]="formService.sizeUnitOptions"
                                optionLabel="label"
                                optionValue="value"
                                placeholder="Unit"
                                styleClass="flex-1"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="block mb-2">Dosage Form</label>
                        <p-dropdown
                            formControlName="dosageForm"
                            [options]="formService.dosageFormOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select dosage form"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Schedule</label>
                        <p-dropdown
                            formControlName="schedule"
                            [options]="formService.scheduleOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select schedule"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">DIN</label>
                        <input
                            pInputText
                            formControlName="din"
                            placeholder="Drug Identification Number"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">NPN</label>
                        <input pInputText formControlName="npn" placeholder="Natural Product Number" class="w-full" />
                    </div>

                    <div class="md:col-span-2">
                        <label class="block mb-2">Active Ingredients</label>
                        <textarea
                            pInputTextarea
                            formControlName="activeIngredients"
                            placeholder="List of active ingredients and strengths"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div>
                        <label class="block mb-2">Shelf Life (Months)</label>
                        <p-inputNumber
                            formControlName="shelfLifeMonths"
                            placeholder="Shelf life in months"
                            [showButtons]="false"
                            [min]="0"
                            class="w-full"
                        />
                    </div>

                    <div>
                        <label class="block mb-2">Discontinuation Status</label>
                        <p-dropdown
                            formControlName="discontinuationStatus"
                            [options]="formService.discontinuationStatusOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select status"
                            class="w-full"
                        />
                    </div>

                    <div class="md:col-span-2">
                        <label class="block mb-2">Storage Conditions</label>
                        <textarea
                            pInputTextarea
                            formControlName="labelledStorageConditions"
                            placeholder="Storage conditions as per label"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block mb-2">Approval/Launch Notes</label>
                        <textarea
                            pInputTextarea
                            formControlName="approvalLaunchNotes"
                            placeholder="Health Canada approval and launch information"
                            rows="2"
                            class="w-full"
                        ></textarea>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block mb-2">Discontinuation Notes</label>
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
            <qc-product-organization-roles
                [productId]="productId"
                [isCreateMode]="isCreateMode"
                [localRoles]="formData().localOrganizationRoles"
                [serverRoles]="formData().serverOrganizationRoles"
                [loading]="loading"
                (localRoleAdded)="onLocalRoleAdded($event)"
                (localRoleRemoved)="onLocalRoleRemoved($event)"
                (serverRoleAdded)="onServerRoleAdded($event)"
                (serverRoleRemoved)="onServerRoleRemoved($event)"
            />

            <!-- Testing Requirements Section -->
            <qc-product-testing-requirements
                [productId]="productId"
                [isCreateMode]="isCreateMode"
                [localRequirements]="formData().localTestingRequirements"
                [serverRequirements]="formData().serverTestingRequirements"
                [loading]="loading"
                (localRequirementAdded)="onLocalRequirementAdded($event)"
                (localRequirementRemoved)="onLocalRequirementRemoved($event)"
                (serverRequirementRemoved)="onServerRequirementRemoved($event)"
            />
        </form>
    `,
})
export class ProductDetailFormComponent implements OnInit, OnDestroy {
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() loading: boolean = false;

    @Output() formSubmit = new EventEmitter<CreateProductRequestDto>();
    @Output() validationChange = new EventEmitter<boolean>();

    protected formService = inject(ProductFormService);
    protected validationService = inject(ProductValidationService);
    private destroy$ = new Subject<void>();

    form!: FormGroup;
    formData = signal<ProductFormData>(this.formService.initializeFormData());

    get productId(): string | null {
        return this.initialProduct?.id || null;
    }

    ngOnInit() {
        this.initializeForm();

        if (this.initialProduct) {
            this.form.patchValue(this.initialProduct);

            if (!this.isCreateMode && this.initialProduct.id) {
                this.loadProductData();
            }
        }

        // Watch form validity changes
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.form.valid);
        });
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.form = this.formService.createFullProductForm();
    }

    private loadProductData() {
        if (!this.initialProduct?.id) return;

        this.formService
            .loadProductData(this.initialProduct.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (data) => {
                    this.formData.update((current) => ({
                        ...current,
                        serverOrganizationRoles: data.organizationRoles,
                        serverTestingRequirements: data.testingRequirements,
                    }));
                },
                error: (error) => {
                    console.error('Error loading product data:', error);
                },
            });
    }

    // Organization roles event handlers
    onLocalRoleAdded(role: LocalProductOrganizationRole): void {
        this.formData.update((current) => ({
            ...current,
            localOrganizationRoles: [...current.localOrganizationRoles, role],
        }));
    }

    onLocalRoleRemoved(roleId: string): void {
        this.formData.update((current) => ({
            ...current,
            localOrganizationRoles: current.localOrganizationRoles.filter((r) => r.id !== roleId),
        }));
    }

    onServerRoleAdded(role: ProductOrganizationRoleResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverOrganizationRoles: [...current.serverOrganizationRoles, role],
        }));
    }

    onServerRoleRemoved(roleId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverOrganizationRoles: current.serverOrganizationRoles.filter((r) => r.id !== roleId),
        }));
    }

    // Testing requirements event handlers
    onLocalRequirementAdded(requirement: ProductTestingRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            localTestingRequirements: [...current.localTestingRequirements, requirement],
        }));
    }

    onLocalRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            localTestingRequirements: current.localTestingRequirements.filter((r) => r.id !== requirementId),
        }));
    }

    onServerRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: current.serverTestingRequirements.filter((r) => r.id !== requirementId),
        }));
    }

    // Public methods for parent components
    getFormValue(): CreateProductRequestDto {
        return this.form.value;
    }

    getFormData(): ProductFormData {
        return this.formData();
    }

    isValid(): boolean {
        return this.form.valid;
    }

    markAsTouched(): void {
        this.validationService.markAllFieldsAsTouched(this.form);
    }

    resetForm(): void {
        this.form.reset();
        this.formData.set(this.formService.initializeFormData());
    }
}
