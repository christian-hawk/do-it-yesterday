import { Component, OnInit, AfterViewInit, ViewChild, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ProductService } from '@/app/core/services/product.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';
import { ProductResponseDto, CreateProductRequestDto } from '@qc/shared/dto';
import { HeaderComponent } from '@/app/shared/components';
import { ProductFormComponent, ProductFormMode } from '../product-forms';

@Component({
    selector: 'qc-product-edit',
    standalone: true,
    imports: [CommonModule, RouterLink, ButtonModule, ToastModule, HeaderComponent, ProductFormComponent],
    providers: [MessageService],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <p-button [routerLink]="getCancelRoute()" variant="outlined" severity="secondary"> Cancel </p-button>
            </div>
        </qc-header>

        <div class="p-10">
            <div class="max-w-6xl mx-auto">
                <qc-product-form
                    #productForm
                    [mode]="ProductFormMode.FULL_FORM"
                    [initialProduct]="product()"
                    [isCreateMode]="isCreateMode()"
                    (formSubmit)="onFormSubmit($event)"
                    (validationChange)="onValidationChange($event)"
                    (productUpdated)="onProductUpdated($event)"
                />
            </div>
        </div>

        <p-toast />
    `,
})
export class ProductEditComponent implements OnInit, AfterViewInit {
    @ViewChild('productForm') productFormComponent!: ProductFormComponent;

    private productService = inject(ProductService);
    private clientRecordsService = inject(ClientRecordsService);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private messageService = inject(MessageService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    product = signal<ProductResponseDto | null>(null);
    productId = signal<string>('');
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
                this.isCreateMode.set(false);
                this.loadProduct(id);
            } else {
                this.isCreateMode.set(true);
            }
        });
    }

    ngAfterViewInit(): void {
        // Load related data after the view is initialized
        const id = this.productId();
        if (id && !this.isCreateMode()) {
            this.loadOrganizationRoles(id);
            this.loadTestingRequirements(id);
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
                                this.router.navigate(['/mpd/products', product.id]);
                            })
                            .catch((error: any) => {
                                console.error('Error saving related data:', error);
                                this.router.navigate(['/mpd/products', product.id]);
                            });
                    } else {
                        this.router.navigate(['/mpd/products', product.id]);
                    }
                } else {
                    this.router.navigate(['/mpd/products', product.id]);
                }
            },
            error: (error) => {
                console.error('Error creating product:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to create product',
                });
                this.isSaving.set(false);
            },
        });
    }

    private updateProduct(formData: CreateProductRequestDto): void {
        this.productService.updateProduct(this.productId(), formData).subscribe({
            next: (product) => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Product updated successfully',
                });
                this.router.navigate(['/mpd/products', this.productId()]);
            },
            error: (error) => {
                console.error('Error updating product:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to update product',
                });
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
