import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { Subject, takeUntil } from 'rxjs';
import { ProductResponseDto, CreateProductRequestDto } from '@qc/shared/dto';
import { ProductService } from '@/app/core/services/product.service';
import { ProductCurrentMode } from '../shared/interfaces';

@Component({
    selector: 'qc-product-basic-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, TextareaModule, ButtonModule],
    template: `
        <form [formGroup]="form" class="space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label class="block mb-2">
                        Product Name
                        <span class="text-red-500">*</span>
                    </label>
                    <input
                        pInputText
                        formControlName="productName"
                        placeholder="Enter product name"
                        class="w-full"
                        [class.border-rose-500]="hasFieldError('productName')"
                    />
                    <div *ngIf="hasFieldError('productName')" class="text-rose-500 text-sm mt-1">
                        {{ getFieldError('productName') }}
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

            <div class="flex justify-end gap-2 mt-6">
                <p-button severity="secondary" variant="outlined" (click)="onCancel()" label="Cancel" size="small" />
                <p-button
                    severity="primary"
                    (click)="onSave()"
                    [label]="isEditMode ? 'Save Changes' : 'Create Product'"
                    size="small"
                    [disabled]="!form.valid || isSaving()"
                    [loading]="isSaving()"
                />
            </div>
        </form>
    `,
})
export class ProductBasicFormComponent implements OnInit, OnDestroy {
    @Input() initialProduct: ProductResponseDto | null = null;
    @Input() isEditMode: boolean = false;

    @Output() productCreated = new EventEmitter<ProductResponseDto>();
    @Output() productUpdated = new EventEmitter<ProductResponseDto>();
    @Output() cancelled = new EventEmitter<void>();

    private fb = inject(FormBuilder);
    private productService = inject(ProductService);
    private destroy$ = new Subject<void>();

    form!: FormGroup;
    isSaving = signal<boolean>(false);

    ngOnInit() {
        this.initializeForm();
        if (this.initialProduct) {
            this.form.patchValue(this.initialProduct);
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.form = this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            approvalLaunchNotes: [''],
            discontinuationNotes: [''],
        });
    }

    onSave(): void {
        if (this.form.valid) {
            this.isSaving.set(true);
            const formValue = this.form.value;

            const saveOperation = this.isEditMode
                ? this.productService.updateProduct(this.initialProduct!.id, formValue)
                : this.productService.createProduct(formValue);

            saveOperation.pipe(takeUntil(this.destroy$)).subscribe({
                next: (product) => {
                    this.isSaving.set(false);
                    if (this.isEditMode) {
                        this.productUpdated.emit(product);
                    } else {
                        this.productCreated.emit(product);
                    }
                },
                error: (error) => {
                    this.isSaving.set(false);
                    console.error('Error saving product:', error);

                    if (error.status === 409) {
                        const productNameControl = this.form.get('productName');
                        if (productNameControl) {
                            productNameControl.setErrors({
                                duplicate: 'A product with this name already exists',
                            });
                        }
                    }
                },
            });
        }
    }

    onCancel(): void {
        this.cancelled.emit();
    }

    hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return field ? field.invalid && (field.dirty || field.touched) : false;
    }

    getFieldError(fieldName: string): string | null {
        const field = this.form.get(fieldName);
        if (!field?.errors || !field.touched) return null;

        if (field.errors['required']) return 'This field is required';
        if (field.errors['maxlength']) return `Maximum length is ${field.errors['maxlength'].requiredLength}`;
        if (field.errors['duplicate']) return field.errors['duplicate'];

        return null;
    }

    resetForm(): void {
        this.form.reset();
        this.isSaving.set(false);
    }

    markAsTouched(): void {
        this.form.markAllAsTouched();
    }
}
