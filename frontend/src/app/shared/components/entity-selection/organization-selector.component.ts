import { Component, OnInit, Input, Output, EventEmitter, inject, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { DropdownModule } from 'primeng/dropdown';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';
import { OrganizationType } from '@qc/shared/enums';

interface OrganizationOption {
    id: string;
    organizationName: string;
    organizationType: string;
    address?: string;
}

@Component({
    selector: 'qc-organization-selector',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        AutoCompleteModule,
        DropdownModule,
        Button,
        DialogModule,
    ],
    template: `
        <div class="form-field">
            <label class="block font-medium text-gray-700 mb-1">
                {{ label }}
                <span class="text-red-500" *ngIf="required">*</span>
            </label>
            <div *ngIf="!selectedOrganization()" class="space-y-3">
                <p-autoComplete
                    [formControl]="searchControl"
                    [suggestions]="filteredOrganizations()"
                    field="organizationName"
                    placeholder="Type to search for existing organizations..."
                    (completeMethod)="searchOrganizations($event)"
                    (onSelect)="onOrganizationSelected($event)"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    panelStyleClass="autocomplete-panel"
                    scrollHeight="200px"
                    [minLength]="2"
                    appendTo="body"
                    [disabled]="disabled"
                >
                    <ng-template let-organization pTemplate="item">
                        <div class="p-3 hover:bg-gray-50">
                            <div class="font-medium text-gray-900">{{ organization.organizationName }}</div>
                            <div class="text-sm text-gray-500 mt-1">{{ organization.organizationType }}</div>
                            <div class="text-xs text-gray-400 mt-1" *ngIf="organization.address">
                                {{ organization.address }}
                            </div>
                        </div>
                    </ng-template>
                </p-autoComplete>
                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="openCreateModal()"
                        icon="pi pi-plus"
                        label="Add New Organization"
                        size="small"
                        [disabled]="disabled"
                    />
                </div>
            </div>
            <div *ngIf="selectedOrganization()" class="selected-item-container">
                <div class="selected-item">
                    <div class="flex justify-between items-start">
                        <div>
                            <div class="font-medium text-gray-900">{{ selectedOrganization()?.organizationName }}</div>
                            <div class="text-sm text-gray-500">{{ selectedOrganization()?.organizationType }}</div>
                            <div class="text-xs text-gray-400 mt-1" *ngIf="selectedOrganization()?.address">
                                {{ selectedOrganization()?.address }}
                            </div>
                        </div>
                        <p-button
                            severity="secondary"
                            variant="text"
                            (click)="clearSelection()"
                            icon="pi pi-times"
                            size="small"
                            [disabled]="disabled"
                        />
                    </div>
                </div>
            </div>
        </div>

        <!-- Create Organization Modal -->
        <p-dialog
            [(visible)]="showCreateModal"
            [modal]="true"
            [style]="{ width: '50vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Create New Organization"
            styleClass="p-dialog-header-minimize"
        >
            <form [formGroup]="createForm" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Organization Name * </label>
                        <input
                            pInputText
                            formControlName="organizationName"
                            placeholder="Enter organization name"
                            class="w-full"
                            [class.ng-invalid]="hasCreateFieldError('organizationName')"
                        />
                        <div *ngIf="getCreateFieldError('organizationName')" class="error-message">
                            {{ getCreateFieldError('organizationName') }}
                        </div>
                    </div>

                    <div>
                        <label class="block font-medium text-gray-700 mb-2"> Organization Type * </label>
                        <p-dropdown
                            formControlName="organizationType"
                            [options]="organizationTypes"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select type"
                            class="w-full"
                            [class.ng-invalid]="hasCreateFieldError('organizationType')"
                        >
                        </p-dropdown>
                        <div *ngIf="getCreateFieldError('organizationType')" class="error-message">
                            {{ getCreateFieldError('organizationType') }}
                        </div>
                    </div>

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2"> Address </label>
                        <textarea
                            pTextarea
                            formControlName="address"
                            placeholder="Enter organization address"
                            rows="3"
                            class="w-full"
                        >
                        </textarea>
                    </div>
                </div>
            </form>

            <div class="flex justify-end gap-2 mt-6">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="closeCreateModal()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    severity="primary"
                    (click)="saveNewOrganization()"
                    label="Create Organization"
                    size="small"
                    [disabled]="!createForm.valid"
                />
            </div>
        </p-dialog>
    `,
    styles: [
        `
            :host ::ng-deep .autocomplete-panel {
                z-index: 9999 !important;
                box-shadow:
                    0 4px 6px -1px rgba(0, 0, 0, 0.1),
                    0 2px 4px -1px rgba(0, 0, 0, 0.06);
                border: 1px solid #e5e7eb;
                border-radius: 0.375rem;
                background: white;
            }

            :host ::ng-deep .p-autocomplete-panel {
                z-index: 9999 !important;
            }

            .selected-item-container {
                /* Remove extra spacing */
            }

            .selected-item {
                padding: 0.75rem;
                border: 1px solid #d1d5db;
                border-radius: 0.375rem;
                background: white;
                transition: border-color 0.2s ease;
            }

            .selected-item:hover {
                border-color: #9ca3af;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }
        `,
    ],
})
export class OrganizationSelectorComponent implements OnInit, OnDestroy {
    @Input() label: string = 'Organization';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() initialValue: OrganizationOption | null = null;
    @Output() organizationSelected = new EventEmitter<OrganizationOption>();
    @Output() organizationCleared = new EventEmitter<void>();

    private clientRecordsService = inject(ClientRecordsService);
    private fb = inject(FormBuilder);
    private destroy$ = new Subject<void>();

    selectedOrganization = signal<OrganizationOption | null>(null);
    allOrganizations = signal<OrganizationOption[]>([]);
    filteredOrganizations = signal<OrganizationOption[]>([]);

    searchControl = new FormControl('');
    createForm!: FormGroup;
    showCreateModal = false;

    organizationTypes = [
        { label: 'Client', value: OrganizationType.CLIENT },
        { label: 'Importer', value: OrganizationType.IMPORTER },
        { label: 'Distributor', value: OrganizationType.DISTRIBUTOR },
        { label: 'Wholesaler', value: OrganizationType.WHOLESALER },
        { label: 'Marketing Authorization Holder (MAH)', value: OrganizationType.MAH },
        { label: 'Third Party Logistics', value: OrganizationType.THIRD_PARTY_LOGISTICS },
        { label: 'Fabricator', value: OrganizationType.FABRICATOR },
        { label: 'Primary Packager', value: OrganizationType.PRIMARY_PACKAGER },
        { label: 'Secondary Packager', value: OrganizationType.SECONDARY_PACKAGER },
        { label: 'Packager/Labeler', value: OrganizationType.PACKAGER_LABELER },
        { label: 'Tester', value: OrganizationType.TESTER },
        { label: 'Manufacturer', value: OrganizationType.MANUFACTURER },
        { label: 'Supplier', value: OrganizationType.SUPPLIER },
        { label: 'Labeller', value: OrganizationType.LABELLER },
    ];

    ngOnInit(): void {
        this.setupCreateForm();
        this.loadOrganizations();

        if (this.initialValue) {
            this.selectedOrganization.set(this.initialValue);
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private setupCreateForm(): void {
        this.createForm = this.fb.group({
            organizationName: ['', [Validators.required, Validators.maxLength(255)]],
            organizationType: ['', [Validators.required]],
            address: ['', [Validators.maxLength(500)]],
        });
    }

    private loadOrganizations(): void {
        this.clientRecordsService
            .getAllOrganizations()
            .pipe(takeUntil(this.destroy$))
            .subscribe((organizations: any[]) => {
                const organizationOptions = organizations.map((org: any) => ({
                    id: org.id,
                    organizationName: org.organizationName,
                    organizationType: org.organizationType,
                    address: org.address,
                }));
                this.allOrganizations.set(organizationOptions);
            });
    }

    searchOrganizations(event: any): void {
        const query = event.query?.toLowerCase() || '';
        const filtered = this.allOrganizations().filter(
            (organization) =>
                organization.organizationName.toLowerCase().includes(query) ||
                organization.organizationType.toLowerCase().includes(query),
        );
        this.filteredOrganizations.set(filtered);
    }

    onOrganizationSelected(event: any): void {
        const organization: OrganizationOption = event.value || event;
        this.selectedOrganization.set(organization);
        this.organizationSelected.emit(organization);
    }

    clearSelection(): void {
        this.selectedOrganization.set(null);
        this.searchControl.setValue('');
        this.organizationCleared.emit();
    }

    openCreateModal(): void {
        this.showCreateModal = true;
        this.createForm.reset();
    }

    closeCreateModal(): void {
        this.showCreateModal = false;
        this.createForm.reset();
    }

    saveNewOrganization(): void {
        if (this.createForm.valid) {
            const organizationData = this.createForm.value;

            this.clientRecordsService
                .createOrganization(organizationData)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (newOrganization: any) => {
                        const newOrgOption: OrganizationOption = {
                            id: newOrganization.id,
                            organizationName: newOrganization.organizationName,
                            organizationType: newOrganization.organizationType,
                            address: newOrganization.address,
                        };

                        // Update organizations list
                        const currentOrgs = this.allOrganizations();
                        this.allOrganizations.set([...currentOrgs, newOrgOption]);

                        // Select the new organization
                        this.selectedOrganization.set(newOrgOption);
                        this.organizationSelected.emit(newOrgOption);

                        // Close modal
                        this.closeCreateModal();
                    },
                    error: (error) => {
                        console.error('Error creating organization:', error);
                    },
                });
        }
    }

    hasCreateFieldError(fieldName: string): boolean {
        const field = this.createForm.get(fieldName);
        return !!(field && field.invalid && (field.dirty || field.touched));
    }

    getCreateFieldError(fieldName: string): string | null {
        const field = this.createForm.get(fieldName);
        if (field && field.errors && (field.dirty || field.touched)) {
            if (field.errors['required']) {
                return `${fieldName} is required`;
            }
            if (field.errors['maxlength']) {
                return `${fieldName} is too long`;
            }
        }
        return null;
    }
}
