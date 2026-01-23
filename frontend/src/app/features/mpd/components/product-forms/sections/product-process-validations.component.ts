import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';
import {
    ProductProcessValidationsResponseDto,
    ProductProcessValidationsService,
} from '@/app/core/services/product-process-validations.service';
import {
    AddProcessValidationDialogComponent,
    ProcessValidationData,
} from '@/app/shared/components/dialogs/add-process-validation-dialog.component';

@Component({
    selector: 'qc-product-process-validations',
    standalone: true,
    imports: [
        CommonModule,
        TableModule,
        ButtonModule,
        ConfirmDialogModule,
        ToastModule,
        DialogModule,
        AddProcessValidationDialogComponent,
    ],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-gray-800">Process Validations</h3>
                <p-button
                    label="Add Process Validation"
                    variant="outlined"
                    severity="contrast"
                    icon="pi pi-plus"
                    size="small"
                    (click)="openDialog()"
                />
            </div>

            <p-table [value]="displayedValidations" [loading]="loading" responsiveLayout="scroll" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Protocol Number</th>
                        <th>Report Number</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.protocolNumber || '-' }}</td>
                        <td>{{ item.reportNumber || '-' }}</td>
                        <td>
                            <p-button icon="pi pi-pencil" size="small" class="p-button-text mr-2" (click)="edit(item)" />
                            <p-button
                                icon="pi pi-trash"
                                size="small"
                                class="p-button-text p-button-danger"
                                (click)="remove(item.id)"
                            />
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="3" class="text-center p-4 text-gray-500">No process validations defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />

        <p-dialog
            [(visible)]="displayDialog"
            [header]="isEditMode ? 'Edit Process Validation' : 'Add Process Validation'"
            [modal]="true"
            [style]="{ width: '600px' }"
            [draggable]="false"
            [resizable]="false"
        >
            <qc-add-process-validation-dialog
                [isEditMode]="isEditMode"
                [initialData]="editingValidation"
                (processValidationSubmitted)="onSubmitted($event)"
                (cancelled)="closeDialog()"
            />
        </p-dialog>
    `,
})
export class ProductProcessValidationsComponent implements OnInit, OnDestroy {
    @Input() productId: string | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localValidations: ProductProcessValidationsResponseDto[] = [];
    @Input() serverValidations: ProductProcessValidationsResponseDto[] = [];
    @Input() loading: boolean = false;

    @Output() localValidationAdded = new EventEmitter<ProductProcessValidationsResponseDto>();
    @Output() localValidationRemoved = new EventEmitter<string>();
    @Output() serverValidationAdded = new EventEmitter<ProductProcessValidationsResponseDto>();
    @Output() serverValidationUpdated = new EventEmitter<ProductProcessValidationsResponseDto>();
    @Output() serverValidationRemoved = new EventEmitter<string>();

    private processValidationsService = inject(ProductProcessValidationsService);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    displayDialog = false;
    isEditMode = false;
    editingValidation: ProcessValidationData | undefined = undefined;
    currentValidationId: string | null = null;

    get displayedValidations(): ProductProcessValidationsResponseDto[] {
        return this.isCreateMode || this.deferSave ? this.localValidations : this.serverValidations;
    }

    ngOnInit() { }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openDialog(): void {
        this.isEditMode = false;
        this.editingValidation = undefined;
        this.currentValidationId = null;
        this.displayDialog = true;
    }

    closeDialog(): void {
        this.displayDialog = false;
        this.isEditMode = false;
        this.editingValidation = undefined;
        this.currentValidationId = null;
    }

    onSubmitted(data: ProcessValidationData): void {
        if (this.isEditMode && this.currentValidationId) {
            if (this.productId && !this.isCreateMode && !this.deferSave) {
                this.processValidationsService
                    .update(this.productId, this.currentValidationId, data)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (updated) => {
                            this.serverValidationUpdated.emit(updated);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Process validation updated successfully',
                            });
                            this.closeDialog();
                        },
                        error: (error) => {
                            console.error('Error updating process validation:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to update process validation',
                            });
                        },
                    });
            }

            if (this.isCreateMode || this.deferSave || !this.productId) {
                const existing = this.displayedValidations.find((v) => v.id === this.currentValidationId);
                const updatedValidation: ProductProcessValidationsResponseDto = {
                    ...(existing as any),
                    id: this.currentValidationId,
                    productId: this.productId || '',
                    protocolNumber: data.protocolNumber,
                    reportNumber: data.reportNumber,
                    updatedAt: new Date(),
                };
                this.localValidationRemoved.emit(this.currentValidationId);
                this.localValidationAdded.emit(updatedValidation);
                this.closeDialog();
            }
            return;
        }

        if (this.isCreateMode || this.deferSave || !this.productId) {
            const newValidation: ProductProcessValidationsResponseDto = {
                id: 'temp-' + Date.now(),
                productId: this.productId || '',
                protocolNumber: data.protocolNumber,
                reportNumber: data.reportNumber,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            this.localValidationAdded.emit(newValidation);
            this.closeDialog();
            return;
        }

        this.processValidationsService
            .create(this.productId, data)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (created) => {
                    this.serverValidationAdded.emit(created);
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Process validation added successfully',
                    });
                    this.closeDialog();
                },
                error: (error) => {
                    console.error('Error adding process validation:', error);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to add process validation',
                    });
                },
            });
    }

    edit(item: ProductProcessValidationsResponseDto): void {
        this.isEditMode = true;
        this.currentValidationId = item.id;
        this.editingValidation = {
            protocolNumber: item.protocolNumber,
            reportNumber: item.reportNumber,
        };
        this.displayDialog = true;
    }

    remove(validationId: string): void {
        this.confirmationService.confirm({
            message: 'Are you sure you want to remove this process validation?',
            header: 'Confirm Deletion',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                if (this.isCreateMode || this.deferSave || validationId.startsWith('temp-')) {
                    this.localValidationRemoved.emit(validationId);
                    return;
                }

                if (!this.productId) return;

                this.processValidationsService
                    .delete(this.productId, validationId)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: () => {
                            this.serverValidationRemoved.emit(validationId);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Process validation removed successfully',
                            });
                        },
                        error: (error) => {
                            console.error('Error removing process validation:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to remove process validation',
                            });
                        },
                    });
            },
        });
    }
}
