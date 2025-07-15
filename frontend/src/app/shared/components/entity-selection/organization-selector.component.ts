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
import { OrganizationService } from '../../../core/services/organization.service';
import { OrganizationResponseDto, CreateOrganizationRequestDto } from '@qc/shared';
import { OrganizationFormComponent } from './organization-form.component';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
    selector: 'qc-organization-selector',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, AutoCompleteModule, Button, DialogModule, OrganizationFormComponent],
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

        <!-- Inline Form Section -->
        <div *ngIf="showInlineForm()" class="mt-6 p-4 border border-gray-200 rounded-lg">
            <div class="flex items-center justify-between mb-4">
                <h3 class="text-lg font-medium text-gray-900">Create New Organization</h3>
                <p-button
                    severity="secondary"
                    variant="text"
                    (click)="onOrganizationCreateCancel()"
                    icon="pi pi-times"
                    size="small"
                />
            </div>
            <qc-organization-form
                mode="create"
                [organization]="null"
                (save)="onOrganizationCreated($event)"
                (cancel)="onOrganizationCreateCancel()"
            />
        </div>

        <!-- Modal Form Section -->
        <p-dialog
            [(visible)]="showCreateModal"
            [modal]="true"
            [style]="{ width: '70vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Create New Organization"
            styleClass="p-dialog-header-minimize"
        >
            <qc-organization-form
                mode="create"
                [organization]="null"
                (save)="onOrganizationCreated($event)"
                (cancel)="onOrganizationCreateCancel()"
            />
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
    @Input() useInlineForm: boolean = false;
    @Input() initialValue: Partial<OrganizationResponseDto> | null = null;
    @Output() organizationSelected = new EventEmitter<OrganizationResponseDto>();
    @Output() organizationCleared = new EventEmitter<void>();
    @Output() validationChange = new EventEmitter<boolean>();

    private fb = inject(FormBuilder);
    private organizationService = inject(OrganizationService);
    private cdr = inject(ChangeDetectorRef);
    private destroy$ = new Subject<void>();

    selectedOrganization = signal<OrganizationResponseDto | null>(null);
    allOrganizations = signal<OrganizationResponseDto[]>([]);
    filteredOrganizations: OrganizationResponseDto[] = [];
    showCreateModal = false;
    showInlineForm = signal<boolean>(false);
    requiredSignal = signal<boolean>(false);
    touched = signal<boolean>(false);
    searchControl = new FormControl('');

    isValid = computed(() => {
        if (!this.required) return true;
        return !!this.selectedOrganization();
    });

    ngOnInit(): void {
        this.updateDisabledState();
        this.loadOrganizations();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialValue'] && changes['initialValue'].currentValue) {
            this.selectedOrganization.set(changes['initialValue'].currentValue as OrganizationResponseDto);
        }
    }

    loadOrganizations(): void {
        this.organizationService.getAllOrganizations().pipe(
            takeUntil(this.destroy$)
        ).subscribe({
            next: (organizations) => {
                this.allOrganizations.set(organizations);
            },
            error: (error) => {
                console.error('Error loading organizations:', error);
            }
        });
    }

    searchOrganizations(event: any): void {
        const query = event.query;
        if (query) {
            this.filteredOrganizations = this.allOrganizations().filter(org =>
                org.organizationName.toLowerCase().includes(query.toLowerCase()) ||
                (org.address && org.address.toLowerCase().includes(query.toLowerCase()))
            );
        } else {
            this.filteredOrganizations = this.allOrganizations();
        }
    }

    onOrganizationSelected(event: any): void {
        const organization = event.value || event;
        this.selectedOrganization.set(organization);
        this.organizationSelected.emit(organization);
        this.validationChange.emit(this.isValid());
    }

    onClear(): void {
        this.selectedOrganization.set(null);
        this.organizationCleared.emit();
        this.validationChange.emit(this.isValid());
    }

    onFocus(): void {
        this.filteredOrganizations = this.allOrganizations();
    }

    clearSelection(): void {
        this.selectedOrganization.set(null);
        this.searchControl.setValue('');
        this.organizationCleared.emit();
        this.validationChange.emit(this.isValid());
    }

    openCreateModal(): void {
        if (this.useInlineForm) {
            this.showInlineForm.set(true);
        } else {
            this.showCreateModal = true;
        }
    }

    onOrganizationCreated(organizationData: CreateOrganizationRequestDto): void {
        this.organizationService.createOrganization(organizationData).subscribe({
            next: (newOrganization: OrganizationResponseDto) => {
                this.allOrganizations.update(orgs => [...orgs, newOrganization]);
                this.selectedOrganization.set(newOrganization);
                this.organizationSelected.emit(newOrganization);
                this.showCreateModal = false;
                this.showInlineForm.set(false);
                this.emitValidationChange();
            },
            error: (error) => {
                console.error('Error creating organization:', error);
            }
        });
    }

    onOrganizationCreateCancel(): void {
        this.showCreateModal = false;
        this.showInlineForm.set(false);
    }

    private updateDisabledState(): void {
        if (this.disabled) {
            this.searchControl.disable();
        } else {
            this.searchControl.enable();
        }
    }

    hasValidationError(): boolean {
        return this.required && !this.selectedOrganization();
    }

    getValidationError(): string {
        if (!this.hasValidationError()) return '';
        return 'Please select an organization from the list or create a new one';
    }

    markAsTouched(): void {
        this.touched.set(true);
        this.emitValidationChange();
    }

    private emitValidationChange(): void {
        this.validationChange.emit(this.isValid());
    }
}
