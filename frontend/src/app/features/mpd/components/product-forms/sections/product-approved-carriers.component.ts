import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { DialogModule } from 'primeng/dialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';

import { ApprovedCarrierConfig, ProductService } from '@/app/core/services/product.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import {
    AddApprovedCarrierDialogComponent,
    ApprovedCarrierFormData,
} from '@/app/shared/components/dialogs/add-approved-carrier-dialog.component';

@Component({
    selector: 'qc-product-approved-carriers',
    standalone: true,
    imports: [
        CommonModule,
        TableModule,
        ButtonModule,
        ConfirmDialogModule,
        ToastModule,
        DialogModule,
        AddApprovedCarrierDialogComponent,
    ],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-gray-800">Approved Carriers</h3>
                <p-button
                    label="Add Approved Carrier"
                    variant="outlined"
                    severity="contrast"
                    icon="pi pi-plus"
                    size="small"
                    (click)="openDialog()"
                    [disabled]="!productId || !clientRecordId"
                />
            </div>

            <p-table [value]="carriers" [loading]="loading" responsiveLayout="scroll" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Warehouse</th>
                        <th>Direction</th>
                        <th>Transportation Provider</th>
                        <th>Heated Service</th>
                        <th>Data Loggers</th>
                        <th>Logger Type</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>

                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.warehouseName || '-' }}</td>
                        <td>{{ item.direction || '-' }}</td>
                        <td>{{ item.transportationProviderName || '-' }}</td>
                        <td>{{ item.heatedServiceRequired ? 'Yes' : 'No' }}</td>
                        <td>{{ item.tempDataLoggersUsed ? 'Yes' : 'No' }}</td>
                        <td>{{ item.tempDataLoggersUsed ? item.loggerType || '-' : '-' }}</td>
                        <td>
                            <p-button
                                icon="pi pi-pencil"
                                size="small"
                                class="p-button-text mr-2"
                                (click)="editCarrier(item)"
                                [disabled]="!productId || !clientRecordId"
                            />
                            <p-button
                                icon="pi pi-trash"
                                size="small"
                                class="p-button-text p-button-danger"
                                (click)="removeCarrier(item.id)"
                                [disabled]="!productId"
                            />
                        </td>
                    </tr>
                </ng-template>

                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="7" class="text-center p-4 text-gray-500">No approved carriers defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />

        <p-dialog
            [(visible)]="displayDialog"
            [header]="isEditMode ? 'Edit Approved Carrier' : 'Add Approved Carrier'"
            [modal]="true"
            [style]="{ width: '520px' }"
            [draggable]="false"
            [resizable]="false"
        >
            <qc-add-approved-carrier-dialog
                [isEditMode]="isEditMode"
                [initialData]="editingData"
                [warehouseOptions]="warehouseOptions"
                (approvedCarrierSubmitted)="onSubmitted($event)"
                (cancelled)="closeDialog()"
            />
        </p-dialog>
    `,
})
export class ProductApprovedCarriersComponent implements OnInit, OnChanges, OnDestroy {
    @Input() productId: string | null = null;
    @Input() clientRecordId: string | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localCarriers: ApprovedCarrierConfig[] = [];
    @Input() serverCarriers: ApprovedCarrierConfig[] = [];
    @Input() loading: boolean = false;

    @Output() localCarrierAdded = new EventEmitter<ApprovedCarrierConfig>();
    @Output() localCarrierRemoved = new EventEmitter<string>();
    @Output() serverCarrierAdded = new EventEmitter<ApprovedCarrierConfig>();
    @Output() serverCarrierUpdated = new EventEmitter<ApprovedCarrierConfig>();
    @Output() serverCarrierRemoved = new EventEmitter<string>();

    private readonly productService = inject(ProductService);
    private readonly clientRecordsService = inject(ClientRecordsService);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly messageService = inject(MessageService);
    private readonly destroy$ = new Subject<void>();

    displayDialog = false;
    isEditMode = false;
    editingCarrierId: string | null = null;
    editingData: ApprovedCarrierFormData | undefined = undefined;

    warehouseOptions: Array<{ label: string; value: string }> = [];

    get carriers(): ApprovedCarrierConfig[] {
        return this.isCreateMode || this.deferSave ? this.localCarriers : this.serverCarriers || [];
    }

    ngOnInit(): void {
        this.loadWarehouses();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['clientRecordId'] && !changes['clientRecordId'].firstChange) {
            this.loadWarehouses();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private loadWarehouses(): void {
        if (!this.clientRecordId) {
            this.warehouseOptions = [];
            return;
        }

        this.clientRecordsService
            .getWarehouseDetails(this.clientRecordId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (warehouses) => {
                    this.warehouseOptions = (warehouses || []).map((w: any) => ({
                        label: w.warehouseName || `Warehouse ${w.id}`,
                        value: w.id,
                    }));
                },
                error: () => {
                    this.warehouseOptions = [];
                },
            });
    }

    openDialog(): void {
        this.isEditMode = false;
        this.editingCarrierId = null;
        this.editingData = undefined;
        this.displayDialog = true;
    }

    closeDialog(): void {
        this.displayDialog = false;
        this.isEditMode = false;
        this.editingCarrierId = null;
        this.editingData = undefined;
    }

    editCarrier(item: ApprovedCarrierConfig): void {
        this.isEditMode = true;
        this.editingCarrierId = item.id;
        this.editingData = {
            warehouseDetailId: item.warehouseDetailId || '',
            direction: (item.direction as any) || 'OUTBOUND',
            transportationProviderName: item.transportationProviderName || '',
            heatedServiceRequired: item.heatedServiceRequired ?? false,
            tempDataLoggersUsed: item.tempDataLoggersUsed ?? false,
            loggerType: item.loggerType || '',
            notes: item.notes || '',
        };
        this.displayDialog = true;
    }

    onSubmitted(data: ApprovedCarrierFormData): void {
        if (this.isEditMode && this.editingCarrierId) {
            // Handle update
            if (this.productId && !this.isCreateMode && !this.deferSave) {
                this.productService
                    .updateApprovedCarrier(this.productId, this.editingCarrierId, {
                        warehouseDetailId: data.warehouseDetailId,
                        direction: data.direction,
                        transportationProviderName: data.transportationProviderName,
                        heatedServiceRequired: data.heatedServiceRequired,
                        tempDataLoggersUsed: data.tempDataLoggersUsed,
                        loggerType: data.loggerType,
                        notes: data.notes,
                    })
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (updated) => {
                            this.serverCarrierUpdated.emit(updated);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Approved carrier updated successfully',
                            });
                            this.closeDialog();
                        },
                        error: () => {
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to update approved carrier',
                            });
                        },
                    });
            }

            if (this.isCreateMode || this.deferSave || !this.productId) {
                const existing = this.carriers.find((c) => c.id === this.editingCarrierId);
                const warehouseOption = this.warehouseOptions.find((w) => w.value === data.warehouseDetailId);

                const updatedCarrier: ApprovedCarrierConfig = {
                    ...(existing as any),
                    id: this.editingCarrierId,
                    productId: this.productId || '',
                    warehouseDetailId: data.warehouseDetailId,
                    warehouseName: warehouseOption?.label || existing?.warehouseName || `Warehouse ${data.warehouseDetailId}`,
                    direction: data.direction,
                    transportationProviderName: data.transportationProviderName,
                    heatedServiceRequired: data.heatedServiceRequired,
                    tempDataLoggersUsed: data.tempDataLoggersUsed,
                    loggerType: data.loggerType,
                    notes: data.notes,
                    updatedAt: new Date(),
                };

                this.localCarrierRemoved.emit(this.editingCarrierId);
                this.localCarrierAdded.emit(updatedCarrier);
                this.closeDialog();
            }
            return;
        }

        // Handle create
        if (this.isCreateMode || this.deferSave || !this.productId) {
            const warehouseOption = this.warehouseOptions.find((w) => w.value === data.warehouseDetailId);
            const newCarrier: ApprovedCarrierConfig = {
                id: 'temp-' + Date.now(),
                productId: this.productId || '',
                warehouseDetailId: data.warehouseDetailId,
                warehouseName: warehouseOption?.label || `Warehouse ${data.warehouseDetailId}`,
                direction: data.direction,
                transportationProviderName: data.transportationProviderName,
                heatedServiceRequired: data.heatedServiceRequired,
                tempDataLoggersUsed: data.tempDataLoggersUsed,
                loggerType: data.loggerType,
                notes: data.notes,
            };

            this.localCarrierAdded.emit(newCarrier);
            this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Approved carrier added successfully',
            });
            this.closeDialog();
        } else if (this.productId) {
            this.productService
                .createApprovedCarrier(this.productId, {
                    warehouseDetailId: data.warehouseDetailId,
                    direction: data.direction,
                    transportationProviderName: data.transportationProviderName,
                    heatedServiceRequired: data.heatedServiceRequired,
                    tempDataLoggersUsed: data.tempDataLoggersUsed,
                    loggerType: data.loggerType,
                    notes: data.notes,
                })
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (created) => {
                        this.serverCarrierAdded.emit(created);
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Approved carrier added successfully',
                        });
                        this.closeDialog();
                    },
                    error: () => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to add approved carrier',
                        });
                    },
                });
        }
    }

    removeCarrier(id: string): void {
        this.confirmationService.confirm({
            message: 'Are you sure you want to remove this approved carrier?',
            header: 'Confirm Deletion',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                if (this.isCreateMode || this.deferSave || id.startsWith('temp-')) {
                    this.localCarrierRemoved.emit(id);
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Approved carrier removed successfully',
                    });
                } else if (this.productId) {
                    this.productService
                        .deleteApprovedCarrier(this.productId, id)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: () => {
                                this.serverCarrierRemoved.emit(id);
                                this.messageService.add({
                                    severity: 'success',
                                    summary: 'Success',
                                    detail: 'Approved carrier removed successfully',
                                });
                            },
                            error: () => {
                                this.messageService.add({
                                    severity: 'error',
                                    summary: 'Error',
                                    detail: 'Failed to remove approved carrier',
                                });
                            },
                        });
                }
            },
        });
    }
}
