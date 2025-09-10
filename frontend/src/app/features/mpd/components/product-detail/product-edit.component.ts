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
import { ProductCreationModeService } from './product-creation-mode.service';
import { CreationMode } from './product-creation-mode.service';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
    selector: 'qc-product-edit',
    standalone: true,
    imports: [CommonModule, RouterLink, ButtonModule, ToastModule, HeaderComponent, ProductFormComponent],
    providers: [MessageService],
    template: `
        <qc-header [title]="getHeaderTitle()" [fixed]="true" *ngIf="creationMode() === 'manual'">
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

        <div *ngIf="creationMode() === 'not_selected'" class="p-10">
            <div class="max-w-4xl mx-auto mt-30">
                <div class="text-center mb-12">
                    <h1 class="text-3xl font-bold text-gray-900 mb-4">Create Product</h1>
                    <p class="text-lg opacity-50">Choose how you would like to create the product</p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div
                        class="bg-white rounded-xl border border-gray-200 shadow-qc hover:border-lime-300 hover:shadow-xl transition-all duration-300 cursor-pointer group"
                        (click)="selectCreationMode('ai_assisted')"
                    >
                        <div class="p-8 text-center">
                            <div
                                class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-200 transition-colors"
                            >
                                <span class="material-symbols-outlined w-8 h-8 text-blue-600"> cloud_download </span>
                            </div>
                            <h3 class="text-xl font-semibold text-gray-800 mb-4">Import Product from PDF</h3>
                            <p class="text-gray-600 mb-6">
                                Upload an existing Product PDF and automatically extract the data using AI
                            </p>
                            <div class="bg-gray-50 rounded-lg p-4">
                                <div class=" text-gray-700">
                                    <div class="flex items-center gap-2 mb-2">
                                        <span class="material-symbols-outlined w-4 h-4 text-green-500"> check </span>
                                        <span>AI-powered data extraction</span>
                                    </div>
                                    <div class="flex items-center gap-2 mb-2">
                                        <span class="material-symbols-outlined w-4 h-4 text-green-500"> check </span>
                                        <span>Supports QR-043-5 format</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <span class="material-symbols-outlined w-4 h-4 text-green-500"> check </span>
                                        <span>Faster setup process</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div
                        class="bg-white rounded-xl border border-gray-200 shadow-qc hover:border-lime-300 hover:shadow-xl transition-all duration-300 cursor-pointer group"
                        (click)="selectCreationMode('manual')"
                    >
                        <div class="p-8 text-center">
                            <div
                                class="w-16 h-16 bg-lime-100 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-lime-200 transition-colors"
                            >
                                <span class="material-symbols-outlined w-8 h-8 text-lime-600"> edit </span>
                            </div>
                            <h3 class="text-xl font-semibold text-gray-800 mb-4">Fill in Product Manually</h3>
                            <p class="text-gray-600 mb-6">
                                Create a new Product from scratch using our comprehensive form interface
                            </p>
                            <div class="bg-gray-50 rounded-lg p-4">
                                <div class=" text-gray-700">
                                    <div class="flex items-center gap-2 mb-2">
                                        <span class="material-symbols-outlined w-4 h-4 text-green-500"> check </span>
                                        <span>Step-by-step guidance</span>
                                    </div>
                                    <div class="flex items-center gap-2 mb-2">
                                        <span class="material-symbols-outlined w-4 h-4 text-green-500"> check </span>
                                        <span>Dynamic section building</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <span class="material-symbols-outlined w-4 h-4 text-green-500"> check </span>
                                        <span>Complete control over data</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="text-center mt-20">
                    <button type="button" class="cursor-pointer opacity-50" (click)="cancel()">Cancel</button>
                </div>
            </div>
        </div>

        <div class="p-10 pt-35" *ngIf="creationMode() === 'manual'">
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

        <div *ngIf="creationMode() === 'ai_assisted'" class="p-8">
            <div class="bg-white rounded-lg shadow-lg p-8 max-w-4xl mx-auto">
                <h3 class="text-xl font-semibold mb-4">AI-Assisted Creation</h3>
                <p class="text-gray-600 mb-6">Upload a Product PDF to automatically extract data using AI.</p>

                <div class="mb-6">
                    <input
                        #fileInput
                        type="file"
                        accept=".pdf"
                        (change)="onFileSelected($event)"
                        style="display: none"
                    />
                    <button type="button" (click)="fileInput.click()" class="p-button">Choose PDF</button>

                    <div *ngIf="selectedFile" class="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                        <div class="flex items-center justify-between">
                            <div class="flex items-center">
                                <span class="material-symbols-outlined text-green-600 mr-2">description</span>
                                <span class="text-sm font-medium text-green-800">{{ selectedFile.name }}</span>
                                <span class="text-xs text-green-600 ml-2"
                                    >({{ formatFileSize(selectedFile.size) }})</span
                                >
                            </div>
                            <button type="button" (click)="removeFile()" class="text-red-500 hover:text-red-700">
                                <span class="material-symbols-outlined">close</span>
                            </button>
                        </div>
                    </div>

                    <div *ngIf="uploadProgress > 0 && uploadProgress < 100" class="mt-4">
                        <div class="bg-gray-200 rounded-full h-2">
                            <div
                                class="bg-lime-500 h-2 rounded-full transition-all duration-300"
                                [style.width.%]="uploadProgress"
                            ></div>
                        </div>
                        <p class="text-sm text-gray-600 mt-2">Uploading... {{ uploadProgress }}%</p>
                    </div>

                    <div class="mt-4 flex gap-3">
                        <button
                            type="button"
                            (click)="uploadFile()"
                            [disabled]="!selectedFile || isUploading"
                            class="p-button"
                        >
                            <span *ngIf="isUploading">Uploading...</span>
                            <span *ngIf="!isUploading">Upload PDF</span>
                        </button>
                        <button
                            type="button"
                            (click)="removeFile()"
                            *ngIf="selectedFile"
                            class="p-button p-button-secondary"
                        >
                            Cancel
                        </button>
                    </div>
                </div>

                <div class="flex gap-4">
                    <button
                        type="button"
                        class="bg-lime-500 hover:bg-lime-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                        (click)="selectCreationMode('manual')"
                    >
                        Switch to Manual Creation
                    </button>
                </div>
            </div>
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
    private route = inject(ActivatedRoute);
    private router = inject(Router);
    private creationModeService = inject(ProductCreationModeService);
    private http = inject(HttpClient);
    private destroy$ = new Subject<void>();

    product = signal<ProductResponseDto | null>(null);
    productId = signal<string>('');
    isCreateMode = signal<boolean>(false);
    isSaving = signal<boolean>(false);
    isFormValid = signal<boolean>(false);
    organizationRoles = signal<any[]>([]);
    testingRequirements = signal<any[]>([]);
    creationMode = this.creationModeService.creationMode;

    // File upload properties
    selectedFile: File | null = null;
    isUploading = false;
    uploadProgress = 0;

    readonly ProductFormMode = ProductFormMode;

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id && id !== 'new') {
                this.productId.set(id);
                this.isCreateMode.set(false);
                this.loadProduct(id);
                this.loadOrganizationRoles(id);
                this.loadTestingRequirements(id);
            } else {
                this.isCreateMode.set(true);
                this.creationModeService.resetCreationMode();
            }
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
        return this.isFormValid() && !this.isSaving();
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

    selectCreationMode(mode: CreationMode): void {
        this.creationModeService.selectCreationMode(mode);
    }

    cancel(): void {
        this.router.navigate(this.getCancelRoute());
    }

    onFileSelected(event: any): void {
        const file = event.target.files[0];
        if (file) {
            if (file.type !== 'application/pdf') {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Invalid File Type',
                    detail: 'Please select a PDF file.',
                    life: 5000,
                });
                return;
            }

            if (file.size > 10 * 1024 * 1024) {
                // 10MB
                this.messageService.add({
                    severity: 'error',
                    summary: 'File Too Large',
                    detail: 'File size must be less than 10MB.',
                    life: 5000,
                });
                return;
            }

            this.selectedFile = file;
        }
    }

    removeFile(): void {
        this.selectedFile = null;
        this.uploadProgress = 0;
        this.isUploading = false;
    }

    formatFileSize(bytes: number): string {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    uploadFile(): void {
        if (!this.selectedFile) return;

        this.isUploading = true;
        this.uploadProgress = 0;

        try {
            const formData = new FormData();
            formData.append('pdfFile', this.selectedFile);

            this.http
                .post(`${APP_CONFIG.apiUrl}/products/upload-pdf`, formData, {
                    reportProgress: true,
                    observe: 'events',
                })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (event) => {
                        if (event.type === HttpEventType.UploadProgress) {
                            this.uploadProgress = Math.round((100 * event.loaded) / (event.total || 1));
                        } else if (event.type === HttpEventType.Response) {
                            const result = event.body as any;
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Upload Successful',
                                detail: result.message || 'PDF uploaded successfully. Processing with AI...',
                                life: 3000,
                            });

                            // TODO: Process the uploaded PDF and extract data
                            // For now, just show a message that this feature is coming soon
                            setTimeout(() => {
                                this.messageService.add({
                                    severity: 'info',
                                    summary: 'AI Processing',
                                    detail: 'AI processing is coming soon. Please use manual creation for now.',
                                    life: 5000,
                                });
                            }, 2000);
                        }
                    },
                    error: (error) => {
                        console.error('Upload error:', error);
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Upload Failed',
                            detail: error.error?.message || 'Failed to upload PDF. Please try again.',
                            life: 5000,
                        });
                        this.isUploading = false;
                        this.uploadProgress = 0;
                    },
                    complete: () => {
                        this.isUploading = false;
                        this.uploadProgress = 0;
                    },
                });
        } catch (error) {
            console.error('Upload error:', error);
            this.messageService.add({
                severity: 'error',
                summary: 'Upload Failed',
                detail: 'Failed to upload PDF. Please try again.',
                life: 5000,
            });
            this.isUploading = false;
            this.uploadProgress = 0;
        }
    }
}
