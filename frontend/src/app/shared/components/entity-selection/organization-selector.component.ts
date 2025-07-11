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
    computed,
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
                    (onFocus)="onFocus()"
                    [dropdown]="true"
                    styleClass="w-full"
                    inputStyleClass="w-full p-3"
                    panelStyleClass="autocomplete-panel"
                    scrollHeight="200px"
                    [minLength]="0"
                    appendTo="body"
                    [class.border-rose-500]="hasValidationError()"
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
                        [disabled]="disabled || searchControl.disabled"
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
                    [disabled]="disabled || searchControl.disabled"
                />
            </div>
            <div *ngIf="hasValidationError()" class="text-rose-500 text-sm mt-1">
                {{ getValidationError() }}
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
                            [class.border-rose-500]="hasCreateFieldError('organizationName')"
                        />
                        <div *ngIf="getCreateFieldError('organizationName')" class="text-rose-500 text-sm mt-1">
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
    @Input() set required(value: boolean) {
        this.requiredSignal.set(value);
    }
    get required(): boolean {
        return this.requiredSignal();
    }
    @Input() disabled: boolean = false;
    @Input() showCreateButton: boolean = true;
    @Input() initialValue: Partial<OrganizationResponseDto> | null = null;
    @Output() organizationSelected = new EventEmitter<OrganizationResponseDto>();
    @Output() organizationCleared = new EventEmitter<void>();
    @Output() validationChange = new EventEmitter<boolean>();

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
    touched = signal<boolean>(false);
    requiredSignal = signal<boolean>(false);

    private loadedOrganizationId: string | null = null;
    private allOrganizationsLoaded = false;
    private lastEmittedValidation: boolean | null = null;

    isValid = computed(() => {
        if (!this.requiredSignal()) return true;
        const result = !!this.selectedOrganization();
        return result;
    });

    hasValidationError = computed(() => {
        const result = this.requiredSignal() && this.touched() && !this.selectedOrganization();
        return result;
    });

    getValidationError(): string {
        if (!this.hasValidationError()) return '';
        return 'Please select an organization from the list or create a new one';
    }

    ngOnInit(): void {
        this.setupCreateForm();
        this.updateDisabledState();
        this.handleInitialValue();
        this.emitValidationChange();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialValue'] && !changes['initialValue'].firstChange) {
            this.handleInitialValue();
        }
        if (changes['disabled']) {
            this.updateDisabledState();
        }
        if (changes['required'] && !changes['required'].firstChange) {
            this.emitValidationChange();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private emitValidationChange(): void {
        const isValidResult = this.isValid();
        
        if (this.lastEmittedValidation !== isValidResult) {
            console.log('Organization selector: validation changed to', isValidResult);
            this.lastEmittedValidation = isValidResult;
            this.validationChange.emit(isValidResult);
        }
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
        this.emitValidationChange();
    }

    private loadOrganizationById(organizationId: string): void {
        this.loadedOrganizationId = organizationId;
        this.clientRecordsService
            .getOrganization(organizationId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (organization: OrganizationResponseDto) => {
                    this.selectedOrganization.set(organization);
                    this.emitValidationChange();
                },
                error: (error: any) => {
                    console.error('Error loading organization:', error);
                    this.selectedOrganization.set(null);
                    this.emitValidationChange();
                },
            });
    }

    onFocus(): void {
        this.touched.set(true);
    }

    searchOrganizations(event: any): void {
        this.touched.set(true);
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
            if (this.allOrganizationsLoaded) {
                const filtered = this.allOrganizations().filter(
                    (org) =>
                        org.organizationName?.toLowerCase().includes(query.toLowerCase()) ||
                        org.address?.toLowerCase().includes(query.toLowerCase()),
                );
                this.filteredOrganizations = [...filtered];
                this.cdr.detectChanges();
            } else {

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
        this.emitValidationChange();
    }

    onClear(): void {
        this.organizationCleared.emit();
        this.emitValidationChange();
    }

    clearSelection(): void {
        this.selectedOrganization.set(null);
        this.searchControl.setValue('');
        this.organizationCleared.emit();
        this.emitValidationChange();
    }

    openCreateModal(): void {
        this.showCreateModal = true;
        this.touched.set(true);
    }

    closeCreateModal(): void {
        this.showCreateModal = false;
        this.createForm.reset();
    }

    saveNewOrganization(): void {
        if (this.createForm.valid) {
            const formValue = this.createForm.value;
            this.clientRecordsService
                .createOrganization(formValue)
                .pipe(takeUntil(this.destroy$))
                .subscribe({
                    next: (organization: OrganizationResponseDto) => {
                        this.selectedOrganization.set(organization);
                        this.organizationSelected.emit(organization);
                        this.closeCreateModal();
                        this.allOrganizationsLoaded = false;
                        this.emitValidationChange();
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
        if (!field || !field.errors || !field.touched) {
            return null;
        }

        if (field.errors['required']) {
            return `${fieldName} is required`;
        }

        return 'Invalid field';
    }

    markAsTouched(): void {
        console.log('Organization selector: markAsTouched() called');
        console.log('Organization selector: current state before markAsTouched:', {
            touched: this.touched(),
            required: this.requiredSignal(),
            selectedOrganization: !!this.selectedOrganization(),
            isValid: this.isValid(),
            hasValidationError: this.hasValidationError()
        });
        this.touched.set(true);
        console.log('Organization selector: state after setting touched to true:', {
            touched: this.touched(),
            isValid: this.isValid(),
            hasValidationError: this.hasValidationError()
        });
        this.emitValidationChange();
    }
}
