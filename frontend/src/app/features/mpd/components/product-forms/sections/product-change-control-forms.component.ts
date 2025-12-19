import { Component, OnInit, OnDestroy, OnChanges, SimpleChanges, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { Dialog } from '@angular/cdk/dialog';
import { Subject, takeUntil } from 'rxjs';
import {
    ChangeControlFormsService,
    ChangeControlFormsResponseDto,
    CreateChangeControlFormsRequestDto,
} from '../../../../../core/services/change-control-forms.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import {
    AddChangeControlFormDialogComponent,
    ChangeControlFormData,
} from '@/app/shared/components/dialogs/add-change-control-form-dialog.component';

@Component({
    selector: 'qc-product-change-control-forms',
    standalone: true,
    imports: [CommonModule, ButtonModule, TableModule, ConfirmDialogModule, ToastModule],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold">Change Control Forms</h3>
                <p-button
                    *ngIf="!readonly"
                    (click)="openChangeControlFormDialog()"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    label="Add Change Control Form"
                    size="small"
                />
            </div>

            <p-table [value]="changeControlForms()" [responsive]="true" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>CCF Number</th>
                        <th>Description</th>
                        <th>Status</th>
                        <th>Date Opened</th>
                        <th>Date Closed</th>
                        <th *ngIf="!readonly" class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-ccf>
                    <tr>
                        <td>{{ ccf.ccfNumber || '-' }}</td>
                        <td>{{ ccf.description || '-' }}</td>
                        <td>{{ ccf.status || '-' }}</td>
                        <td>{{ ccf.dateOpened ? (ccf.dateOpened | date: 'short') : '-' }}</td>
                        <td>{{ ccf.dateClosed ? (ccf.dateClosed | date: 'short') : '-' }}</td>
                        <td *ngIf="!readonly">
                            <div class="flex">
                                <p-button
                                    icon="pi pi-pencil"
                                    size="small"
                                    class="p-button-text mr-2"
                                    (click)="editChangeControlForm(ccf)"
                                />
                                <p-button
                                    icon="pi pi-trash"
                                    size="small"
                                    class="p-button-text p-button-danger"
                                    (click)="deleteChangeControlForm(ccf)"
                                />
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td [attr.colspan]="readonly ? 5 : 6" class="text-center text-gray-500 py-4">
                            No change control forms found
                        </td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-confirmDialog></p-confirmDialog>
        <p-toast position="bottom-right"></p-toast>
    `,
})
export class ProductChangeControlFormsComponent implements OnInit, OnDestroy, OnChanges {
    @Input() productId: string | null = null;
    @Input() readonly: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localChangeControlForms: ChangeControlFormsResponseDto[] = [];
    @Input() serverChangeControlForms: ChangeControlFormsResponseDto[] = [];

    @Output() localChangeControlFormAdded = new EventEmitter<ChangeControlFormsResponseDto>();
    @Output() localChangeControlFormUpdated = new EventEmitter<ChangeControlFormsResponseDto>();
    @Output() localChangeControlFormRemoved = new EventEmitter<string>();
    @Output() serverChangeControlFormAdded = new EventEmitter<ChangeControlFormsResponseDto>();
    @Output() serverChangeControlFormUpdated = new EventEmitter<ChangeControlFormsResponseDto>();
    @Output() serverChangeControlFormRemoved = new EventEmitter<string>();

    private changeControlFormsService = inject(ChangeControlFormsService);
    private dialog = inject(Dialog);
    private destroy$ = new Subject<void>();
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);

    changeControlForms = signal<ChangeControlFormsResponseDto[]>([]);

    ngOnInit() {
        if (this.productId) {
            this.loadChangeControlForms();
        }
    }

    private createTempId(): string {
        return `temp_ccf_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    ngOnChanges(changes: SimpleChanges) {
        if (this.deferSave) {
            if (changes['localChangeControlForms']) {
                this.changeControlForms.set(
                    Array.isArray(this.localChangeControlForms) ? this.localChangeControlForms : [],
                );
            }
            return;
        }

        if (changes['productId'] && this.productId) {
            this.loadChangeControlForms();
        }
    }

    private loadChangeControlForms() {
        if (this.deferSave) {
            this.changeControlForms.set(Array.isArray(this.localChangeControlForms) ? this.localChangeControlForms : []);
            return;
        }

        if (this.productId) {
            this.changeControlFormsService
                .getByProductId(this.productId!)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (forms: ChangeControlFormsResponseDto[]) => {
                        this.changeControlForms.set(forms);
                    },
                    error: (error: any) => {
                        console.error('Error loading change control forms:', error);
                    },
                });
        }
    }

    openChangeControlFormDialog() {
        const dialogRef = this.dialog.open(AddChangeControlFormDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddChangeControlFormDialogComponent;

        componentInstance.changeControlFormAdded
            .pipe(takeUntil(this.destroy$))
            .subscribe((data: ChangeControlFormData) => {
                this.handleChangeControlFormAdded(data);
            });
    }

    editChangeControlForm(ccf: ChangeControlFormsResponseDto) {
        const dialogRef = this.dialog.open(AddChangeControlFormDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddChangeControlFormDialogComponent;

        componentInstance.initialData = ccf;

        componentInstance.changeControlFormAdded
            .pipe(takeUntil(this.destroy$))
            .subscribe((data: ChangeControlFormData) => {
                this.handleChangeControlFormAdded(data);
            });
    }

    private handleChangeControlFormAdded(data: ChangeControlFormData) {
        const requestData: CreateChangeControlFormsRequestDto = {
            ...data,
            productId: this.productId!,
            dateOpened: data.dateOpened ? (data.dateOpened.toISOString().split('T')[0] as any) : undefined,
            dateClosed: data.dateClosed ? (data.dateClosed.toISOString().split('T')[0] as any) : undefined,
        };

        if (this.deferSave) {
            const localCcf: ChangeControlFormsResponseDto = {
                id: data.id || this.createTempId(),
                productId: this.productId as any,
                ccfNumber: (data.ccfNumber as any) || '',
                description: data.description as any,
                status: data.status as any,
                dateOpened: data.dateOpened as any,
                dateClosed: data.dateClosed as any,
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            if (data.id) {
                this.localChangeControlFormUpdated.emit(localCcf);
            } else {
                this.localChangeControlFormAdded.emit(localCcf);
            }

            return;
        }

        if (data.id) {
            this.changeControlFormsService
                .update(this.productId!, data.id, requestData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (updated: any) => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Change control form updated successfully',
                        });
                        this.loadChangeControlForms();
                        if (updated) {
                            this.serverChangeControlFormUpdated.emit(updated);
                        }
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to update change control form',
                        });
                    },
                });
        } else {
            this.changeControlFormsService
                .create(requestData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (created: any) => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Change control form created successfully',
                        });
                        this.loadChangeControlForms();
                        if (created) {
                            this.serverChangeControlFormAdded.emit(created);
                        }
                    },
                    error: (error) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to create change control form',
                        });
                    },
                });
        }
    }

    deleteChangeControlForm(ccf: ChangeControlFormsResponseDto) {
        if (this.deferSave) {
            this.confirmationService.confirm({
                message: `Are you sure you want to delete change control form "${ccf.ccfNumber || ccf.id}"?`,
                header: 'Confirm Delete',
                icon: 'pi pi-exclamation-triangle',
                acceptButtonStyleClass: 'p-button-danger',
                accept: () => {
                    this.localChangeControlFormRemoved.emit(ccf.id);
                },
            });
            return;
        }

        this.confirmationService.confirm({
            message: `Are you sure you want to delete change control form "${ccf.ccfNumber || ccf.id}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.changeControlFormsService.delete(this.productId!, ccf.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Change control form deleted successfully',
                        });
                        this.loadChangeControlForms();
                        this.serverChangeControlFormRemoved.emit(ccf.id);
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete change control form',
                        });
                    },
                });
            },
        });
    }
}
