import { Component, OnInit, OnDestroy, OnChanges, SimpleChanges, Input, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { Dialog } from '@angular/cdk/dialog';
import { Subject, takeUntil } from 'rxjs';
import {
    DeviationsService,
    DeviationsResponseDto,
    CreateDeviationsRequestDto,
} from '../../../../../core/services/deviations.service';
import { ConfirmationService } from 'primeng/api';
import { MessageService } from 'primeng/api';
import {
    AddDeviationDialogComponent,
    DeviationData,
} from '@/app/shared/components/dialogs/add-deviation-dialog.component';

@Component({
    selector: 'qc-product-deviations',
    standalone: true,
    imports: [CommonModule, ButtonModule, TableModule, ConfirmDialogModule, ToastModule],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold">Deviations</h3>
                <p-button
                    *ngIf="!readonly"
                    (click)="openDeviationDialog()"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    label="Add Deviation"
                    size="small"
                />
            </div>

            <p-table [value]="deviations()" [responsive]="true" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Deviation Number</th>
                        <th>Description</th>
                        <th>Status</th>
                        <th>Date Opened</th>
                        <th>Date Closed</th>
                        <th>Impact</th>
                        <th *ngIf="!readonly" class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-deviation>
                    <tr>
                        <td>{{ deviation.deviationNumber || '-' }}</td>
                        <td>{{ deviation.description || '-' }}</td>
                        <td>{{ deviation.status || '-' }}</td>
                        <td>{{ deviation.dateOpened ? (deviation.dateOpened | date: 'short') : '-' }}</td>
                        <td>{{ deviation.dateClosed ? (deviation.dateClosed | date: 'short') : '-' }}</td>
                        <td>{{ deviation.impact || '-' }}</td>
                        <td *ngIf="!readonly">
                            <div class="flex">
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (click)="editDeviation(deviation)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (click)="deleteDeviation(deviation)"
                                />
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td [attr.colspan]="readonly ? 6 : 7" class="text-center text-gray-500 py-4">
                            No deviations found
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-confirmDialog></p-confirmDialog>
        <p-toast position="bottom-right"></p-toast>
    `,
})
export class ProductDeviationsComponent implements OnInit, OnDestroy, OnChanges {
    @Input() productId: string | null = null;
    @Input() readonly: boolean = false;

    private deviationsService = inject(DeviationsService);
    private dialog = inject(Dialog);
    private destroy$ = new Subject<void>();
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);

    deviations = signal<DeviationsResponseDto[]>([]);

    ngOnInit() {
        if (this.productId) {
            this.loadDeviations();
        }
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['productId'] && this.productId) {
            this.loadDeviations();
        }
    }

    private loadDeviations() {
        if (this.productId) {
            this.deviationsService
                .getByProductId(this.productId!)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (deviations: DeviationsResponseDto[]) => {
                        this.deviations.set(deviations);
                    },
                    error: (error: any) => {
                        console.error('Error loading deviations:', error);
                    },
                });
        }
    }

    openDeviationDialog() {
        const dialogRef = this.dialog.open(AddDeviationDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddDeviationDialogComponent;

        componentInstance.deviationAdded.pipe(takeUntil(this.destroy$)).subscribe((data: DeviationData) => {
            this.handleDeviationAdded(data);
        });
    }

    editDeviation(deviation: DeviationsResponseDto) {
        const dialogRef = this.dialog.open(AddDeviationDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddDeviationDialogComponent;

        componentInstance.initialData = deviation;

        componentInstance.deviationAdded.pipe(takeUntil(this.destroy$)).subscribe((data: DeviationData) => {
            this.handleDeviationAdded(data);
        });
    }

    private handleDeviationAdded(data: DeviationData) {
        const requestData: CreateDeviationsRequestDto = {
            ...data,
            productId: this.productId!,
            dateOpened: data.dateOpened ? (data.dateOpened.toISOString().split('T')[0] as any) : undefined,
            dateClosed: data.dateClosed ? (data.dateClosed.toISOString().split('T')[0] as any) : undefined,
        };

        if (data.id) {
            this.deviationsService
                .update(this.productId!, data.id, requestData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Deviation updated successfully',
                        });
                        this.loadDeviations();
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to update deviation',
                        });
                    },
                });
        } else {
            this.deviationsService
                .create(requestData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Deviation created successfully',
                        });
                        this.loadDeviations();
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to create deviation',
                        });
                    },
                });
        }
    }

    deleteDeviation(deviation: DeviationsResponseDto) {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete deviation "${deviation.deviationNumber || deviation.id}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.deviationsService.delete(this.productId!, deviation.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Deviation deleted successfully',
                        });
                        this.loadDeviations();
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete deviation',
                        });
                    },
                });
            },
        });
    }
}
