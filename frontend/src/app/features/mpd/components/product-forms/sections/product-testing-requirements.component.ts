import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from 'primeng/api';
import { MessageService } from 'primeng/api';
import { Dialog } from '@angular/cdk/dialog';
import { Subject, takeUntil } from 'rxjs';
import {
    ProductTestingRequirementsResponseDto,
    ProductTestingRequirementsService,
} from '@/app/core/services/product-testing-requirements.service';
import { OrganizationResponseDto } from '@qc/shared/dto';
import {
    AddTestingRequirementDialogComponent,
    TestingRequirementData,
} from '@/app/shared/components/dialogs/add-testing-requirement-dialog.component';

@Component({
    selector: 'qc-product-testing-requirements',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, TableModule, ButtonModule, ConfirmDialogModule, ToastModule],
    providers: [ConfirmationService, MessageService],
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-gray-800">Testing Requirements</h3>
                <p-button
                    label="Add Testing Requirement"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    size="small"
                    (onClick)="openTestingRequirementDialog()"
                />
            </div>

            <p-table
                [value]="displayedRequirements"
                [loading]="loading"
                responsiveLayout="scroll"
                styleClass="p-datatable-sm"
            >
                <ng-template pTemplate="header">
                    <tr>
                        <th>Test Method</th>
                        <th>Test Description</th>
                        <th>Test Specifications</th>
                        <th>Required</th>
                        <th>Frequency</th>
                        <th>UIC Required</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.testMethod || '-' }}</td>
                        <td>{{ item.testDescription || '-' }}</td>
                        <td>{{ item.testSpecifications || '-' }}</td>
                        <td>{{ item.isRequired ? 'Yes' : 'No' }}</td>
                        <td>{{ item.frequency || '-' }}</td>
                        <td>{{ item.uicRequired ? 'Yes' : 'No' }}</td>
                        <td>
                            <p-button
                                icon="pi pi-pencil"
                                size="small"
                                class="p-button-text mr-2"
                                (onClick)="editTestingRequirement(item)"
                            />
                            <p-button
                                icon="pi pi-trash"
                                size="small"
                                class="p-button-text p-button-danger"
                                (onClick)="removeTestingRequirement(item.id)"
                            />
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="8" class="text-center p-4 text-gray-500">No testing requirements defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />
    `,
})
export class ProductTestingRequirementsComponent implements OnInit, OnDestroy {
    @Input() productId: string | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() localRequirements: ProductTestingRequirementsResponseDto[] = [];
    @Input() serverRequirements: ProductTestingRequirementsResponseDto[] = [];
    @Input() loading: boolean = false;

    @Output() localRequirementAdded = new EventEmitter<ProductTestingRequirementsResponseDto>();
    @Output() localRequirementRemoved = new EventEmitter<string>();
    @Output() serverRequirementAdded = new EventEmitter<ProductTestingRequirementsResponseDto>();
    @Output() serverRequirementUpdated = new EventEmitter<ProductTestingRequirementsResponseDto>();
    @Output() serverRequirementRemoved = new EventEmitter<string>();

    private dialog = inject(Dialog);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    get displayedRequirements(): ProductTestingRequirementsResponseDto[] {
        return this.isCreateMode ? this.localRequirements : this.serverRequirements;
    }

    ngOnInit() {
        // No longer needed - form is handled in dialog
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openTestingRequirementDialog(): void {
        const dialogRef = this.dialog.open(AddTestingRequirementDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddTestingRequirementDialogComponent;

        componentInstance.testingRequirementAdded.subscribe((data: TestingRequirementData) => {
            if (this.isCreateMode || !this.productId) {
                const newTestingRequirement: ProductTestingRequirementsResponseDto = {
                    id: 'temp-' + Date.now(),
                    productId: this.productId || '',
                    testMethod: data.testMethod,
                    testDescription: data.testDescription || undefined,
                    testSpecifications: data.testSpecifications || undefined,
                    isRequired: data.isRequired,
                    frequency: data.frequency,
                    testingOrganizationId: data.testingOrganizationId || '',
                    uicRequired: data.uicRequired,
                    uicExemptReason: data.uicExemptReason || '',
                    uiCertExpiryDate: data.uiCertExpiryDate || undefined,
                    certificateValidationDate: data.certificateValidationDate || undefined,
                    testRevision: data.testRevision || undefined,
                    testValidation: data.testValidation || undefined,
                    testValidationApprovalDate: data.testValidationApprovalDate || undefined,
                    exemptionNotes: data.exemptionNotes || '',
                    comments: data.comments || '',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };

                this.localRequirementAdded.emit(newTestingRequirement);
                dialogRef.close();
            } else if (this.productId) {
                const processedData = {
                    productId: this.productId,
                    testMethod: data.testMethod,
                    testDescription: data.testDescription || undefined,
                    testSpecifications: data.testSpecifications || undefined,
                    isRequired: data.isRequired,
                    frequency: data.frequency,
                    testingOrganizationId: data.testingOrganizationId || undefined,
                    uicRequired: data.uicRequired,
                    uicExemptReason: data.uicExemptReason || undefined,
                    uiCertExpiryDate: data.uiCertExpiryDate || undefined,
                    certificateValidationDate: data.certificateValidationDate || undefined,
                    testRevision: data.testRevision || undefined,
                    testValidation: data.testValidation || undefined,
                    testValidationApprovalDate: data.testValidationApprovalDate || undefined,
                    exemptionNotes: data.exemptionNotes || undefined,
                    comments: data.comments || undefined,
                };

                this.testingRequirementsService
                    .create(this.productId, processedData)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (created) => {
                            this.serverRequirementAdded.emit(created);
                            dialogRef.close();
                        },
                        error: (error) => {
                            console.error('Error creating testing requirement:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to create testing requirement',
                            });
                        },
                    });
            }
        });
    }

    editTestingRequirement(item: ProductTestingRequirementsResponseDto): void {
        const dialogRef = this.dialog.open(AddTestingRequirementDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddTestingRequirementDialogComponent;

        // Pass initial data for editing
        componentInstance.initialData = item;

        componentInstance.testingRequirementAdded.subscribe((data: TestingRequirementData) => {
            if (this.isCreateMode) {
                // In create mode, update local array
                const updatedRequirement: ProductTestingRequirementsResponseDto = {
                    ...item,
                    testMethod: data.testMethod,
                    testDescription: data.testDescription || undefined,
                    testSpecifications: data.testSpecifications || undefined,
                    isRequired: data.isRequired,
                    frequency: data.frequency,
                    testingOrganizationId: data.testingOrganizationId || '',
                    uicRequired: data.uicRequired,
                    uicExemptReason: data.uicExemptReason || '',
                    uiCertExpiryDate: data.uiCertExpiryDate || undefined,
                    certificateValidationDate: data.certificateValidationDate || undefined,
                    testRevision: data.testRevision || undefined,
                    testValidation: data.testValidation || undefined,
                    testValidationApprovalDate: data.testValidationApprovalDate || undefined,
                    exemptionNotes: data.exemptionNotes || '',
                    comments: data.comments || '',
                    updatedAt: new Date(),
                };

                // Remove old and add updated
                this.localRequirementRemoved.emit(item.id);
                this.localRequirementAdded.emit(updatedRequirement);
                dialogRef.close();
            } else if (this.productId && data.id) {
                // In edit mode, update on server
                const processedData = {
                    testMethod: data.testMethod,
                    testDescription: data.testDescription || undefined,
                    testSpecifications: data.testSpecifications || undefined,
                    isRequired: data.isRequired,
                    frequency: data.frequency,
                    testingOrganizationId: data.testingOrganizationId || undefined,
                    uicRequired: data.uicRequired,
                    uicExemptReason: data.uicExemptReason || undefined,
                    uiCertExpiryDate: data.uiCertExpiryDate || undefined,
                    certificateValidationDate: data.certificateValidationDate || undefined,
                    testRevision: data.testRevision || undefined,
                    testValidation: data.testValidation || undefined,
                    testValidationApprovalDate: data.testValidationApprovalDate || undefined,
                    exemptionNotes: data.exemptionNotes || undefined,
                    comments: data.comments || undefined,
                };

                this.testingRequirementsService
                    .update(this.productId, data.id, processedData)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (updated) => {
                            this.serverRequirementUpdated.emit(updated);
                            dialogRef.close();
                            this.messageService.add({
                                severity: 'success',
                                summary: 'Success',
                                detail: 'Testing requirement updated successfully',
                            });
                        },
                        error: (error) => {
                            console.error('Error updating testing requirement:', error);
                            this.messageService.add({
                                severity: 'error',
                                summary: 'Error',
                                detail: 'Failed to update testing requirement',
                            });
                        },
                    });
            }
        });
    }

    removeTestingRequirement(id: string): void {
        const requirement = this.displayedRequirements.find((r) => r.id === id);
        const testType = requirement?.testMethod || 'this testing requirement';

        this.confirmationService.confirm({
            message: `Are you sure you want to remove "${testType}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                if (this.isCreateMode) {
                    this.localRequirementRemoved.emit(id);
                } else if (this.productId) {
                    this.testingRequirementsService
                        .deleteById(this.productId, id)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: () => {
                                this.serverRequirementRemoved.emit(id);
                                this.messageService.add({
                                    severity: 'success',
                                    summary: 'Success',
                                    detail: 'Testing requirement deleted successfully',
                                });
                            },
                            error: (error) => {
                                console.error('Error deleting testing requirement:', error);
                                this.messageService.add({
                                    severity: 'error',
                                    summary: 'Error',
                                    detail: 'Failed to delete testing requirement',
                                });
                            },
                        });
                }
            },
        });
    }
}
