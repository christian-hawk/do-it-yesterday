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
import { ReactiveFormsModule, FormControl, FormBuilder } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { Button } from 'primeng/button';
import { OrganizationService } from '../../../core/services/organization.service';
import { OrganizationResponseDto } from '@qc/shared';
import { OrganizationFormComponent } from './organization-form.component';
import { takeUntil } from 'rxjs/operators';
import { Subject } from 'rxjs';

@Component({
    selector: 'qc-organization-selector',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        AutoCompleteModule,
        Button,
        OrganizationFormComponent,
    ],
    template: `
        <div class="form-field">
            <div *ngIf="!selectedOrganization() && !showInlineForm() && !showInlineEditForm()" class="space-y-3">
                <label class="block text-sm mb-1">
                    {{ label }}
                    <span *ngIf="required">*</span>
                </label>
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

            <div *ngIf="selectedOrganization() && !showInlineEditForm()">
                <div class="flex justify-between items-start">
                    <div class="flex-1">
                        <div class="mb-4">
                            <div class="block text-sm mb-1 opacity-50">Organization Name</div>
                            {{ selectedOrganization()?.organizationName }}
                        </div>
                        <div class="mb-4">
                            <div class="block text-sm mb-1 opacity-50">Organization Type</div>
                            {{ selectedOrganization()?.organizationType }}
                        </div>
                        <div class="mb-4" *ngIf="selectedOrganization()?.address">
                            <div class="block text-sm mb-1 opacity-50">Address</div>
                            {{ selectedOrganization()?.address }}
                        </div>
                    </div>
                    <div class="flex gap-2">
                        <p-button
                            severity="secondary"
                            variant="outlined"
                            (click)="openInlineEdit()"
                            icon="pi pi-pencil"
                            label="Edit"
                            size="small"
                            [disabled]="disabled"
                        />
                    </div>
                </div>

                <div
                    *ngIf="
                        selectedOrganization()?.delNumber ||
                        selectedOrganization()?.nhpSiteLicence ||
                        selectedOrganization()?.mdelNumber ||
                        selectedOrganization()?.dealersLicence
                    "
                    class="border-t border-t-gray-200 pt-6 mt-3"
                >
                    <h4 class="text-lg font-semibold mb-3">Licenses</h4>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        <div *ngIf="selectedOrganization()?.delNumber">
                            <span class="opacity-50">DEL:</span> {{ selectedOrganization()?.delNumber }}
                        </div>
                        <div *ngIf="selectedOrganization()?.nhpSiteLicence">
                            <span class="opacity-50">NHP Site:</span> {{ selectedOrganization()?.nhpSiteLicence }}
                        </div>
                        <div *ngIf="selectedOrganization()?.mdelNumber">
                            <span class="opacity-50">MDEL:</span> {{ selectedOrganization()?.mdelNumber }}
                        </div>
                        <div *ngIf="selectedOrganization()?.dealersLicence">
                            <span class="opacity-50">Dealer's:</span> {{ selectedOrganization()?.dealersLicence }}
                        </div>
                    </div>
                </div>

                <div *ngIf="selectedOrganization()?.sampleRetentionAnnex" class="border-t border-t-gray-200 mt-6 pt-6">
                    <h4 class="text-lg font-semibold mb-3">Sample Retention</h4>
                    <div class="mb-4">
                        <div class="text-sm mb-1 opacity-50">Annex</div>
                        {{ selectedOrganization()?.sampleRetentionAnnex }}
                    </div>
                    <div class="text-sm mb-1 opacity-50">Comments</div>
                    <div *ngIf="selectedOrganization()?.sampleRetentionComments" class="mt-1">
                        {{ selectedOrganization()?.sampleRetentionComments }}
                    </div>
                </div>

                <div
                    *ngIf="
                        selectedOrganization()?.organizationType === 'TESTER' &&
                        (selectedOrganization()?.testingServiceApi ||
                            selectedOrganization()?.testingServiceId ||
                            selectedOrganization()?.testingServiceConfirmatory ||
                            selectedOrganization()?.specialLabNotes ||
                            selectedOrganization()?.lotReleaseBlockedUntilConfirmatory !== undefined ||
                            selectedOrganization()?.lotReleaseComments)
                    "
                    class="border-t border-t-gray-200 mt-6 pt-6"
                >
                    <h4 class="text-lg font-semibold mb-3">Testing Service Information</h4>
                    <div
                        *ngIf="
                            selectedOrganization()?.testingServiceApi ||
                            selectedOrganization()?.testingServiceId ||
                            selectedOrganization()?.testingServiceConfirmatory
                        "
                        class="mb-3"
                    >
                        <div class="text-sm mb-1 opacity-50">Testing Service Types</div>
                        <div class="flex gap-2">
                            <div
                                class="flex items-center p-3 border border-gray-200 rounded-lg"
                                *ngIf="selectedOrganization()?.testingServiceApi"
                            >
                                <div
                                    class="w-4 h-4 rounded border border-gray-300 flex items-center justify-center bg-lime-500 border-lime-500"
                                >
                                    <span class="material-symbols-outlined text-white text-sm"> check_small </span>
                                </div>
                                <span class=" ms-2"> API</span>
                            </div>
                            <div
                                class="flex items-center p-3 border border-gray-200 rounded-lg"
                                *ngIf="selectedOrganization()?.testingServiceId"
                            >
                                <div
                                    class="w-4 h-4 rounded border border-gray-300 flex items-center justify-center bg-lime-500 border-lime-500"
                                >
                                    <span class="material-symbols-outlined text-white text-sm"> check_small </span>
                                </div>
                                <span class=" ms-2">ID</span>
                            </div>
                            <div
                                class="flex items-center p-3 border border-gray-200 rounded-lg"
                                *ngIf="selectedOrganization()?.testingServiceConfirmatory"
                            >
                                <div
                                    class="w-4 h-4 rounded border border-gray-300 flex items-center justify-center bg-lime-500 border-lime-500"
                                >
                                    <span class="material-symbols-outlined text-white text-sm"> check_small </span>
                                </div>
                                <span class=" ms-2">Confirmatory</span>
                            </div>
                        </div>
                    </div>

                    <div *ngIf="selectedOrganization()?.specialLabNotes" class="mb-3">
                        <div class="text-sm font-medium text-gray-600 mb-1">Special Laboratory Notes</div>
                        <div class="text-sm text-gray-900">{{ selectedOrganization()?.specialLabNotes }}</div>
                    </div>

                    <div *ngIf="selectedOrganization()?.lotReleaseBlockedUntilConfirmatory !== undefined" class="mb-3">
                        <div class="text-sm font-medium text-gray-600 mb-1">Lot Release Blocked Until Confirmatory</div>
                        <div class="text-sm text-gray-900">
                            {{ selectedOrganization()?.lotReleaseBlockedUntilConfirmatory ? 'Yes' : 'No' }}
                        </div>
                    </div>

                    <div *ngIf="selectedOrganization()?.lotReleaseComments" class="mb-3">
                        <div class="text-sm font-medium text-gray-600 mb-1">Lot Release Comments</div>
                        <div class="text-sm text-gray-900">{{ selectedOrganization()?.lotReleaseComments }}</div>
                    </div>
                </div>

                <!-- Notes -->
                <div *ngIf="selectedOrganization()?.notes" class="border-t pt-3">
                    <div class="text-sm font-medium text-gray-700 mb-1">Notes</div>
                    <div class="text-sm text-gray-900">{{ selectedOrganization()?.notes }}</div>
                </div>
            </div>

            <div *ngIf="hasValidationError()" class="text-rose-500 text-sm mt-1">
                {{ getValidationError() }}
            </div>
        </div>

        <qc-organization-form
            *ngIf="showInlineForm()"
            mode="create"
            [organization]="null"
            (save)="onOrganizationCreated($event)"
            (cancel)="onOrganizationCreateCancel()"
        />

        <qc-organization-form
            *ngIf="showInlineEditForm()"
            mode="edit"
            [organization]="selectedOrganization()"
            [organizationId]="selectedOrganization()?.id || null"
            (save)="onOrganizationUpdated($event)"
            (cancel)="onOrganizationEditCancel()"
        />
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
    @Output() organizationCreated = new EventEmitter<OrganizationResponseDto>();
    @Output() organizationUpdated = new EventEmitter<OrganizationResponseDto>();
    @Output() validationChange = new EventEmitter<boolean>();

    private fb = inject(FormBuilder);
    private organizationService = inject(OrganizationService);
    private cdr = inject(ChangeDetectorRef);
    private destroy$ = new Subject<void>();

    selectedOrganization = signal<OrganizationResponseDto | null>(null);
    allOrganizations = signal<OrganizationResponseDto[]>([]);
    filteredOrganizations: OrganizationResponseDto[] = [];
    showInlineForm = signal<boolean>(false);
    showInlineEditForm = signal<boolean>(false);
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
        this.organizationService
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

    searchOrganizations(event: any): void {
        this.touched.set(true);
        const query = event.query;
        if (query) {
            this.filteredOrganizations = this.allOrganizations().filter(
                (org) =>
                    org.organizationName.toLowerCase().includes(query.toLowerCase()) ||
                    (org.address && org.address.toLowerCase().includes(query.toLowerCase())),
            );
        } else {
            this.filteredOrganizations = this.allOrganizations();
        }
    }

    onOrganizationSelected(event: any): void {
        this.touched.set(true);
        const organization = event.value || event;
        this.selectedOrganization.set(organization);
        this.organizationSelected.emit(organization);
        this.validationChange.emit(this.isValid());
    }

    onClear(): void {
        this.touched.set(true);
        this.selectedOrganization.set(null);
        this.organizationCleared.emit();
        this.validationChange.emit(this.isValid());
    }

    onFocus(): void {
        this.touched.set(true);
        this.filteredOrganizations = this.allOrganizations();
    }

    clearSelection(): void {
        this.touched.set(true);
        this.selectedOrganization.set(null);
        this.searchControl.setValue('');
        this.organizationCleared.emit();
        this.validationChange.emit(this.isValid());
    }

    openCreateModal(): void {
        if (this.useInlineForm) {
            this.showInlineForm.set(true);
        } else {
            // For compatibility, default to inline form
            this.showInlineForm.set(true);
        }
    }

    openInlineEdit(): void {
        this.showInlineEditForm.set(true);
    }

    onOrganizationCreated(newOrganization: OrganizationResponseDto): void {
        // Organization was already created by OrganizationFormComponent, just update the state
        this.allOrganizations.update((orgs) => [...orgs, newOrganization]);
        this.selectedOrganization.set(newOrganization);
        this.organizationSelected.emit(newOrganization);
        this.organizationCreated.emit(newOrganization);
        this.showInlineForm.set(false);
        this.emitValidationChange();
    }

    onOrganizationUpdated(updatedOrganization: OrganizationResponseDto): void {
        // Organization was already updated by OrganizationFormComponent, just update the state
        this.allOrganizations.update((orgs) =>
            orgs.map((org) => (org.id === updatedOrganization.id ? updatedOrganization : org)),
        );
        this.selectedOrganization.set(updatedOrganization);
        this.organizationSelected.emit(updatedOrganization);
        this.organizationUpdated.emit(updatedOrganization);
        this.showInlineEditForm.set(false);
        this.emitValidationChange();
    }

    onOrganizationCreateCancel(): void {
        this.showInlineForm.set(false);
    }

    onOrganizationEditCancel(): void {
        this.showInlineEditForm.set(false);
    }

    private updateDisabledState(): void {
        if (this.disabled) {
            this.searchControl.disable();
        } else {
            this.searchControl.enable();
        }
    }

    hasValidationError(): boolean {
        return this.required && !this.selectedOrganization() && this.touched();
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
