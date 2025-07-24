import { Component, OnInit, OnDestroy, Input, Output, EventEmitter, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { Subject, takeUntil } from 'rxjs';
import {
    ProductTestingRequirementsResponseDto,
    ProductTestingRequirementsService,
} from '@/app/core/services/product-testing-requirements.service';
import { ContactResponseDto } from '@qc/shared';
import { ContactSelectorComponent } from '@/app/shared/components/entity-selection/contact-selector.component';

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
        ContactSelectorComponent,
    ],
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
                [value]="displayedRequirements()"
                [loading]="loading"
                responsiveLayout="scroll"
                styleClass="p-datatable-sm"
            >
                <ng-template pTemplate="header">
                    <tr>
                        <th>Testing Requirements</th>
                        <th>Test Method</th>
                        <th>Acceptance Criteria</th>
                        <th>Frequency</th>
                        <th>Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.testingRequirements || '-' }}</td>
                        <td>{{ item.testingMethod || '-' }}</td>
                        <td>{{ item.acceptanceCriteria || '-' }}</td>
                        <td>{{ item.testingFrequency || '-' }}</td>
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

        <!-- Testing Requirements Dialog -->
        <p-dialog
            header="Testing Requirement"
            [(visible)]="showTestingRequirementDialog"
            [modal]="true"
            [style]="{ width: '600px' }"
            [closable]="true"
        >
            <form [formGroup]="testingRequirementForm" class="space-y-4">
                <div>
                    <label class="block mb-2">Testing Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="testingRequirements"
                        placeholder="Enter testing requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block mb-2">Testing Method *</label>
                    <input
                        pInputText
                        formControlName="testingMethod"
                        placeholder="Enter testing method"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block mb-2">Acceptance Criteria *</label>
                    <textarea
                        pInputTextarea
                        formControlName="acceptanceCriteria"
                        placeholder="Enter acceptance criteria"
                        rows="3"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block mb-2">Testing Frequency *</label>
                    <input
                        pInputText
                        formControlName="testingFrequency"
                        placeholder="Enter testing frequency"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block mb-2">Testing Location *</label>
                    <input
                        pInputText
                        formControlName="testingLocation"
                        placeholder="Enter testing location"
                        class="w-full"
                    />
                </div>

                <div>
                    <qc-contact-selector
                        label="Testing Contact"
                        [required]="false"
                        [initialValue]="selectedTestingContact() || null"
                        (contactSelected)="onTestingContactSelected($event)"
                        (contactCleared)="onTestingContactCleared()"
                    ></qc-contact-selector>
                </div>

                <div>
                    <label class="block mb-2">Retesting Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="retestingRequirements"
                        placeholder="Enter retesting requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block mb-2">Stability Study Requirements</label>
                    <textarea
                        pInputTextarea
                        formControlName="stabilityStudyRequirements"
                        placeholder="Enter stability study requirements"
                        rows="2"
                        class="w-full"
                    ></textarea>
                </div>

                <div>
                    <label class="block mb-2">Additional Testing Notes</label>
                    <textarea
                        pInputTextarea
                        formControlName="additionalTestingNotes"
                        placeholder="Enter additional testing notes"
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
    @Output() serverRequirementRemoved = new EventEmitter<string>();

    private fb = inject(FormBuilder);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private destroy$ = new Subject<void>();

    testingRequirementForm!: FormGroup;
    showTestingRequirementDialog = false;
    selectedTestingContact = signal<ContactResponseDto | null>(null);
    currentEditingItem: ProductTestingRequirementsResponseDto | null = null;

    displayedRequirements = () => {
        return this.isCreateMode ? this.localRequirements : this.serverRequirements;
    };

    ngOnInit() {
        this.initializeForm();
    }

    ngOnDestroy() {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm() {
        this.testingRequirementForm = this.fb.group({
            testingRequirements: [''],
            testingMethod: ['', [Validators.required]],
            testingFrequency: ['', [Validators.required]],
            acceptanceCriteria: ['', [Validators.required]],
            testingLocation: ['', [Validators.required]],
            testingContactId: [''],
            retestingRequirements: [''],
            stabilityStudyRequirements: [''],
            additionalTestingNotes: [''],
        });
    }

    openTestingRequirementDialog(): void {
        this.currentEditingItem = null;
        this.testingRequirementForm.reset();
        this.selectedTestingContact.set(null);
        this.showTestingRequirementDialog = true;
    }

    editTestingRequirement(item: ProductTestingRequirementsResponseDto): void {
        this.currentEditingItem = item;
        this.testingRequirementForm.patchValue({
            testingRequirements: item.testingRequirements,
            testingMethod: item.testingMethod,
            testingFrequency: item.testingFrequency,
            acceptanceCriteria: item.acceptanceCriteria,
            testingLocation: item.testingLocation,
            testingContactId: item.testingContactId,
            retestingRequirements: item.retestingRequirements,
            stabilityStudyRequirements: item.stabilityStudyRequirements,
            additionalTestingNotes: item.additionalTestingNotes,
        });

        if (item.testingContactId) {
            this.selectedTestingContact.set({ id: item.testingContactId } as ContactResponseDto);
        } else {
            this.selectedTestingContact.set(null);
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
                    testingRequirements: formValue.testingRequirements || '',
                    testingMethod: formValue.testingMethod || '',
                    testingFrequency: formValue.testingFrequency || '',
                    acceptanceCriteria: formValue.acceptanceCriteria || '',
                    testingLocation: formValue.testingLocation || '',
                    testingContactId: formValue.testingContactId || '',
                    retestingRequirements: formValue.retestingRequirements || '',
                    stabilityStudyRequirements: formValue.stabilityStudyRequirements || '',
                    additionalTestingNotes: formValue.additionalTestingNotes || '',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };

                this.localRequirementAdded.emit(newTestingRequirement);
            } else {
                // Edit mode: save to server
                if (this.currentEditingItem) {
                    // Update existing
                    this.testingRequirementsService
                        .update(this.productId, this.currentEditingItem.id, formValue)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: (updated: ProductTestingRequirementsResponseDto) => {
                                // Parent component should handle updating the serverRequirements array
                                console.log('Testing requirement updated:', updated);
                            },
                            error: (error: any) => console.error('Error updating testing requirement:', error),
                        });
                } else {
                    // Create new
                    this.testingRequirementsService
                        .create(this.productId, formValue)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: (created) => {
                                // Parent component should handle adding to serverRequirements array
                                console.log('Testing requirement created:', created);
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
        this.currentEditingItem = null;
    }

    removeTestingRequirement(id: string): void {
        if (this.isCreateMode) {
            this.localRequirementRemoved.emit(id);
        } else if (this.productId) {
            this.testingRequirementsService
                .deleteById(this.productId, id)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: () => {
                        this.serverRequirementRemoved.emit(id);
                    },
                    error: (error) => console.error('Error deleting testing requirement:', error),
                });
        }
    }

    onTestingContactSelected(contact: ContactResponseDto): void {
        this.selectedTestingContact.set(contact);
        const control = this.testingRequirementForm?.get('testingContactId');
        if (control) {
            control.setValue(contact.id);
        }
    }

    onTestingContactCleared(): void {
        this.selectedTestingContact.set(null);
        const control = this.testingRequirementForm?.get('testingContactId');
        if (control) {
            control.setValue(null);
        }
    }
}
