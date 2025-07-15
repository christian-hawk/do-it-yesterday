import { Component, Input, OnInit, OnDestroy, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { CheckboxModule } from 'primeng/checkbox';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { OrganizationSelectorComponent } from '../../../../shared/components/entity-selection/organization-selector.component';
import { OrganizationFormComponent } from '../../../../shared/components/entity-selection/organization-form.component';

interface OrganizationRole {
    id: string;
    organizationId: string;
    organizationName: string;
    roleType: string;
    isPrimaryForRole: boolean;
    notes?: string;
}

enum OrganizationSelectionMode {
    SEARCH = 'search',
    CREATE = 'create',
}

@Component({
    selector: 'qc-product-organization-role-manager',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        DialogModule,
        DropdownModule,
        InputTextModule,
        TextareaModule,
        CheckboxModule,
        ToastModule,
        OrganizationSelectorComponent,
        OrganizationFormComponent,
    ],
    providers: [MessageService],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
            <div class="p-6 border-b border-gray-200">
                <div class="flex justify-between items-center">
                    <h3 class="text-xl font-semibold text-gray-800">Organizations & Roles</h3>
                    <p-button
                        icon="pi pi-plus"
                        label="Add"
                        (click)="showAddRoleDialog()"
                        severity="success"
                        size="small"
                    >
                    </p-button>
                </div>
            </div>

            <div class="p-6" *ngIf="organizationRoles().length > 0; else noRoles">
                <div class="space-y-4">
                    <div
                        *ngFor="let role of organizationRoles()"
                        class="border border-gray-200 rounded-lg p-4 bg-gray-50"
                    >
                        <div class="flex justify-between items-start">
                            <div class="flex-1">
                                <div class="flex items-center gap-3 mb-2">
                                    <h4 class="font-medium text-gray-900">{{ role.organizationName }}</h4>
                                    <span
                                        class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800"
                                    >
                                        {{ role.roleType }}
                                    </span>
                                    <span
                                        *ngIf="role.isPrimaryForRole"
                                        class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800"
                                    >
                                        Primary
                                    </span>
                                </div>
                                <p *ngIf="role.notes" class="text-sm text-gray-600">{{ role.notes }}</p>
                            </div>
                            <div class="flex gap-2">
                                <p-button
                                    icon="pi pi-pencil"
                                    (click)="editRole(role)"
                                    severity="secondary"
                                    size="small"
                                    [text]="true"
                                >
                                </p-button>
                                <p-button
                                    icon="pi pi-trash"
                                    (click)="removeRole(role)"
                                    severity="danger"
                                    size="small"
                                    [text]="true"
                                >
                                </p-button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ng-template #noRoles>
                <div class="p-6 text-center text-gray-500">
                    <p>No organization roles assigned to this product.</p>
                </div>
            </ng-template>
        </div>

        <p-dialog
            [header]="isEditMode() ? 'Edit Organization Role' : 'Add Organization Role'"
            [(visible)]="showDialog"
            [modal]="true"
            [style]="{ width: '60vw' }"
            [draggable]="false"
            [resizable]="false"
        >
            <form [formGroup]="roleForm" (ngSubmit)="saveRole()" class="space-y-4">
                <div *ngIf="!isEditMode()">
                    <div *ngIf="organizationMode() === 'search'">
                        <qc-organization-selector
                            [required]="true"
                            [showCreateButton]="false"
                            (organizationSelected)="onOrganizationSelected($event)"
                            (organizationCleared)="onOrganizationCleared()"
                            (validationChange)="onOrganizationValidationChange($event)"
                        >
                        </qc-organization-selector>
                        <div class="mt-4 flex justify-end">
                            <p-button
                                severity="secondary"
                                variant="outlined"
                                (click)="switchToCreateOrganizationMode()"
                                icon="pi pi-plus"
                                label="Add New Organization"
                                size="small"
                            />
                        </div>
                    </div>

                    <div *ngIf="organizationMode() === 'create'">
                        <div class="mb-4">
                            <div class="flex items-center justify-between">
                                <h4 class="text-lg font-medium text-gray-900">Create New Organization</h4>
                                <p-button
                                    severity="secondary"
                                    variant="text"
                                    (click)="switchToSearchOrganizationMode()"
                                    icon="pi pi-arrow-left"
                                    label="Back to Search"
                                    size="small"
                                />
                            </div>
                        </div>

                        <qc-organization-form
                            [mode]="'create'"
                            [organization]="null"
                            (save)="onNewOrganizationCreated($event)"
                            (cancel)="switchToSearchOrganizationMode()"
                        />
                    </div>
                </div>

                <div *ngIf="organizationMode() === 'search' || isEditMode()">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Role Type *</label>
                        <p-dropdown
                            formControlName="roleType"
                            [options]="roleTypeOptions"
                            optionLabel="label"
                            optionValue="value"
                            placeholder="Select role type"
                            class="w-full"
                            [showClear]="false"
                            (onChange)="onRoleTypeChange($event)"
                        >
                        </p-dropdown>
                    </div>

                    <div class="my-3">
                        <label class="flex items-center gap-2">
                            <p-checkbox
                                formControlName="isPrimaryForRole"
                                [binary]="true"
                                [trueValue]="true"
                                [falseValue]="false"
                            >
                            </p-checkbox>
                            <span class="text-sm font-medium text-gray-700">Primary for this role</span>
                        </label>
                    </div>

                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                        <textarea
                            pTextarea
                            formControlName="notes"
                            rows="3"
                            placeholder="Additional notes about this role"
                            class="w-full"
                        >
                        </textarea>
                    </div>
                </div>
            </form>

            <ng-template pTemplate="footer">
                <div *ngIf="organizationMode() === 'search' || isEditMode()">
                    <p-button
                        label="Cancel"
                        icon="pi pi-times"
                        (click)="hideDialog()"
                        severity="secondary"
                        [text]="true"
                    >
                    </p-button>
                    <p-button
                        label="Save"
                        icon="pi pi-check"
                        (click)="saveRole()"
                        [disabled]="!canSave()"
                        severity="success"
                    >
                    </p-button>
                </div>
            </ng-template>
        </p-dialog>

        <p-toast></p-toast>
    `,
})
export class ProductOrganizationRoleManagerComponent implements OnInit, OnDestroy {
    @Input() productId!: string;
    @Input() clientRecordId!: string;

    private clientRecordsService = inject(ClientRecordsService);
    private fb = inject(FormBuilder);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    organizationRoles = signal<OrganizationRole[]>([]);
    showDialog = signal<boolean>(false);
    isEditMode = signal<boolean>(false);
    editingRole = signal<OrganizationRole | null>(null);
    selectedOrganization = signal<any>(null);
    organizationSelectorValid = signal<boolean>(false);
    organizationMode = signal<OrganizationSelectionMode>(OrganizationSelectionMode.SEARCH);
    formUpdateTrigger = signal<number>(0);

    roleForm: FormGroup;

    readonly OrganizationSelectionMode = OrganizationSelectionMode;

    roleTypeOptions = [
        { label: 'Fabricator', value: 'FABRICATOR' },
        { label: 'Primary Packager', value: 'PRIMARY_PACKAGER' },
        { label: 'Secondary Packager', value: 'SECONDARY_PACKAGER' },
        { label: 'Packager/Labeler', value: 'PACKAGER_LABELER' },
        { label: 'Tester', value: 'TESTER' },
        { label: 'Manufacturer', value: 'MANUFACTURER' },
        { label: 'Supplier', value: 'SUPPLIER' },
        { label: 'Labeller', value: 'LABELLER' },
        { label: 'Distributor', value: 'DISTRIBUTOR' },
        { label: 'Wholesaler', value: 'WHOLESALER' },
        { label: 'Third Party Logistics', value: 'THIRD_PARTY_LOGISTICS' },
    ];

    canSave = computed(() => {
        // Include formUpdateTrigger in computation to force re-evaluation
        this.formUpdateTrigger();

        if (this.organizationMode() === OrganizationSelectionMode.CREATE) {
            return false; // OrganizationFormComponent handles its own saving
        }
        if (this.isEditMode()) {
            return this.roleForm.valid;
        }

        return this.roleForm.valid && this.organizationSelectorValid();
    });

    constructor() {
        this.roleForm = this.fb.group({
            roleType: ['', Validators.required],
            isPrimaryForRole: [false],
            notes: [''],
        });
    }

    ngOnInit(): void {
        this.loadOrganizationRoles();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadOrganizationRoles(): void {
        if (!this.productId) return;

        this.clientRecordsService
            .getProductOrganizationRoles(this.productId)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: (roles) => {
                    this.organizationRoles.set(
                        roles.map((role) => ({
                            ...role,
                            organizationName: role.organization?.organizationName || 'Unknown Organization',
                        })),
                    );
                },
                error: (error) => {
                    console.error('Error loading organization roles:', error);

                    // If it's a 404, just set empty array (no roles exist yet)
                    if (error.status === 404) {
                        this.organizationRoles.set([]);
                    } else {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to load organization roles',
                        });
                    }
                },
            });
    }

    showAddRoleDialog(): void {
        this.isEditMode.set(false);
        this.editingRole.set(null);
        this.selectedOrganization.set(null);
        this.organizationSelectorValid.set(false);
        this.organizationMode.set(OrganizationSelectionMode.SEARCH);
        this.roleForm.reset({
            roleType: '',
            isPrimaryForRole: false,
            notes: '',
        });
        this.roleForm.markAsUntouched();
        this.roleForm.markAsPristine();
        this.showDialog.set(true);
    }

    editRole(role: OrganizationRole): void {
        this.isEditMode.set(true);
        this.editingRole.set(role);
        this.organizationMode.set(OrganizationSelectionMode.SEARCH);
        this.roleForm.patchValue({
            roleType: role.roleType,
            isPrimaryForRole: role.isPrimaryForRole,
            notes: role.notes,
        });
        this.showDialog.set(true);
    }

    hideDialog(): void {
        this.showDialog.set(false);
        this.isEditMode.set(false);
        this.editingRole.set(null);
        this.selectedOrganization.set(null);
        this.organizationSelectorValid.set(false);
        this.organizationMode.set(OrganizationSelectionMode.SEARCH);
        this.roleForm.reset();
    }

    switchToCreateOrganizationMode(): void {
        this.organizationMode.set(OrganizationSelectionMode.CREATE);
    }

    switchToSearchOrganizationMode(): void {
        this.organizationMode.set(OrganizationSelectionMode.SEARCH);
    }

    onOrganizationSelected(organization: any): void {
        this.selectedOrganization.set(organization);
        this.organizationSelectorValid.set(true);
        this.formUpdateTrigger.set(Date.now());
    }

    onOrganizationCleared(): void {
        this.selectedOrganization.set(null);
        this.organizationSelectorValid.set(false);
        this.formUpdateTrigger.set(Date.now());
    }

    onOrganizationValidationChange(isValid: boolean): void {
        this.organizationSelectorValid.set(isValid);
    }

    onRoleTypeChange(event: any): void {
        const roleType = event.value;

        // Use setValue instead of patchValue for single control
        this.roleForm.get('roleType')?.setValue(roleType);
        this.roleForm.get('roleType')?.markAsTouched();
        this.roleForm.get('roleType')?.updateValueAndValidity();
        this.roleForm.updateValueAndValidity();

        // Force change detection after a tick
        setTimeout(() => {
            // Trigger computed signal re-evaluation
            this.formUpdateTrigger.set(Date.now());
        }, 0);
    }

    onNewOrganizationCreated(organization: any): void {
        this.selectedOrganization.set(organization);
        this.organizationSelectorValid.set(true);
        this.organizationMode.set(OrganizationSelectionMode.SEARCH);
        this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Organization created successfully',
        });
    }

    saveRole(): void {
        if (!this.canSave()) return;

        const roleData = {
            ...this.roleForm.value,
            organizationId: this.isEditMode() ? this.editingRole()?.organizationId : this.selectedOrganization()?.id,
        };

        const operation = this.isEditMode()
            ? this.clientRecordsService.updateProductOrganizationRole(this.productId, this.editingRole()!.id, roleData)
            : this.clientRecordsService.addProductOrganizationRole(this.productId, roleData);

        operation.pipe(takeUntil(this.destroy$)).subscribe({
            next: () => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: `Organization role ${this.isEditMode() ? 'updated' : 'added'} successfully`,
                });
                this.hideDialog();
                this.loadOrganizationRoles();
            },
            error: (error) => {
                console.error('Error saving organization role:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: `Failed to ${this.isEditMode() ? 'update' : 'add'} organization role`,
                });
            },
        });
    }

    removeRole(role: OrganizationRole): void {
        this.clientRecordsService
            .removeProductOrganizationRole(this.productId, role.id)
            .pipe(takeUntil(this.destroy$))
            .subscribe({
                next: () => {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Organization role removed successfully',
                    });
                    this.loadOrganizationRoles();
                },
                error: (error) => {
                    console.error('Error removing organization role:', error);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to remove organization role',
                    });
                },
            });
    }
}
