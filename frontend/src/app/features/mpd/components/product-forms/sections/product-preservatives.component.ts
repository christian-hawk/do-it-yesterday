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
    ProductPreservativesResponseDto,
    ProductPreservativesService,
} from '@/app/core/services/product-preservatives.service';
import {
    AddPreservativeDialogComponent,
    PreservativeData,
} from '@/app/shared/components/dialogs/add-preservative-dialog.component';

@Component({
    selector: 'qc-product-preservatives',
    standalone: true,
    imports: [CommonModule, TableModule, ButtonModule, ConfirmDialogModule, ToastModule, DialogModule, AddPreservativeDialogComponent],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-gray-800">Preservatives</h3>
                <p-button
                    label="Add Preservative"
                    variant="outlined"
                    severity="contrast"
                    icon="pi pi-plus"
                    size="small"
                    (click)="openDialog()"
                />
            </div>

            <p-table [value]="displayedPreservatives" [loading]="loading" responsiveLayout="scroll" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Name</th>
                        <th>Concentration</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.name || '-' }}</td>
                        <td>{{ item.concentration || '-' }}</td>
                        <td>
                            <p-button
                                icon="pi pi-pencil"
                                size="small"
                                class="p-button-text mr-2"
                                (click)="edit(item)"
                            />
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
                        <td colspan="3" class="text-center p-4 text-gray-500">No preservatives defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />

        <p-dialog
            [(visible)]="displayDialog"
            [header]="isEditMode ? 'Edit Preservative' : 'Add Preservative'"
            [modal]="true"
            [style]="{ width: '600px' }"
            [draggable]="false"
            [resizable]="false"
        >
            <qc-add-preservative-dialog
                [isEditMode]="isEditMode"
                [initialData]="editingPreservative"
                (preservativeSubmitted)="onSubmitted($event)"
                (cancelled)="closeDialog()"
            />
        </p-dialog>
    `,
})
export class ProductPreservativesComponent implements OnInit, OnDestroy {
    @Input() productId: string | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localPreservatives: ProductPreservativesResponseDto[] = [];
    @Input() serverPreservatives: ProductPreservativesResponseDto[] = [];
    @Input() loading: boolean = false;

    @Output() localPreservativeAdded = new EventEmitter<ProductPreservativesResponseDto>();
    @Output() localPreservativeRemoved = new EventEmitter<string>();
    @Output() serverPreservativeAdded = new EventEmitter<ProductPreservativesResponseDto>();
    @Output() serverPreservativeUpdated = new EventEmitter<ProductPreservativesResponseDto>();
    @Output() serverPreservativeRemoved = new EventEmitter<string>();

    private preservativesService = inject(ProductPreservativesService);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    displayDialog = false;
    isEditMode = false;
    editingPreservative: PreservativeData | undefined = undefined;
    currentPreservativeId: string | null = null;

    get displayedPreservatives(): ProductPreservativesResponseDto[] {
        return this.isCreateMode || this.deferSave ? this.localPreservatives : this.serverPreservatives;
    }

    ngOnInit() { }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openDialog(): void {
        this.isEditMode = false;
        this.editingPreservative = undefined;
        this.currentPreservativeId = null;
        this.displayDialog = true;
    }

    closeDialog(): void {
        this.displayDialog = false;
        this.isEditMode = false;
        this.editingPreservative = undefined;
        this.currentPreservativeId = null;
    }

    onSubmitted(data: PreservativeData): void {
        if (this.isEditMode && this.currentPreservativeId) {
            if (this.isCreateMode || this.deferSave || !this.productId) {
                const existing = this.displayedPreservatives.find((p) => p.id === this.currentPreservativeId);
                const updatedPreservative: ProductPreservativesResponseDto = {
                    ...(existing as any),
                    id: this.currentPreservativeId,
                    productId: this.productId || '',
                    name: data.name,
                    concentration: data.concentration || '',
                    updatedAt: new Date(),
                };
                this.localPreservativeRemoved.emit(this.currentPreservativeId);
                this.localPreservativeAdded.emit(updatedPreservative);
                this.closeDialog();
                return;
            }

            if (this.productId && !this.isCreateMode) {
                this.preservativesService
                    .update(this.productId, this.currentPreservativeId, data)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (updated) => {
                            this.serverPreservativeUpdated.emit(updated);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Preservative updated successfully',
                            });
                            this.closeDialog();
                        },
                        error: (error) => {
                            console.error('Error updating preservative:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to update preservative',
                            });
                        },
                    });
            }
            return;
        }

        if (this.isCreateMode || this.deferSave || !this.productId) {
            const newPreservative: ProductPreservativesResponseDto = {
                id: 'temp-' + Date.now(),
                productId: this.productId || '',
                name: data.name,
                concentration: data.concentration || '',
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            this.localPreservativeAdded.emit(newPreservative);
            this.closeDialog();
            return;
        }

        this.preservativesService
            .create(this.productId, data)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (created) => {
                    this.serverPreservativeAdded.emit(created);
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Preservative added successfully',
                    });
                    this.closeDialog();
                },
                error: (error) => {
                    console.error('Error adding preservative:', error);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to add preservative',
                    });
                },
            });
    }

    edit(item: ProductPreservativesResponseDto): void {
        this.isEditMode = true;
        this.currentPreservativeId = item.id;
        this.editingPreservative = {
            name: item.name,
            concentration: item.concentration,
        };
        this.displayDialog = true;
    }

    remove(preservativeId: string): void {
        this.confirmationService.confirm({
            message: 'Are you sure you want to remove this preservative?',
            header: 'Confirm Deletion',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                if (this.isCreateMode || this.deferSave || preservativeId.startsWith('temp-')) {
                    this.localPreservativeRemoved.emit(preservativeId);
                    return;
                }

                if (!this.productId) return;

                this.preservativesService
                    .delete(this.productId, preservativeId)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: () => {
                            this.serverPreservativeRemoved.emit(preservativeId);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Preservative removed successfully',
                            });
                        },
                        error: (error) => {
                            console.error('Error removing preservative:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to remove preservative',
                            });
                        },
                    });
            },
        });
    }
}
