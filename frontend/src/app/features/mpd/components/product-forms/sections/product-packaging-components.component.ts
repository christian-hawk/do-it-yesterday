import { Component, OnInit, OnDestroy, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { CalendarModule } from 'primeng/calendar';
import { TextareaModule } from 'primeng/textarea';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { Subject, takeUntil } from 'rxjs';
import {
    ProductPackagingComponentsService,
    ProductPackagingComponent,
    CreatePackagingComponentRequest,
} from '../../../../../core/services/product-packaging-components.service';
import { ConfirmationService, MessageService } from 'primeng/api';

@Component({
    selector: 'qc-product-packaging-components',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        DialogModule,
        TableModule,
        InputTextModule,
        DropdownModule,
        CheckboxModule,
        CalendarModule,
        TextareaModule,
        ConfirmDialogModule,
        ToastModule,
    ],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold">Packaging Components</h3>
                <p-button
                    *ngIf="!readonly"
                    (click)="openCreateDialog()"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    label="Add Component"
                    size="small"
                />
            </div>

            <p-table [value]="components()" [responsive]="true" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Type</th>
                        <th>Component Code</th>
                        <th>Revision</th>
                        <th>Rev Date</th>
                        <th>QA Review</th>
                        <th>Description</th>
                        <th>UPC/GTIN</th>
                        <th>Current</th>
                        <th *ngIf="!readonly" class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-component>
                    <tr>
                        <td>{{ component.componentType }}</td>
                        <td>{{ component.componentNumberCode }}</td>
                        <td>{{ component.revision || '-' }}</td>
                        <td>{{ component.revisionDate ? (component.revisionDate | date: 'short') : '-' }}</td>
                        <td>{{ component.qaReviewDate ? (component.qaReviewDate | date: 'short') : '-' }}</td>
                        <td>{{ component.description || '-' }}</td>
                        <td>{{ component.upcGtin || '-' }}</td>
                        <td>
                            <i
                                class="pi"
                                [class.pi-check]="component.isCurrentVersion"
                                [class.pi-times]="!component.isCurrentVersion"
                                [class.text-green-600]="component.isCurrentVersion"
                                [class.text-red-600]="!component.isCurrentVersion"
                            ></i>
                        </td>
                        <td *ngIf="!readonly">
                            <div class="flex">
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (click)="editComponent(component)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (click)="deleteComponent(component)"
                                />
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td [attr.colspan]="readonly ? 8 : 9" class="text-center text-gray-500 py-4">
                            No packaging components found
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-dialog
            [(visible)]="showDialog"
            [modal]="true"
            [style]="{ width: '50vw' }"
            [header]="isEditing ? 'Edit Packaging Component' : 'Add Packaging Component'"
        >
            <form [formGroup]="componentForm" class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="block text-sm mb-1">Component Type *</label>
                        <p-dropdown
                            formControlName="componentType"
                            [options]="componentTypes"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select type"
                            styleClass="w-full"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">Component Code *</label>
                        <input
                            pInputText
                            formControlName="componentNumberCode"
                            placeholder="e.g., EMCA004501"
                            class="w-full"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">Revision</label>
                        <input pInputText formControlName="revision" placeholder="e.g., 0306" class="w-full" />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">UPC/GTIN</label>
                        <input pInputText formControlName="upcGtin" placeholder="e.g., 735005284376" class="w-full" />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">Revision Date</label>
                        <p-calendar
                            formControlName="revisionDate"
                            dateFormat="yy-mm-dd"
                            [showIcon]="true"
                            styleClass="w-full"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">QA Review Date</label>
                        <p-calendar
                            formControlName="qaReviewDate"
                            dateFormat="yy-mm-dd"
                            [showIcon]="true"
                            styleClass="w-full"
                        />
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Description</label>
                    <textarea
                        pTextarea
                        formControlName="description"
                        placeholder="Brief description of the component"
                        rows="3"
                        class="w-full"
                    ></textarea>
                </div>

                <div class="flex items-center gap-2">
                    <p-checkbox formControlName="isCurrentVersion" [binary]="true" />
                    <label>Current Version</label>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button severity="secondary" variant="outlined" (click)="closeDialog()" label="Cancel" />
                <p-button
                    severity="primary"
                    (click)="saveComponent()"
                    [loading]="loading()"
                    [disabled]="!componentForm.valid"
                    [label]="isEditing ? 'Update' : 'Create'"
                />
            </div>
        </p-dialog>

        <p-confirmDialog></p-confirmDialog>
        <p-toast position="bottom-right"></p-toast>
    `,
})
export class ProductPackagingComponentsComponent implements OnInit, OnDestroy, OnChanges {
    @Input() productId: string | null = null;
    @Input() readonly: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localComponents: ProductPackagingComponent[] = [];
    @Input() serverComponents: ProductPackagingComponent[] = [];

    @Output() localComponentAdded = new EventEmitter<ProductPackagingComponent>();
    @Output() localComponentUpdated = new EventEmitter<ProductPackagingComponent>();
    @Output() localComponentRemoved = new EventEmitter<string>();
    @Output() serverComponentAdded = new EventEmitter<ProductPackagingComponent>();
    @Output() serverComponentUpdated = new EventEmitter<ProductPackagingComponent>();
    @Output() serverComponentRemoved = new EventEmitter<string>();

    private packagingComponentsService = inject(ProductPackagingComponentsService);
    private fb = inject(FormBuilder);
    private destroy$ = new Subject<void>();
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);

    components = signal<ProductPackagingComponent[]>([]);
    showDialog = false;
    isEditing = false;
    editingId: string | null = null;
    loading = signal(false);

    componentForm!: FormGroup;

    componentTypes = [
        { label: 'Primary Label', value: 'Primary Label' },
        { label: 'Secondary Label', value: 'Secondary Label' },
        { label: 'Insert', value: 'Insert' },
        { label: 'Carton', value: 'Carton' },
        { label: 'Blister', value: 'Blister' },
        { label: 'Bottle', value: 'Bottle' },
        { label: 'Cap', value: 'Cap' },
        { label: 'Tube', value: 'Tube' },
        { label: 'Vial', value: 'Vial' },
        { label: 'Syringe', value: 'Syringe' },
        { label: 'Ampoule', value: 'Ampoule' },
    ];

    ngOnInit() {
        this.initializeForm();
        if (this.productId) {
            this.loadComponents();
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (this.deferSave) {
            if (changes['localComponents']) {
                this.components.set(Array.isArray(this.localComponents) ? this.localComponents : []);
            }
            return;
        }

        if (changes['productId'] && this.productId) {
            this.loadComponents();
        }
    }

    private initializeForm() {
        this.componentForm = this.fb.group({
            componentType: ['', [Validators.required]],
            componentNumberCode: ['', [Validators.required]],
            revision: [''],
            revisionDate: [''],
            qaReviewDate: [''],
            description: [''],
            upcGtin: [''],
            isCurrentVersion: [true],
        });
    }

    private loadComponents() {
        if (this.deferSave) {
            this.components.set(Array.isArray(this.localComponents) ? this.localComponents : []);
            return;
        }

        if (this.productId) {
            this.packagingComponentsService
                .getByProductId(this.productId!)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (components: ProductPackagingComponent[]) => {
                        this.components.set(components);
                    },
                    error: (error: any) => {
                        console.error('Error loading packaging components:', error);
                    },
                });
        }
    }

    private createTempId(): string {
        return `temp_pack_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    }

    openCreateDialog() {
        this.isEditing = false;
        this.editingId = null;
        this.componentForm.reset({
            isCurrentVersion: true,
        });
        this.showDialog = true;
    }

    editComponent(component: ProductPackagingComponent) {
        this.isEditing = true;
        this.editingId = component.id;
        this.componentForm.patchValue({
            ...component,
            revisionDate: component.revisionDate ? new Date(component.revisionDate) : null,
            qaReviewDate: component.qaReviewDate ? new Date(component.qaReviewDate) : null,
        });
        this.showDialog = true;
    }

    saveComponent() {
        if (this.componentForm.valid) {
            this.loading.set(true);
            const formValue = this.componentForm.value;

            const componentData: CreatePackagingComponentRequest = {
                ...formValue,
                productId: this.productId,
                revisionDate: formValue.revisionDate ? formValue.revisionDate.toISOString().split('T')[0] : undefined,
                qaReviewDate: formValue.qaReviewDate ? formValue.qaReviewDate.toISOString().split('T')[0] : undefined,
            };

            if (this.deferSave) {
                const localComponent: ProductPackagingComponent = {
                    id: this.isEditing ? (this.editingId as string) : this.createTempId(),
                    productId: this.productId as any,
                    componentType: componentData.componentType,
                    componentNumberCode: componentData.componentNumberCode,
                    revision: componentData.revision,
                    revisionDate: componentData.revisionDate ? new Date(componentData.revisionDate) : (undefined as any),
                    qaReviewDate: componentData.qaReviewDate ? new Date(componentData.qaReviewDate) : (undefined as any),
                    description: componentData.description,
                    upcGtin: componentData.upcGtin,
                    specificationId: componentData.specificationId,
                    isCurrentVersion: componentData.isCurrentVersion ?? true,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };

                if (this.isEditing) {
                    this.localComponentUpdated.emit(localComponent);
                } else {
                    this.localComponentAdded.emit(localComponent);
                }

                this.loading.set(false);
                this.closeDialog();
                return;
            }

            const operation = this.isEditing
                ? this.packagingComponentsService.update(this.editingId!, componentData)
                : this.packagingComponentsService.create(componentData);

            operation.pipe(takeUntil(this.destroy$)).subscribe({
                next: (result: ProductPackagingComponent) => {
                    this.loading.set(false);
                    this.closeDialog();
                    this.loadComponents();

                    if (this.isEditing) {
                        this.serverComponentUpdated.emit(result);
                    } else {
                        this.serverComponentAdded.emit(result);
                    }
                },
                error: (error: any) => {
                    console.error('Error saving packaging component:', error);
                    this.loading.set(false);
                },
            });
        }
    }

    deleteComponent(component: ProductPackagingComponent) {
        if (this.deferSave) {
            this.confirmationService.confirm({
                message: `Are you sure you want to delete component "${component.componentType}"?`,
                header: 'Confirm Delete',
                icon: 'pi pi-exclamation-triangle',
                acceptButtonStyleClass: 'p-button-danger',
                accept: () => {
                    this.localComponentRemoved.emit(component.id);
                },
            });
            return;
        }

        this.confirmationService.confirm({
            message: `Are you sure you want to delete component "${component.componentType}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.packagingComponentsService
                    .delete(this.productId!, component.id)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: () => {
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Component deleted successfully',
                            });
                            this.loadComponents();
                            this.serverComponentRemoved.emit(component.id);
                        },
                        error: (error: any) => {
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to delete component',
                            });
                        },
                    });
            },
        });
    }

    closeDialog() {
        this.showDialog = false;
        this.componentForm.reset();
    }
}
