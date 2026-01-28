import { Component, OnInit, AfterViewInit, ViewChild, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { DialogService } from 'primeng/dynamicdialog';
import { ProductService } from '@/app/core/services/product.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';
import { ProductResponseDto, CreateProductRequestDto } from '@qc/shared/dto';
import { HeaderComponent } from '@/app/shared/components';
import { ProductFormComponent, ProductFormMode } from '../product-forms';
import {
    ProductVersionUpgradeDialogComponent,
    ProductVersionUpgradeDialogResult,
} from '../product-version-upgrade-dialog.component';

@Component({
    selector: 'qc-product-edit',
    standalone: true,
    imports: [CommonModule, RouterLink, ButtonModule, ToastModule, HeaderComponent, ProductFormComponent],
    providers: [MessageService, DialogService],
    template: `
        <qc-header [title]="getHeaderTitle()" [fixed]="true">
            <div class="flex gap-4">
                <p-button
                    type="button"
                    (click)="saveProduct()"
                    [disabled]="!canSave() || isSaving()"
                    [loading]="isSaving()"
                    severity="success"
                >
                    {{ isCreateMode() ? 'Create & Continue Editing' : 'Save Changes' }}
                </p-button>
                <p-button [routerLink]="getCancelRoute()" variant="outlined" severity="secondary"> Cancel </p-button>
            </div>
        </qc-header>

        <div class="p-10 pt-35">
            <qc-product-form
                #productForm
                [mode]="ProductFormMode.FULL_FORM"
                [initialProduct]="product()"
                [clientRecordId]="clientRecordId()"
                [isCreateMode]="isCreateMode()"
                [deferSave]="!isCreateMode()"
                (formSubmit)="onFormSubmit($event)"
                (validationChange)="onValidationChange($event)"
                (productUpdated)="onProductUpdated($event)"
            />
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class ProductEditComponent implements OnInit, AfterViewInit {
    @ViewChild('productForm') productFormComponent!: ProductFormComponent;

    private productService = inject(ProductService);
    private clientRecordsService = inject(ClientRecordsService);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private messageService = inject(MessageService);
    private dialogService = inject(DialogService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    product = signal<ProductResponseDto | null>(null);
    productId = signal<string>('');
    clientRecordId = signal<string | null>(null);
    isCreateMode = signal<boolean>(false);
    isSaving = signal<boolean>(false);
    isFormValid = signal<boolean>(false);
    organizationRoles = signal<any[]>([]);
    testingRequirements = signal<any[]>([]);

    readonly ProductFormMode = ProductFormMode;

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id && id !== 'new') {
                this.productId.set(id);
                this.loadClientRecordId(id);
                this.isCreateMode.set(false);
                this.loadProduct(id);
                this.loadOrganizationRoles(id);
                this.loadTestingRequirements(id);
            } else {
                this.isCreateMode.set(true);
            }
        });
    }

    private loadClientRecordId(productId: string): void {
        this.clientRecordsService.getClientRecordsByProductId(productId).subscribe({
            next: (records) => {
                const first = Array.isArray(records) && records.length > 0 ? records[0] : null;
                this.clientRecordId.set(first?.id || null);
            },
            error: (error) => {
                console.error('Error loading client record for product:', error);
                this.clientRecordId.set(null);
            },
        });
    }

    ngAfterViewInit(): void {
        // Set data that may have been loaded before the form component was ready
        if (this.productFormComponent) {
            if (this.organizationRoles().length > 0) {
                this.productFormComponent.setServerOrganizationRoles(this.organizationRoles());
            }
            if (this.testingRequirements().length > 0) {
                this.productFormComponent.setServerTestingRequirements(this.testingRequirements());
            }
        }
    }

    private loadOrganizationRoles(productId: string): void {
        this.clientRecordsService.getProductOrganizationRoles(productId).subscribe({
            next: (roles) => {
                this.organizationRoles.set(roles);
                if (this.productFormComponent) {
                    this.productFormComponent.setServerOrganizationRoles(roles);
                }
            },
            error: (error) => {
                console.error('Error loading organization roles:', error);
            },
        });
    }

    private loadTestingRequirements(productId: string): void {
        this.testingRequirementsService.getByProductId(productId).subscribe({
            next: (requirements) => {
                this.testingRequirements.set(requirements);
                if (this.productFormComponent) {
                    this.productFormComponent.setServerTestingRequirements(requirements);
                }
            },
            error: (error) => {
                console.error('Error loading testing requirements:', error);
            },
        });
    }

    private loadProduct(id: string): void {
        this.productService.getProduct(id).subscribe({
            next: (product) => {
                this.product.set(product);
            },
            error: (error) => {
                console.error('Error loading product:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load product',
                });
                this.router.navigate(['/mpd/products']);
            },
        });
    }

    onFormSubmit(formData: CreateProductRequestDto): void {
        this.isSaving.set(true);

        if (this.isCreateMode()) {
            this.createProduct(formData);
        } else {
            this.updateProduct(formData);
        }
    }

    private createProduct(formData: CreateProductRequestDto): void {
        this.productService.createProduct(formData).subscribe({
            next: (product) => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Product created successfully',
                });

                if (this.productFormComponent) {
                    const saveLocalData = this.productFormComponent.saveLocalDataForProduct(product.id);
                    if (saveLocalData) {
                        saveLocalData
                            .then(() => {
                                this.router.navigate(['/mpd/products', product.id, 'edit']);
                            })
                            .catch((error: any) => {
                                console.error('Error saving related data:', error);
                                this.router.navigate(['/mpd/products', product.id, 'edit']);
                            });
                    } else {
                        this.router.navigate(['/mpd/products', product.id, 'edit']);
                    }
                } else {
                    this.router.navigate(['/mpd/products', product.id, 'edit']);
                }
            },
            error: (error) => {
                console.error('Error creating product:', error);

                // Pass the error to the form component for detailed field-level error handling
                if (this.productFormComponent?.detailFormComponent) {
                    this.productFormComponent.detailFormComponent.handleServerError(error);
                } else {
                    // Fallback to generic toast if form component is not available
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to create product',
                    });
                }

                this.isSaving.set(false);
            },
        });
    }

    private updateProduct(formData: CreateProductRequestDto): void {
        const currentProduct = this.product();
        if (!currentProduct) {
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Product not found',
            });
            this.isSaving.set(false);
            return;
        }

        // Show version upgrade dialog
        const ref = this.dialogService.open(ProductVersionUpgradeDialogComponent, {
            header: 'Version Upgrade',
            width: '700px',
            data: {
                productName: currentProduct.productName,
                currentVersion: `${currentProduct.versionMajor}.${currentProduct.versionMinor}`,
                versionMajor: currentProduct.versionMajor,
                versionMinor: currentProduct.versionMinor,
            },
        });

        ref.onClose.subscribe((result: ProductVersionUpgradeDialogResult) => {
            if (result && !result.cancelled) {
                this.performProductUpdate(formData, result);
            } else {
                this.isSaving.set(false);
            }
        });
    }

    private performProductUpdate(
        formData: CreateProductRequestDto,
        versionConfig: ProductVersionUpgradeDialogResult,
    ): void {
        const detailForm = this.productFormComponent?.detailFormComponent;
        const draftData = detailForm?.getFormData();

        const updateData: any = {
            ...formData,
            organizationRoles: draftData?.localOrganizationRoles || [],
            testingRequirements: draftData?.localTestingRequirements || [],
            sampleRequirements: draftData?.localSampleRequirements || [],
            specifications: draftData?.localSpecifications || [],
            packagingComponents: draftData?.localPackagingComponents || [],
            batchRecords: draftData?.localBatchRecords || [],
            deviations: draftData?.localDeviations || [],
            changeControlForms: draftData?.localChangeControlForms || [],
            preservatives: draftData?.localPreservatives || [],
            processValidations: draftData?.localProcessValidations || [],
            approvedCarriers: draftData?.localApprovedCarriers || [],
        };

        if (versionConfig.targetVersion) {
            updateData.targetVersionMajor = versionConfig.targetVersion.major;
            updateData.targetVersionMinor = versionConfig.targetVersion.minor;
        }

        if (versionConfig.comment) {
            updateData.comment = versionConfig.comment;
        }


        this.productService.bulkUpdateProduct(this.productId(), updateData).subscribe({
            next: (product) => {
                const versionMessage = versionConfig.targetVersion
                    ? ` Version upgraded to ${versionConfig.targetVersion.major}.${versionConfig.targetVersion.minor}`
                    : '';
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: `Product updated successfully.${versionMessage}`
                });
                this.router.navigate(['/mpd/products', this.productId()]);
            },
            error: (error) => {
                console.error('Error updating product:', error);

                // Pass the error to the form component for detailed field-level error handling
                if (this.productFormComponent?.detailFormComponent) {
                    this.productFormComponent.detailFormComponent.handleServerError(error);
                } else {
                    // Fallback to generic toast if form component is not available
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to update product',
                    });
                }

                this.isSaving.set(false);
            },
        });
    }

    onProductUpdated(product: ProductResponseDto): void {
        this.product.set(product);
        this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Product updated successfully',
        });
        this.router.navigate(['/mpd/products', product.id]);
    }

    onValidationChange(isValid: boolean): void {
        this.isFormValid.set(isValid);
    }

    saveProduct(): void {
        if (this.productFormComponent?.detailFormComponent) {
            const productData = this.productFormComponent.detailFormComponent.getFormValue();
            this.onFormSubmit(productData);
        }
    }

    canSave(): boolean {
        const liveValid = this.productFormComponent?.detailFormComponent?.isValid?.();
        const isValid = liveValid ?? this.isFormValid();
        return isValid && !this.isSaving();
    }

    getHeaderTitle(): string {
        if (this.isCreateMode()) {
            return 'Create New Product';
        }
        const productName = this.product()?.productName;
        return productName ? `Edit Product: ${productName}` : 'Edit Product';
    }

    getCancelRoute(): string[] {
        if (this.isCreateMode()) {
            return ['/mpd/products'];
        }
        return ['/mpd/products', this.productId()];
    }
}
