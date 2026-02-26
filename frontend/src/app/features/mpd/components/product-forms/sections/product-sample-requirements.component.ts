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
    ProductSampleRequirementsResponseDto,
    ProductSampleRequirementsService,
} from '@/app/core/services/product-sample-requirements.service';
import {
    AddSampleRequirementDialogComponent,
    SampleRequirementData,
} from '@/app/shared/components/dialogs/add-sample-requirement-dialog.component';

@Component({
    selector: 'qc-product-sample-requirements',
    standalone: true,
    imports: [CommonModule, TableModule, ButtonModule, ConfirmDialogModule, ToastModule, DialogModule, AddSampleRequirementDialogComponent],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-gray-800">Sample Request Summary</h3>
                <p-button
                    label="Add Sample Requirement"
                    variant="outlined"
                    severity="contrast"
                    icon="pi pi-plus"
                    size="small"
                    (click)="openSampleRequirementDialog()"
                />
            </div>

            <p-table [value]="displayedRequirements" [loading]="loading" responsiveLayout="scroll" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Pkg. Size</th>
                        <th>QTY for Testing</th>
                        <th>QTY for ID Testing</th>
                        <th>QTY for Q&C</th>
                        <th>QTY for Retains</th>
                        <th>QTY for Other Samples</th>
                        <th>Notes</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.packageSize || '-' }}</td>
                        <td>{{ item.qtyForTesting || '-' }}</td>
                        <td>{{ item.qtyForIdTesting || '-' }}</td>
                        <td>{{ item.qtyForQc || '-' }}</td>
                        <td>{{ item.qtyForRetains || '-' }}</td>
                        <td>{{ item.qtyForOtherSamples || '-' }}</td>
                        <td>
                            <div class="text-sm">
                                <div *ngIf="item.noteForTesting" class="mb-1"><strong>Testing:</strong> {{ item.noteForTesting }}</div>
                                <div *ngIf="item.noteForIdTesting" class="mb-1"><strong>ID Testing:</strong> {{ item.noteForIdTesting }}</div>
                                <div *ngIf="item.noteForQc" class="mb-1"><strong>Q&C:</strong> {{ item.noteForQc }}</div>
                                <div *ngIf="item.noteForRetains" class="mb-1"><strong>Retains:</strong> {{ item.noteForRetains }}</div>
                                <div *ngIf="item.noteForOtherSamples" class="mb-1"><strong>Other:</strong> {{ item.noteForOtherSamples }}</div>
                                <div *ngIf="item.notes">{{ item.notes }}</div>
                                <span *ngIf="!item.noteForTesting && !item.noteForIdTesting && !item.noteForQc && !item.noteForRetains && !item.noteForOtherSamples && !item.notes">-</span>
                            </div>
                        </td>
                        <td>
                            <p-button
                                icon="pi pi-pencil"
                                size="small"
                                class="p-button-text mr-2"
                                (click)="editSampleRequirement(item)"
                            />
                            <p-button
                                icon="pi pi-trash"
                                size="small"
                                class="p-button-text p-button-danger"
                                (click)="removeSampleRequirement(item.id)"
                            />
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="8" class="text-center p-4 text-gray-500">No sample requirements defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />

        <p-dialog
            [(visible)]="displayDialog"
            [header]="isEditMode ? 'Edit Sample Requirement' : 'Add Sample Requirement'"
            [modal]="true"
            [style]="{ width: '700px' }"
            [draggable]="false"
            [resizable]="false"
            styleClass="sample-requirement-dialog"
        >
            <qc-add-sample-requirement-dialog
                [isEditMode]="isEditMode"
                [initialData]="editingRequirement"
                (sampleRequirementAdded)="onSampleRequirementSubmitted($event)"
                (cancelled)="closeDialog()"
            />
        </p-dialog>
    `,
})
export class ProductSampleRequirementsComponent implements OnInit, OnDestroy {
    @Input() productId: string | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localRequirements: ProductSampleRequirementsResponseDto[] = [];
    @Input() serverRequirements: ProductSampleRequirementsResponseDto[] = [];
    @Input() loading: boolean = false;

    @Output() localRequirementAdded = new EventEmitter<ProductSampleRequirementsResponseDto>();
    @Output() localRequirementRemoved = new EventEmitter<string>();
    @Output() serverRequirementAdded = new EventEmitter<ProductSampleRequirementsResponseDto>();
    @Output() serverRequirementUpdated = new EventEmitter<ProductSampleRequirementsResponseDto>();
    @Output() serverRequirementRemoved = new EventEmitter<string>();

    private sampleRequirementsService = inject(ProductSampleRequirementsService);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    displayDialog = false;
    isEditMode = false;
    editingRequirement: SampleRequirementData | undefined = undefined;
    currentRequirementId: string | null = null;

    get displayedRequirements(): ProductSampleRequirementsResponseDto[] {
        return this.isCreateMode || this.deferSave ? this.localRequirements : this.serverRequirements;
    }

    ngOnInit() { }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openSampleRequirementDialog(): void {
        this.isEditMode = false;
        this.editingRequirement = undefined;
        this.currentRequirementId = null;
        this.displayDialog = true;
    }

    closeDialog(): void {
        this.displayDialog = false;
        this.isEditMode = false;
        this.editingRequirement = undefined;
        this.currentRequirementId = null;
    }

    onSampleRequirementSubmitted(data: SampleRequirementData): void {
        if (this.isEditMode && this.currentRequirementId) {
            // Handle update
            if (this.productId && !this.isCreateMode && !this.deferSave) {
                this.sampleRequirementsService
                    .update(this.productId, this.currentRequirementId, data)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (updated) => {
                            this.serverRequirementUpdated.emit(updated);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Sample requirement updated successfully',
                            });
                            this.closeDialog();
                        },
                        error: (error) => {
                            console.error('Error updating sample requirement:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to update sample requirement',
                            });
                        },
                    });
            }
            if (this.isCreateMode || this.deferSave) {
                const existing = this.displayedRequirements.find((r) => r.id === this.currentRequirementId);
                const updatedRequirement: ProductSampleRequirementsResponseDto = {
                    ...(existing as any),
                    id: this.currentRequirementId,
                    productId: this.productId || '',
                    packageSize: data.packageSize,
                    qtyForTesting: data.qtyForTesting,
                    qtyForIdTesting: data.qtyForIdTesting,
                    qtyForQc: data.qtyForQc,
                    qtyForRetains: data.qtyForRetains,
                    qtyForOtherSamples: data.qtyForOtherSamples,
                    noteForTesting: data.noteForTesting || '',
                    noteForIdTesting: data.noteForIdTesting || '',
                    noteForQc: data.noteForQc || '',
                    noteForRetains: data.noteForRetains || '',
                    noteForOtherSamples: data.noteForOtherSamples || '',
                    notes: data.notes || '',
                    updatedAt: new Date(),
                };

                this.localRequirementRemoved.emit(this.currentRequirementId);
                this.localRequirementAdded.emit(updatedRequirement);
                this.closeDialog();
            }
        } else {
            // Handle create
            if (this.isCreateMode || this.deferSave || !this.productId) {
                const newSampleRequirement: ProductSampleRequirementsResponseDto = {
                    id: 'temp-' + Date.now(),
                    productId: this.productId || '',
                    packageSize: data.packageSize,
                    qtyForTesting: data.qtyForTesting,
                    qtyForIdTesting: data.qtyForIdTesting,
                    qtyForQc: data.qtyForQc,
                    qtyForRetains: data.qtyForRetains,
                    qtyForOtherSamples: data.qtyForOtherSamples,
                    noteForTesting: data.noteForTesting || '',
                    noteForIdTesting: data.noteForIdTesting || '',
                    noteForQc: data.noteForQc || '',
                    noteForRetains: data.noteForRetains || '',
                    noteForOtherSamples: data.noteForOtherSamples || '',
                    notes: data.notes || '',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };

                this.localRequirementAdded.emit(newSampleRequirement);
                this.closeDialog();
            } else if (this.productId) {
                this.sampleRequirementsService
                    .create(this.productId, data)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (requirement) => {
                            this.serverRequirementAdded.emit(requirement);
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Sample requirement added successfully',
                            });
                            this.closeDialog();
                        },
                        error: (error) => {
                            console.error('Error adding sample requirement:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to add sample requirement',
                            });
                        },
                    });
            }
        }
    }

    editSampleRequirement(requirement: ProductSampleRequirementsResponseDto): void {
        this.isEditMode = true;
        this.currentRequirementId = requirement.id;
        this.editingRequirement = {
            packageSize: requirement.packageSize,
            qtyForTesting: requirement.qtyForTesting,
            qtyForIdTesting: requirement.qtyForIdTesting,
            qtyForQc: requirement.qtyForQc,
            qtyForRetains: requirement.qtyForRetains,
            qtyForOtherSamples: requirement.qtyForOtherSamples,
            noteForTesting: requirement.noteForTesting,
            noteForIdTesting: requirement.noteForIdTesting,
            noteForQc: requirement.noteForQc,
            noteForRetains: requirement.noteForRetains,
            noteForOtherSamples: requirement.noteForOtherSamples,
            notes: requirement.notes,
        };
        this.displayDialog = true;
    }

    removeSampleRequirement(requirementId: string): void {
        this.confirmationService.confirm({
            message: 'Are you sure you want to remove this sample requirement?',
            header: 'Confirm Deletion',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                if (this.isCreateMode || this.deferSave || requirementId.startsWith('temp-')) {
                    this.localRequirementRemoved.emit(requirementId);
                } else if (this.productId) {
                    this.sampleRequirementsService
                        .delete(this.productId, requirementId)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: () => {
                                this.serverRequirementRemoved.emit(requirementId);
                                this.messageService.add({
                                    severity: 'success',
                                    summary: 'Success',
                                    detail: 'Sample requirement removed successfully',
                                });
                            },
                            error: (error) => {
                                console.error('Error removing sample requirement:', error);
                                this.messageService.add({
                                    severity: 'error',
                                    summary: 'Error',
                                    detail: 'Failed to remove sample requirement',
                                });
                            },
                        });
                }
            },
        });
    }
}
