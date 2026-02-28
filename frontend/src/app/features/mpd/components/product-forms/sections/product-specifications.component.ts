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
    ProductSpecificationsService,
    ProductSpecification,
    CreateSpecificationRequest,
} from '../../../../../core/services/product-specifications.service';
import { ConfirmationService, MessageService } from 'primeng/api';

@Component({
    selector: 'qc-product-specifications',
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
                <h3 class="text-lg font-semibold">Specifications</h3>
                <p-button
                    *ngIf="!readonly"
                    (click)="openCreateDialog()"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    label="Add Specification"
                    size="small"
                />
            </div>

            <p-table [value]="displayedSpecifications" [responsive]="true" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Type</th>
                        <th>Document Number</th>
                        <th>Revision</th>
                        <th>Date</th>
                        <th>Description</th>
                        <th>Current</th>
                        <th *ngIf="!readonly" class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-spec>
                    <tr>
                        <td>{{ spec.specificationType }}</td>
                        <td>{{ spec.documentNumber }}</td>
                        <td>{{ spec.revision || '-' }}</td>
                        <td>{{ spec.revisionDate ? (spec.revisionDate | date: 'short') : '-' }}</td>
                        <td>{{ spec.description || '-' }}</td>
                        <td>
                            <i
                                class="pi"
                                [class.pi-check]="spec.isCurrentVersion"
                                [class.pi-times]="!spec.isCurrentVersion"
                                [class.text-green-600]="spec.isCurrentVersion"
                                [class.text-red-600]="!spec.isCurrentVersion"
                            ></i>
                        </td>
                        <td *ngIf="!readonly">
                            <div class="flex">
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (click)="editSpecification(spec)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (click)="deleteSpecification(spec)"
                                />
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td [attr.colspan]="readonly ? 6 : 7" class="text-center text-gray-500 py-4">
                            No specifications found
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-dialog
            [(visible)]="showDialog"
            [modal]="true"
            [style]="{ width: '50vw' }"
            [header]="isEditing ? 'Edit Specification' : 'Add Specification'"
        >
            <form [formGroup]="specForm" class="space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="block text-sm mb-1">Type *</label>
                        <p-dropdown
                            formControlName="specificationType"
                            [options]="specificationTypes"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select type"
                            styleClass="w-full"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">Document Number *</label>
                        <input
                            pInputText
                            formControlName="documentNumber"
                            placeholder="Enter document number"
                            class="w-full"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">Revision</label>
                        <input pInputText formControlName="revision" placeholder="e.g., Rev. 01" class="w-full" />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1">Related Quantity</label>
                        <input pInputText formControlName="relatedSpecQty" placeholder="e.g., 800 kg" class="w-full" />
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
                        <label class="block text-sm mb-1">Effective Date</label>
                        <p-calendar
                            formControlName="effectiveDate"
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
                        placeholder="Brief description or title of the spec"
                        rows="3"
                        class="w-full"
                    ></textarea>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">File Path/Reference</label>
                    <input
                        pInputText
                        formControlName="filePathOrReference"
                        placeholder="Link or path to the document"
                        class="w-full"
                    />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex items-center gap-2">
                        <p-checkbox formControlName="isMaster" [binary]="true" />
                        <label>Master Specification</label>
                    </div>

                    <div class="flex items-center gap-2">
                        <p-checkbox formControlName="isCurrentVersion" [binary]="true" />
                        <label>Current Version</label>
                    </div>

                    <div class="flex items-center gap-2">
                        <p-checkbox formControlName="regulatoryReviewRequired" [binary]="true" />
                        <label>Regulatory Review Required</label>
                    </div>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button severity="secondary" variant="outlined" (click)="closeDialog()" label="Cancel" />
                <p-button
                    severity="primary"
                    (click)="saveSpecification()"
                    [loading]="loading()"
                    [disabled]="!specForm.valid"
                    [label]="isEditing ? 'Update' : 'Create'"
                />
            </div>
        </p-dialog>

        <p-confirmDialog></p-confirmDialog>
        <p-toast position="bottom-right"></p-toast>
    `,
})
export class ProductSpecificationsComponent implements OnInit, OnDestroy, OnChanges {
    @Input() productId: string | null = null;
    @Input() readonly: boolean = false;
    @Input() isCreateMode: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localSpecifications: ProductSpecification[] = [];
    @Input() serverSpecifications: ProductSpecification[] = [];

    @Output() localSpecificationAdded = new EventEmitter<ProductSpecification>();
    @Output() localSpecificationUpdated = new EventEmitter<ProductSpecification>();
    @Output() localSpecificationRemoved = new EventEmitter<string>();
    @Output() serverSpecificationAdded = new EventEmitter<ProductSpecification>();
    @Output() serverSpecificationUpdated = new EventEmitter<ProductSpecification>();
    @Output() serverSpecificationRemoved = new EventEmitter<string>();

    private specificationsService = inject(ProductSpecificationsService);
    private fb = inject(FormBuilder);
    private destroy$ = new Subject<void>();
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);

    get displayedSpecifications(): ProductSpecification[] {
        return this.isCreateMode || this.deferSave ? this.localSpecifications : this.serverSpecifications;
    }
    showDialog = false;
    isEditing = false;
    editingId: string | null = null;
    loading = signal(false);

    specForm!: FormGroup;

    specificationTypes = [
        { label: 'Master Batch Record (MBR)', value: 'MBR' },
        { label: 'Finished Product Specification', value: 'FinishedProductSpec' },
        { label: 'Packaging Work Order', value: 'PackagingWorkOrder' },
        { label: 'Master Manufacturing Formula', value: 'MasterManufacturingFormula' },
        { label: 'Master Packaging Document', value: 'MasterPackagingDocument' },
        { label: 'Incoming Material Inspection Form', value: 'IncomingMaterialInspectionForm' },
        { label: 'Production Data Form', value: 'ProductionDataForm' },
        { label: 'Quality Control In-Process Check Sheet', value: 'QualityControlInProcessCheckSheet' },
        { label: 'Master Manufacturing Doc', value: 'MasterManufacturingDoc' },
    ];

    ngOnInit() {
        this.initializeForm();
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (!changes) {
            return;
        }
    }

    private initializeForm() {
        this.specForm = this.fb.group({
            specificationType: ['', [Validators.required]],
            documentNumber: ['', [Validators.required]],
            revision: [''],
            revisionDate: [''],
            effectiveDate: [''],
            description: [''],
            relatedSpecQty: [''],
            isMaster: [false],
            filePathOrReference: [''],
            isCurrentVersion: [true],
            regulatoryReviewRequired: [false],
        });
    }

    openCreateDialog() {
        this.isEditing = false;
        this.editingId = null;
        this.specForm.reset({
            isCurrentVersion: true,
            isMaster: false,
            regulatoryReviewRequired: false,
        });
        this.showDialog = true;
    }

    editSpecification(spec: ProductSpecification) {
        this.isEditing = true;
        this.editingId = spec.id;
        this.specForm.patchValue({
            ...spec,
            revisionDate: spec.revisionDate ? new Date(spec.revisionDate) : null,
            effectiveDate: spec.effectiveDate ? new Date(spec.effectiveDate) : null,
        });
        this.showDialog = true;
    }

    saveSpecification() {
        if (this.specForm.valid) {
            this.loading.set(true);
            const formValue = this.specForm.value;

            const specData: CreateSpecificationRequest = {
                ...formValue,
                productId: this.productId,
                revisionDate: formValue.revisionDate ? formValue.revisionDate.toISOString().split('T')[0] : undefined,
                effectiveDate: formValue.effectiveDate
                    ? formValue.effectiveDate.toISOString().split('T')[0]
                    : undefined,
            };

            if (this.isCreateMode || this.deferSave || !this.productId) {
                if (this.isEditing && this.editingId) {
                    const updated: ProductSpecification = {
                        ...(this.displayedSpecifications.find((s) => s.id === this.editingId) as ProductSpecification),
                        ...specData,
                        id: this.editingId,
                        productId: this.productId || '',
                        revisionDate: specData.revisionDate ? (specData.revisionDate as any) : undefined,
                        effectiveDate: specData.effectiveDate ? (specData.effectiveDate as any) : undefined,
                        updatedAt: new Date(),
                    };
                    this.localSpecificationUpdated.emit(updated);
                } else {
                    const created: ProductSpecification = {
                        ...(specData as any),
                        id: 'temp-' + Date.now(),
                        productId: this.productId || '',
                        revisionDate: specData.revisionDate ? (specData.revisionDate as any) : undefined,
                        effectiveDate: specData.effectiveDate ? (specData.effectiveDate as any) : undefined,
                        isCurrentVersion: specData.isCurrentVersion ?? true,
                        regulatoryReviewRequired: specData.regulatoryReviewRequired ?? false,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    };
                    this.localSpecificationAdded.emit(created);
                }

                this.loading.set(false);
                this.closeDialog();
                return;
            }

            const operation = this.isEditing
                ? this.specificationsService.update(this.editingId!, specData)
                : this.specificationsService.create(specData);

            operation.pipe(takeUntil(this.destroy$)).subscribe({
                next: (result: ProductSpecification) => {
                    this.loading.set(false);
                    if (this.isEditing) {
                        this.serverSpecificationUpdated.emit(result);
                    } else {
                        this.serverSpecificationAdded.emit(result);
                    }
                    this.closeDialog();
                },
                error: (error: any) => {
                    console.error('Error saving specification:', error);
                    this.loading.set(false);
                },
            });
        }
    }

    deleteSpecification(spec: ProductSpecification) {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete specification "${spec.documentNumber}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                if (this.isCreateMode || this.deferSave || spec.id.startsWith('temp-') || !this.productId) {
                    this.localSpecificationRemoved.emit(spec.id);
                    return;
                }

                this.specificationsService.delete(this.productId!, spec.id).subscribe({
                    next: () => {
                        this.serverSpecificationRemoved.emit(spec.id);
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Specification deleted successfully',
                        });
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete specification',
                        });
                    },
                });
            },
        });
    }

    closeDialog() {
        this.showDialog = false;
        this.specForm.reset();
    }
}
