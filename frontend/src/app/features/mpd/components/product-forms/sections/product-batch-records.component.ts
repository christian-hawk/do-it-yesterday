import { Component, OnInit, OnDestroy, OnChanges, SimpleChanges, Input, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { Dialog } from '@angular/cdk/dialog';
import { Subject, takeUntil } from 'rxjs';
import {
    BatchRecordsService,
    BatchRecordsResponseDto,
    CreateBatchRecordsRequestDto,
} from '../../../../../core/services/batch-records.service';
import { ConfirmationService } from 'primeng/api';
import { MessageService } from 'primeng/api';
import {
    AddBatchRecordDialogComponent,
    BatchRecordData,
} from '@/app/shared/components/dialogs/add-batch-record-dialog.component';

@Component({
    selector: 'qc-product-batch-records',
    standalone: true,
    imports: [CommonModule, ButtonModule, TableModule, ConfirmDialogModule, ToastModule],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold">Batch Records</h3>
                <p-button
                    *ngIf="!readonly"
                    (click)="openBatchRecordDialog()"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    label="Add Batch Record"
                    size="small"
                />
            </div>

            <p-table [value]="batchRecords()" [responsive]="true" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Batch Number</th>
                        <th>Quantity</th>
                        <th>Manufacture Date</th>
                        <th>Expiry Date</th>
                        <th>Status</th>
                        <th>Released Date</th>
                        <th *ngIf="!readonly" class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-record>
                    <tr>
                        <td>{{ record.batchNumber || '-' }}</td>
                        <td>{{ record.quantity || '-' }}</td>
                        <td>{{ record.manufactureDate ? (record.manufactureDate | date: 'short') : '-' }}</td>
                        <td>{{ record.expiryDate ? (record.expiryDate | date: 'short') : '-' }}</td>
                        <td>{{ record.status || '-' }}</td>
                        <td>{{ record.releasedDate ? (record.releasedDate | date: 'short') : '-' }}</td>
                        <td *ngIf="!readonly">
                            <div class="flex">
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (click)="editBatchRecord(record)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (click)="deleteBatchRecord(record)"
                                />
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td [attr.colspan]="readonly ? 6 : 7" class="text-center text-gray-500 py-4">
                            No batch records found
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-confirmDialog></p-confirmDialog>
        <p-toast position="bottom-right"></p-toast>
    `,
})
export class ProductBatchRecordsComponent implements OnInit, OnDestroy, OnChanges {
    @Input() productId: string | null = null;
    @Input() readonly: boolean = false;

    private batchRecordsService = inject(BatchRecordsService);
    private dialog = inject(Dialog);
    private destroy$ = new Subject<void>();
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);

    batchRecords = signal<BatchRecordsResponseDto[]>([]);

    ngOnInit() {
        if (this.productId) {
            this.loadBatchRecords();
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['productId'] && this.productId) {
            this.loadBatchRecords();
        }
    }

    private loadBatchRecords() {
        if (this.productId) {
            this.batchRecordsService
                .getByProductId(this.productId!)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (records: BatchRecordsResponseDto[]) => {
                        this.batchRecords.set(records);
                    },
                    error: (error: any) => {
                        console.error('Error loading batch records:', error);
                    },
                });
        }
    }

    openBatchRecordDialog() {
        const dialogRef = this.dialog.open(AddBatchRecordDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddBatchRecordDialogComponent;

        componentInstance.batchRecordAdded.pipe(takeUntil(this.destroy$)).subscribe((data: BatchRecordData) => {
            this.handleBatchRecordAdded(data);
        });
    }

    editBatchRecord(record: BatchRecordsResponseDto) {
        const dialogRef = this.dialog.open(AddBatchRecordDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddBatchRecordDialogComponent;

        componentInstance.initialData = record;

        componentInstance.batchRecordAdded.pipe(takeUntil(this.destroy$)).subscribe((data: BatchRecordData) => {
            this.handleBatchRecordAdded(data);
        });
    }

    private handleBatchRecordAdded(data: BatchRecordData) {
        const requestData: CreateBatchRecordsRequestDto = {
            ...data,
            productId: this.productId!,
            manufactureDate: data.manufactureDate
                ? (data.manufactureDate.toISOString().split('T')[0] as any)
                : undefined,
            expiryDate: data.expiryDate ? (data.expiryDate.toISOString().split('T')[0] as any) : undefined,
            releasedDate: data.releasedDate ? (data.releasedDate.toISOString().split('T')[0] as any) : undefined,
        };

        if (data.id) {
            this.batchRecordsService
                .update(this.productId!, data.id, requestData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Batch record updated successfully',
                        });
                        this.loadBatchRecords();
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to update batch record',
                        });
                    },
                });
        } else {
            this.batchRecordsService
                .create(requestData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Batch record created successfully',
                        });
                        this.loadBatchRecords();
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to create batch record',
                        });
                    },
                });
        }
    }

    deleteBatchRecord(record: BatchRecordsResponseDto) {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete batch record "${record.batchNumber || record.id}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.batchRecordsService.delete(this.productId!, record.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Batch record deleted successfully',
                        });
                        this.loadBatchRecords();
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete batch record',
                        });
                    },
                });
            },
        });
    }
}
