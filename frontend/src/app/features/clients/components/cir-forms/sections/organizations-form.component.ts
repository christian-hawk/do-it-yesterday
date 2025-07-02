import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { DropdownModule } from 'primeng/dropdown';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

enum OrganizationFormMode {
    SEARCH = 'search',
    CREATE = 'create',
    DISPLAY = 'display',
}

interface OrganizationOption {
    id: string;
    organizationName: string;
    organizationType: string;
    address?: string;
    delNumber?: string;
    nhpSiteLicence?: string;
    mdelNumber?: string;
    dealersLicence?: string;
    notes?: string;
}

@Component({
    selector: 'qc-organizations-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        AutoCompleteModule,
        Button,
        CardModule,
        DropdownModule,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="mode() === 'search'" class="space-y-6">
                <div class="space-y-3">
                    <div class="relative">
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
                        >
                            <ng-template let-organization pTemplate="item">
                                <div class="p-3 hover:bg-gray-50">
                                    <div class="font-medium text-gray-900">{{ organization.organizationName }}</div>
                                    <div class="text-sm text-gray-500 mt-1">{{ organization.organizationType }}</div>
                                </div>
                            </ng-template>
                        </p-autoComplete>
                    </div>
                </div>

                <div class="text-center">
                    <p-button
                        severity="secondary"
                        variant="outlined"
                        (click)="switchToCreateMode()"
                        icon="pi pi-plus"
                        label="Add New Organization"
                        size="small"
                    />
                </div>
            </div>

            <div *ngIf="mode() === 'display'" class="space-y-4">
                <div class="flex justify-between items-start mb-4">
                    <h3 class="text-lg font-semibold text-gray-800">{{ selectedOrganization()?.organizationName }}</h3>
                    <p-button
                        severity="danger"
                        variant="text"
                        size="small"
                        icon="pi pi-times"
                        (click)="removeOrganization()"
                        class="ml-2"
                    />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-1">Organization Type</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.organizationType }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.address" class="md:col-span-2">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Address</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.address }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.delNumber">
                        <label class="block text-sm font-medium text-gray-700 mb-1">DEL Number</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.delNumber }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.nhpSiteLicence">
                        <label class="block text-sm font-medium text-gray-700 mb-1">NHP Site Licence</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.nhpSiteLicence }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.mdelNumber">
                        <label class="block text-sm font-medium text-gray-700 mb-1">MDEL Number</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.mdelNumber }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.dealersLicence">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Dealer's Licence</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.dealersLicence }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.notes" class="md:col-span-2">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                        <div class="text-gray-900">{{ selectedOrganization()?.notes }}</div>
                    </div>
                </div>
            </div>

            <div *ngIf="mode() === 'create'" class="space-y-4">
                <p-button
                    severity="secondary"
                    variant="outlined"
                    (click)="switchToSearchMode()"
                    icon="pi pi-arrow-left"
                    label="Back to Search"
                    size="small"
                    styleClass="mb-4"
                />

                <form [formGroup]="form" class="space-y-6">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Organization Name *</label>
                            <input
                                pInputText
                                formControlName="organizationName"
                                placeholder="Enter organization name"
                                class="w-full"
                                [class.ng-invalid]="hasFieldError('organizationName')"
                            />
                            <div *ngIf="getFieldError('organizationName')" class="error-message">
                                {{ getFieldError('organizationName') }}
                            </div>
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Organization Type *</label>
                            <p-dropdown
                                formControlName="organizationType"
                                [options]="organizationTypes"
                                placeholder="Select type"
                                optionLabel="label"
                                optionValue="value"
                                styleClass="w-full"
                                [class.ng-invalid]="hasFieldError('organizationType')"
                            >
                            </p-dropdown>
                            <div *ngIf="getFieldError('organizationType')" class="error-message">
                                {{ getFieldError('organizationType') }}
                            </div>
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2">Address</label>
                            <textarea
                                pTextarea
                                formControlName="address"
                                placeholder="Complete address"
                                rows="2"
                                class="w-full"
                            >
                            </textarea>
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">DEL Number</label>
                            <input
                                pInputText
                                formControlName="delNumber"
                                placeholder="Drug Establishment Licence Number"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">NHP Site Licence</label>
                            <input
                                pInputText
                                formControlName="nhpSiteLicence"
                                placeholder="Natural Health Product Site Licence"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">MDEL Number</label>
                            <input
                                pInputText
                                formControlName="mdelNumber"
                                placeholder="Medical Device Establishment Licence"
                                class="w-full"
                            />
                        </div>

                        <div>
                            <label class="block font-medium text-gray-700 mb-2">Dealer's Licence</label>
                            <input
                                pInputText
                                formControlName="dealersLicence"
                                placeholder="Dealer's licence number"
                                class="w-full"
                            />
                        </div>

                        <div class="md:col-span-2">
                            <label class="block font-medium text-gray-700 mb-2">Notes</label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="Additional notes"
                                rows="2"
                                class="w-full"
                            >
                            </textarea>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    `,
    styles: [
        `
            .form-field > * + * {
                margin-top: 0.25rem;
            }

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
        `,
    ],
})
export class OrganizationsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.ORGANIZATIONS;

    private clientRecordsService = inject(ClientRecordsService);

    mode = signal<OrganizationFormMode>(OrganizationFormMode.SEARCH);
    selectedOrganization = signal<OrganizationOption | null>(null);
    allOrganizations = signal<OrganizationOption[]>([]);
    filteredOrganizations = signal<OrganizationOption[]>([]);

    searchControl = new FormControl('');

    organizationTypes = [
        { label: 'Importer', value: 'Importer' },
        { label: 'Distributor', value: 'Distributor' },
        { label: 'MAH', value: 'MAH' },
        { label: '3PL', value: '3PL' },
        { label: 'Client', value: 'Client' },
    ];

    isFormValid = computed(() => {
        const currentMode = this.mode();
        if (currentMode === OrganizationFormMode.DISPLAY) {
            return !!this.selectedOrganization();
        } else if (currentMode === OrganizationFormMode.CREATE) {
            return this.form.valid;
        }
        return false;
    });

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            organizationName: ['', [Validators.required, Validators.maxLength(255)]],
            organizationType: ['', [Validators.required]],
            address: ['', [Validators.maxLength(500)]],
            delNumber: ['', [Validators.maxLength(100)]],
            nhpSiteLicence: ['', [Validators.maxLength(100)]],
            mdelNumber: ['', [Validators.maxLength(100)]],
            dealersLicence: ['', [Validators.maxLength(100)]],
            notes: ['', [Validators.maxLength(1000)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.loadAllOrganizations();
        this.setupValidationWatcher();

        if (this.initialData && this.initialData.id) {
            this.selectedOrganization.set(this.initialData);
            this.mode.set(OrganizationFormMode.DISPLAY);
        }
    }

    private loadAllOrganizations(): void {
        this.clientRecordsService
            .getAllOrganizations()
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (organizations) => {
                    this.allOrganizations.set(organizations);
                },
                error: (error) => {
                    console.error('Error loading organizations:', error);
                },
            });
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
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
        this.mode.set(OrganizationFormMode.DISPLAY);
        this.form.patchValue({
            id: organization.id,
            organizationName: organization.organizationName,
            organizationType: organization.organizationType,
            address: organization.address,
            delNumber: organization.delNumber,
            nhpSiteLicence: organization.nhpSiteLicence,
            mdelNumber: organization.mdelNumber,
            dealersLicence: organization.dealersLicence,
            notes: organization.notes,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    switchToCreateMode(): void {
        this.mode.set(OrganizationFormMode.CREATE);
        this.form.reset();
        this.selectedOrganization.set(null);
        this.validationChange.emit(this.isFormValid());
    }

    switchToSearchMode(): void {
        this.mode.set(OrganizationFormMode.SEARCH);
        this.form.reset();
        this.selectedOrganization.set(null);
        this.searchControl.setValue('');
        this.validationChange.emit(this.isFormValid());
    }

    removeOrganization(): void {
        this.selectedOrganization.set(null);
        this.mode.set(OrganizationFormMode.SEARCH);
        this.form.reset();
        this.searchControl.setValue('');
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}
