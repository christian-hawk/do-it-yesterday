import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { CalendarModule } from 'primeng/calendar';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from 'primeng/api';
import { MessageService } from 'primeng/api';
import { Subject, takeUntil } from 'rxjs';
import {
    ProductTestingRequirementsResponseDto,
    ProductTestingRequirementsService,
} from '@/app/core/services/product-testing-requirements.service';
import { OrganizationResponseDto } from '@qc/shared/dto';
import { OrganizationSelectorComponent } from '@/app/shared/components/entity-selection/organization-selector.component';

@Component({
    selector: 'qc-product-testing-requirements',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        TableModule,
        ButtonModule,
        DialogModule,
        InputTextModule,
        TextareaModule,
        CheckboxModule,
        CalendarModule,
        ConfirmDialogModule,
        ToastModule,
        OrganizationSelectorComponent,
    ],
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
                        <th>Test Type</th>
                        <th>Required</th>
                        <th>Frequency</th>
                        <th>UIC Required</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.testType || '-' }}</td>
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
                        <td colspan="5" class="text-center p-4 text-gray-500">No testing requirements defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-dialog
            header="Testing Requirement"
            [(visible)]="showTestingRequirementDialog"
            [modal]="true"
            [style]="{ width: '600px' }"
            [closable]="true"
        >
            <form [formGroup]="testingRequirementForm" class="space-y-4">
                <div>
                    <label class="block mb-2">Test Type *</label>
                    <input
                        pInputText
                        formControlName="testType"
                        placeholder="e.g. Heavy Metals, Microbiological"
                        class="w-full"
                    />
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block mb-2">Is Required</label>
                        <p-checkbox formControlName="isRequired" binary="true" />
                    </div>
                    <div>
                        <label class="block mb-2">UIC Required</label>
                        <p-checkbox formControlName="uicRequired" binary="true" />
                    </div>
                </div>

                <div>
                    <label class="block mb-2">Frequency</label>
                    <input
                        pInputText
                        formControlName="frequency"
                        placeholder="e.g. Annually for first lot"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block mb-2">Testing Organization</label>
                    <qc-organization-selector
                        label=""
                        [required]="false"
                        [initialValue]="selectedTestingOrganization() || null"
                        (organizationSelected)="onTestingOrganizationSelected($event)"
                        (organizationCleared)="onTestingOrganizationCleared()"
                    />
                </div>

                <div>
                    <label class="block mb-2">UIC Exempt Reason</label>
                    <textarea
                        pInputTextarea
                        formControlName="uicExemptReason"
                        placeholder="Reason for UIC exemption"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block mb-2">UI Cert Expiry Date</label>
                        <p-calendar formControlName="uiCertExpiryDate" dateFormat="yy-mm-dd" class="w-full" />
                    </div>
                    <div>
                        <label class="block mb-2">Certificate Validation Date</label>
                        <p-calendar formControlName="certificateValidationDate" dateFormat="yy-mm-dd" class="w-full" />
                    </div>
                </div>

                <div>
                    <label class="block mb-2">Exemption Notes</label>
                    <textarea
                        pInputTextarea
                        formControlName="exemptionNotes"
                        placeholder="Notes on exemptions"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block mb-2">Comments</label>
                    <textarea
                        pInputTextarea
                        formControlName="comments"
                        placeholder="Additional comments"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    label="Cancel"
                    severity="secondary"
                    variant="outlined"
                    (onClick)="onTestingRequirementCancel()"
                />
                <p-button
                    label="Save"
                    severity="primary"
                    (onClick)="onTestingRequirementSubmit()"
                    [disabled]="!testingRequirementForm.valid"
                />
            </div>
        </p-dialog>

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

    private fb = inject(FormBuilder);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    testingRequirementForm!: FormGroup;
    showTestingRequirementDialog = false;
    selectedTestingOrganization = signal<OrganizationResponseDto | null>(null);
    currentEditingItem: ProductTestingRequirementsResponseDto | null = null;

    get displayedRequirements(): ProductTestingRequirementsResponseDto[] {
        return this.isCreateMode ? this.localRequirements : this.serverRequirements;
    }

    ngOnInit() {
        this.initializeForm();
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.testingRequirementForm = this.fb.group({
            testType: ['', [Validators.required]], // Required field from backend
            isRequired: [true],
            frequency: [''],
            testingOrganizationId: [''],
            uicRequired: [false],
            uicExemptReason: [''],
            uiCertExpiryDate: [''],
            certificateValidationDate: [''],
            exemptionNotes: [''],
            comments: [''],
        });
    }

    openTestingRequirementDialog(): void {
        this.currentEditingItem = null;
        this.testingRequirementForm.reset();
        this.selectedTestingOrganization.set(null);
        this.showTestingRequirementDialog = true;
    }

    editTestingRequirement(item: ProductTestingRequirementsResponseDto): void {
        this.currentEditingItem = item;
        this.testingRequirementForm.patchValue({
            testType: item.testType,
            isRequired: item.isRequired,
            frequency: item.frequency,
            testingOrganizationId: item.testingOrganizationId,
            uicRequired: item.uicRequired,
            uicExemptReason: item.uicExemptReason,
            uiCertExpiryDate: item.uiCertExpiryDate,
            certificateValidationDate: item.certificateValidationDate,
            exemptionNotes: item.exemptionNotes,
            comments: item.comments,
        });

        if (item.testingOrganizationId) {
            this.selectedTestingOrganization.set({ id: item.testingOrganizationId } as OrganizationResponseDto);
        } else {
            this.selectedTestingOrganization.set(null);
        }

        this.showTestingRequirementDialog = true;
    }

    onTestingRequirementSubmit(): void {
        if (this.testingRequirementForm.valid) {
            const formValue = this.testingRequirementForm.value;

            if (this.isCreateMode || !this.productId) {
                // Create mode: add to local array
                const newTestingRequirement: ProductTestingRequirementsResponseDto = {
                    id: this.currentEditingItem?.id || 'temp-' + Date.now(),
                    productId: this.productId || '',
                    testType: formValue.testType || '',
                    isRequired: formValue.isRequired ?? true,
                    frequency: formValue.frequency || '',
                    testingOrganizationId: formValue.testingOrganizationId || '',
                    uicRequired: formValue.uicRequired ?? false,
                    uicExemptReason: formValue.uicExemptReason || '',
                    uiCertExpiryDate: formValue.uiCertExpiryDate || null,
                    certificateValidationDate: formValue.certificateValidationDate || null,
                    exemptionNotes: formValue.exemptionNotes || '',
                    comments: formValue.comments || '',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };

                this.localRequirementAdded.emit(newTestingRequirement);
            } else {
                // Edit mode: save to server
                if (this.currentEditingItem) {
                    // Update existing
                    const processedFormValue = {
                        ...formValue,
                        isRequired: formValue.isRequired ?? true,
                        uicRequired: formValue.uicRequired ?? false,
                        testingOrganizationId: formValue.testingOrganizationId || null,
                        uicExemptReason: formValue.uicExemptReason || null,
                        uiCertExpiryDate: formValue.uiCertExpiryDate || null,
                        certificateValidationDate: formValue.certificateValidationDate || null,
                        exemptionNotes: formValue.exemptionNotes || null,
                        comments: formValue.comments || null,
                    };

                    this.testingRequirementsService
                        .update(this.productId, this.currentEditingItem.id, processedFormValue)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: (updated: ProductTestingRequirementsResponseDto) => {
                                // Parent component should handle updating the serverRequirements array
                                console.log('Testing requirement updated:', updated);
                                this.serverRequirementUpdated.emit(updated);
                            },
                            error: (error: any) => console.error('Error updating testing requirement:', error),
                        });
                } else {
                    // Create new
                    const processedFormValue = {
                        ...formValue,
                        isRequired: formValue.isRequired ?? true,
                        uicRequired: formValue.uicRequired ?? false,
                        testingOrganizationId: formValue.testingOrganizationId || null,
                        uicExemptReason: formValue.uicExemptReason || null,
                        uiCertExpiryDate: formValue.uiCertExpiryDate || null,
                        certificateValidationDate: formValue.certificateValidationDate || null,
                        exemptionNotes: formValue.exemptionNotes || null,
                        comments: formValue.comments || null,
                    };

                    this.testingRequirementsService
                        .create(this.productId, processedFormValue)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: (created) => {
                                console.log('Testing requirement created:', created);
                                this.serverRequirementAdded.emit(created);
                                this.showTestingRequirementDialog = false;
                                this.testingRequirementForm.reset();
                                this.selectedTestingOrganization.set(null);
                            },
                            error: (error) => console.error('Error creating testing requirement:', error),
                        });
                }
            }

            this.showTestingRequirementDialog = false;
            this.testingRequirementForm.reset();
        }
    }

    onTestingRequirementCancel(): void {
        this.showTestingRequirementDialog = false;
        this.testingRequirementForm.reset();
        this.selectedTestingOrganization.set(null);
        this.currentEditingItem = null;
    }

    onTestingOrganizationSelected(organization: OrganizationResponseDto): void {
        this.selectedTestingOrganization.set(organization);
        const control = this.testingRequirementForm?.get('testingOrganizationId');
        if (control) {
            control.setValue(organization.id);
        }
    }

    onTestingOrganizationCleared(): void {
        this.selectedTestingOrganization.set(null);
        const control = this.testingRequirementForm?.get('testingOrganizationId');
        if (control) {
            control.setValue(null);
        }
    }

    removeTestingRequirement(id: string): void {
        const requirement = this.displayedRequirements.find((r) => r.id === id);
        const testType = requirement?.testType || 'this testing requirement';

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
