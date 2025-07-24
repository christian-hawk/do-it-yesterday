import {
    Component,
    OnInit,
    OnDestroy,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    signal,
    inject,
    computed,
    ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { DropdownModule } from 'primeng/dropdown';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { Subject, takeUntil } from 'rxjs';
import { ProductResponseDto, CreateProductRequestDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { ProductService } from '@/app/core/services/product.service';
import { ProductTestingRequirementsResponseDto } from '@/app/core/services/product-testing-requirements.service';
import { ProductOrganizationRolesComponent } from '../sections/product-organization-roles.component';
import { ProductTestingRequirementsComponent } from '../sections/product-testing-requirements.component';
import { ProductSpecificationsComponent } from '../sections/product-specifications.component';
import { ProductPackagingComponentsComponent } from '../sections/product-packaging-components.component';
import { ProductFormService } from '../shared/services/product-form.service';
import { ProductValidationService } from '../shared/services/product-validation.service';
import { LocalProductOrganizationRole, ProductFormData } from '../shared/interfaces';

@Component({
    selector: 'qc-product-detail-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        InputNumberModule,
        DropdownModule,
        TextareaModule,
        ButtonModule,
        ProductOrganizationRolesComponent,
        ProductTestingRequirementsComponent,
        ProductSpecificationsComponent,
        ProductPackagingComponentsComponent,
    ],
    providers: [ProductFormService, ProductValidationService],
    template: `
        <form [formGroup]="form" class="space-y-6">
            <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6 border-b border-gray-200">
                    <h3 class="text-2xl font-semibold">Basic Information</h3>
                    <p class="opacity-40">Enter the details about the product</p>
                </div>
                <div class="p-6">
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
                        <ng-container *ngIf="!basicMode">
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
                                <input
                                    pInputText
                                    formControlName="npn"
                                    placeholder="Natural Product Number"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">UPC/GTIN</label>
                                <input
                                    pInputText
                                    formControlName="upcGtin"
                                    placeholder="Universal Product Code"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Size</label>
                                <p-inputNumber
                                    formControlName="size"
                                    placeholder="Product size"
                                    [showButtons]="false"
                                    [min]="0"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Size Unit</label>
                                <p-dropdown
                                    formControlName="sizeUnit"
                                    [options]="formService.sizeUnitOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    [showClear]="true"
                                    class="w-full"
                                />
                            </div>

                            <div>
                                <label class="block mb-2">Dosage Form</label>
                                <p-dropdown
                                    formControlName="dosageForm"
                                    [options]="formService.dosageFormOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    [showClear]="true"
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
                                    [showClear]="true"
                                    class="w-full"
                                />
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
                                    [showClear]="true"
                                    class="w-full"
                                />
                            </div>

                            <div class="md:col-span-2">
                                <label class="block mb-2">Active Ingredients</label>
                                <textarea
                                    pInputTextarea
                                    formControlName="activeIngredients"
                                    placeholder="List of active ingredients"
                                    rows="2"
                                    class="w-full"
                                ></textarea>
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
                        </ng-container>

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
            </div>

            <div *ngIf="basicMode" class="flex justify-end gap-2 mt-6">
                <p-button severity="secondary" variant="outlined" (click)="onCancel()" label="Cancel" size="small" />
                <p-button
                    severity="primary"
                    (click)="onSave()"
                    [label]="isCreateMode ? 'Create Product' : 'Save Changes'"
                    size="small"
                    [disabled]="!form.valid || isSaving()"
                    [loading]="isSaving()"
                />
            </div>

            <ng-container *ngIf="!basicMode && !isCreateMode">
                <div class="space-y-6">
                    <div>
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
                    </div>
                    <div>
                        <qc-product-testing-requirements
                            [productId]="productId"
                            [isCreateMode]="isCreateMode"
                            [localRequirements]="formData().localTestingRequirements"
                            [serverRequirements]="formData().serverTestingRequirements"
                            [loading]="loading"
                            (localRequirementAdded)="onLocalRequirementAdded($event)"
                            (localRequirementRemoved)="onLocalRequirementRemoved($event)"
                            (serverRequirementAdded)="onServerRequirementAdded($event)"
                            (serverRequirementUpdated)="onServerRequirementUpdated($event)"
                            (serverRequirementRemoved)="onServerRequirementRemoved($event)"
                        />
                    </div>
                    <div>
                        <qc-product-specifications [productId]="productId!" [readonly]="false" />
                    </div>
                    <div>
                        <qc-product-packaging-components [productId]="productId!" [readonly]="false" />
                    </div>
                </div>
            </ng-container>
        </form>
    `,
})
export class ProductDetailFormComponent implements OnInit, OnDestroy, OnChanges {
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() basicMode: boolean = false;
    @Input() loading: boolean = false;

    @Output() formSubmit = new EventEmitter<CreateProductRequestDto>();
    @Output() validationChange = new EventEmitter<boolean>();
    @Output() productUpdated = new EventEmitter<ProductResponseDto>();
    @Output() productCreated = new EventEmitter<ProductResponseDto>();
    @Output() cancelled = new EventEmitter<void>();

    protected formService = inject(ProductFormService);
    protected validationService = inject(ProductValidationService);
    private productService = inject(ProductService);
    private destroy$ = new Subject<void>();
    private cdr = inject(ChangeDetectorRef);

    form!: FormGroup;
    formData = signal<ProductFormData>(this.formService.initializeFormData());
    saving = signal(false);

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

        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.form.valid);
        });
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['initialProduct'] && this.initialProduct) {
            this.form.patchValue(this.initialProduct);

            if (!this.isCreateMode && this.initialProduct.id) {
                this.loadProductData();
            }
        }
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
        this.cdr.detectChanges();
    }

    onServerRoleRemoved(roleId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverOrganizationRoles: current.serverOrganizationRoles.filter((r) => r.id !== roleId),
        }));
    }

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

    onServerRequirementAdded(requirement: ProductTestingRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: [...current.serverTestingRequirements, requirement],
        }));
        this.cdr.detectChanges();
    }

    onServerRequirementUpdated(updatedRequirement: ProductTestingRequirementsResponseDto): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: current.serverTestingRequirements.map((r) =>
                r.id === updatedRequirement.id ? updatedRequirement : r,
            ),
        }));
        this.cdr.detectChanges();
    }

    onServerRequirementRemoved(requirementId: string): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: current.serverTestingRequirements.filter((r) => r.id !== requirementId),
        }));
    }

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

    onSave(): void {
        if (this.form.valid) {
            if (this.basicMode) {
                this.saving.set(true);
                const formData = this.form.value as CreateProductRequestDto;

                if (this.isCreateMode) {
                    this.productService
                        .createProduct(formData)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: (product) => {
                                this.saving.set(false);
                                this.productCreated.emit(product);
                            },
                            error: (error) => {
                                this.saving.set(false);
                                console.error('Error creating product:', error);
                            },
                        });
                } else {
                    const productId = this.initialProduct?.id;
                    if (productId) {
                        this.productService
                            .updateProduct(productId, formData)
                            .pipe(takeUntil(this.destroy$))
                            .subscribe({
                                next: (product) => {
                                    this.saving.set(false);
                                    this.productUpdated.emit(product);
                                },
                                error: (error) => {
                                    this.saving.set(false);
                                    console.error('Error updating product:', error);
                                },
                            });
                    }
                }
            } else {
                this.formSubmit.emit(this.form.value);
            }
        }
    }

    onCancel(): void {
        this.cancelled.emit();
    }

    isSaving(): boolean {
        return this.saving();
    }

    setServerTestingRequirements(requirements: ProductTestingRequirementsResponseDto[]): void {
        this.formData.update((current) => ({
            ...current,
            serverTestingRequirements: requirements,
        }));
    }

    setServerOrganizationRoles(roles: ProductOrganizationRoleResponseDto[]): void {
        this.formData.update((current) => ({
            ...current,
            serverOrganizationRoles: roles,
        }));
    }
}
