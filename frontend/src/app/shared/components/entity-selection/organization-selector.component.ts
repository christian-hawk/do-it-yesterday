import {
    Component,
    OnInit,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    inject,
    signal,
    OnDestroy,
    ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators, FormControl, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ClientRecordsService } from '../../../core/services/client-records.service';
import { OrganizationResponseDto } from '@qc/shared';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
    selector: 'qc-organization-selector',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, AutoCompleteModule, Button, DialogModule],
    template: `
        <div class="form-field">
            <label class="block text-sm mb-1">
                {{ label }}
                <span *ngIf="required">*</span>
            </label>
            <div *ngIf="!selectedOrganization()" class="space-y-3">
                <p-autoComplete
                    [formControl]="searchControl"
                    [suggestions]="filteredOrganizations"
                    optionLabel="organizationName"
                    placeholder="Type to search for existing organizations..."
                    (completeMethod)="searchOrganizations($event)"
                    (onSelect)="onOrganizationSelected($event)"
                    (onClear)="onClear()"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    panelStyleClass="autocomplete-panel"
                    scrollHeight="200px"
                    [minLength]="0"
                    appendTo="body"
                    [disabled]="disabled"
                >
                    <ng-template let-organization pTemplate="item">
                        <div class="p-3">
                            <div class="font-medium text-gray-900">{{ organization.organizationName }}</div>
                            <div class="text-sm text-gray-500 mt-1" *ngIf="organization.address">
                                {{ organization.address }}
                            </div>
                        </div>
                    </ng-template>
                </p-autoComplete>
                <div *ngIf="showCreateButton" class="text-center mt-3">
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
            <div
                *ngIf="selectedOrganization()"
                class="flex justify-between items-start border border-gray-200 rounded-md p-3"
            >
                <div>
                    <div class="font-medium text-gray-900">{{ selectedOrganization()?.organizationName }}</div>
                    <div class="text-sm text-gray-500 mt-1" *ngIf="selectedOrganization()?.address">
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

                    <div class="md:col-span-2">
                        <label class="block font-medium text-gray-700 mb-2"> Address </label>
                        <input
                            pInputText
                            formControlName="address"
                            placeholder="Enter organization address"
                            class="w-full"
                        />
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
})
export class OrganizationSelectorComponent implements OnInit, OnDestroy, OnChanges {
    @Input() label: string = 'Organization';
    @Input() required: boolean = false;
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() initialValue: Partial<OrganizationResponseDto> | null = null;
    @Output() organizationSelected = new EventEmitter<OrganizationResponseDto>();
    @Output() organizationCleared = new EventEmitter<void>();

    private fb = inject(FormBuilder);
    private clientRecordsService = inject(ClientRecordsService);
    private cdr = inject(ChangeDetectorRef);
    private destroy$ = new Subject<void>();

    selectedOrganization = signal<OrganizationResponseDto | null>(null);
    allOrganizations = signal<OrganizationResponseDto[]>([]);
    filteredOrganizations: OrganizationResponseDto[] = [];
    searchControl = new FormControl('', { nonNullable: true });
    createForm!: FormGroup;
    showCreateModal = false;

    private loadedOrganizationId: string | null = null;
    private allOrganizationsLoaded = false;

    ngOnInit(): void {
        this.setupCreateForm();
        this.updateDisabledState();
        this.handleInitialValue();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialValue'] && !changes['initialValue'].firstChange) {
            this.handleInitialValue();
        }
        if (changes['disabled']) {
            this.updateDisabledState();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private updateDisabledState(): void {
        if (this.disabled) {
            this.searchControl.disable();
        } else {
            this.searchControl.enable();
        }
    }

    private setupCreateForm(): void {
        this.createForm = this.fb.group({
            organizationName: ['', [Validators.required]],
            address: [''],
        });
    }

    private handleInitialValue(): void {
        if (this.initialValue) {
            if (this.initialValue.organizationName) {
                this.selectedOrganization.set(this.initialValue as OrganizationResponseDto);
            } else if (this.initialValue.id && this.loadedOrganizationId !== this.initialValue.id) {
                this.loadOrganizationById(this.initialValue.id);
            }
        } else {
            this.selectedOrganization.set(null);
            this.loadedOrganizationId = null;
        }
    }

    private loadOrganizationById(organizationId: string): void {
        this.loadedOrganizationId = organizationId;
        this.clientRecordsService
            .getOrganization(organizationId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (organization: OrganizationResponseDto) => {
                    this.selectedOrganization.set(organization);
                },
                error: (error: any) => {
                    console.error('Error loading organization:', error);
                    this.selectedOrganization.set(null);
                },
            });
    }

    searchOrganizations(event: any): void {
        const query = event.query || '';

        if (query.length === 0) {
            if (!this.allOrganizationsLoaded) {
                this.clientRecordsService
                    .getAllOrganizations()
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (organizations: OrganizationResponseDto[]) => {
                            this.allOrganizations.set(organizations);
                            this.filteredOrganizations = [...organizations];
                            this.allOrganizationsLoaded = true;
                            this.cdr.detectChanges();
                        },
                        error: (error: any) => {
                            console.error('Error loading organizations:', error);
                            this.filteredOrganizations = [];
                            this.cdr.detectChanges();
                        },
                    });
            } else {
                this.filteredOrganizations = [...this.allOrganizations()];
                this.cdr.detectChanges();
            }
        } else {
            // For search with query, use cached data if available
            if (this.allOrganizationsLoaded) {
                const filtered = this.allOrganizations().filter(
                    (org) =>
                        org.organizationName?.toLowerCase().includes(query.toLowerCase()) ||
                        org.address?.toLowerCase().includes(query.toLowerCase()),
                );
                this.filteredOrganizations = [...filtered];
                this.cdr.detectChanges();
            } else {
                // Load all organizations first, then filter
                this.clientRecordsService
                    .getAllOrganizations()
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (organizations: OrganizationResponseDto[]) => {
                            this.allOrganizations.set(organizations);
                            this.allOrganizationsLoaded = true;

                            const filtered = organizations.filter(
                                (org) =>
                                    org.organizationName?.toLowerCase().includes(query.toLowerCase()) ||
                                    org.address?.toLowerCase().includes(query.toLowerCase()),
                            );
                            this.filteredOrganizations = [...filtered];
                            this.cdr.detectChanges();
                        },
                        error: (error: any) => {
                            console.error('Error loading organizations:', error);
                            this.filteredOrganizations = [];
                            this.cdr.detectChanges();
                        },
                    });
            }
        }
    }

    onOrganizationSelected(event: any): void {
        const organization = event.value as OrganizationResponseDto;
        this.selectedOrganization.set(organization);
        this.searchControl.setValue('');
        this.organizationSelected.emit(organization);
    }

    onClear(): void {
        this.filteredOrganizations = [];
    }

    clearSelection(): void {
        this.selectedOrganization.set(null);
        this.searchControl.setValue('');
        this.filteredOrganizations = [];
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
            const newOrganization = this.createForm.value;
            this.clientRecordsService
                .createOrganization(newOrganization)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (organization: OrganizationResponseDto) => {
                        this.selectedOrganization.set(organization);
                        this.organizationSelected.emit(organization);
                        this.closeCreateModal();
                    },
                    error: (error: any) => {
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
            if (field.errors['required']) return `${fieldName} is required`;
            if (field.errors['email']) return 'Enter a valid email';
        }
        return null;
    }
}
