import {
    Component,
    OnInit,
    OnDestroy,
    OnChanges,
    SimpleChanges,
    Input,
    Output,
    EventEmitter,
    inject,
    effect,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from 'primeng/api';
import { MessageService } from 'primeng/api';
import { Dialog } from '@angular/cdk/dialog';
import { Subject, takeUntil } from 'rxjs';
import { ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { OrganizationType } from '@qc/shared/enums';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import {
    AddOrganizationRoleDialogComponent,
    OrganizationRoleData,
} from '@/app/shared/components/dialogs/add-organization-role-dialog.component';
import { LocalProductOrganizationRole } from '../shared/interfaces';

@Component({
    selector: 'qc-product-organization-roles',
    standalone: true,
    imports: [CommonModule, TableModule, ButtonModule, ConfirmDialogModule, ToastModule],
    providers: [ConfirmationService, MessageService],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="p-6 border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="flex justify-between items-center mb-4">
                <h3 class="text-lg font-semibold text-gray-800">Organization Roles</h3>
                <p-button
                    label="Add Organization Role"
                    variant="outlined"
                    severity="contrast"
                    class="opacity-50"
                    icon="pi pi-plus"
                    size="small"
                    (onClick)="openOrganizationRoleDialog()"
                />
            </div>

            <p-table [value]="displayedRoles" [loading]="loading" responsiveLayout="scroll" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Organization</th>
                        <th>Role Type</th>
                        <th>Primary</th>
                        <th>Notes</th>
                        <th class="w-30">Actions</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.organizationName || item.organizationId }}</td>
                        <td>{{ item.roleType || item?.data.roleType }}</td>
                        <td>
                            <i
                                class="pi"
                                [ngClass]="
                                    item.isPrimaryForRole || item?.data?.isPrimaryForRole
                                        ? 'pi-check text-green-500'
                                        : 'pi-times text-red-500'
                                "
                            ></i>
                        </td>
                        <td>{{ item.notes || item?.data?.notes || '-' }}</td>
                        <td>
                            <p-button
                                icon="pi pi-pencil"
                                size="small"
                                class="p-button-text mr-2"
                                (onClick)="editOrganizationRole(item)"
                            />
                            <p-button
                                icon="pi pi-trash"
                                size="small"
                                class="p-button-text p-button-danger"
                                (onClick)="removeOrganizationRole(item.id || item?.data.id)"
                            />
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="5" class="text-center p-4 text-gray-500">No organization roles defined yet</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />
    `,
})
export class ProductOrganizationRolesComponent implements OnDestroy {
    @Input() productId: string | null = null;
    @Input() isCreateMode: boolean = false;
    @Input() deferSave: boolean = false;
    @Input() localRoles: LocalProductOrganizationRole[] = [];
    @Input() serverRoles: LocalProductOrganizationRole[] = [];
    @Input() loading: boolean = false;

    @Output() localRoleAdded = new EventEmitter<LocalProductOrganizationRole>();
    @Output() localRoleUpdated = new EventEmitter<LocalProductOrganizationRole>();
    @Output() localRoleRemoved = new EventEmitter<string>();
    @Output() serverRoleAdded = new EventEmitter<LocalProductOrganizationRole>();
    @Output() serverRoleUpdated = new EventEmitter<LocalProductOrganizationRole>();
    @Output() serverRoleRemoved = new EventEmitter<string>();

    private dialog = inject(Dialog);
    private clientRecordsService = inject(ClientRecordsService);
    private confirmationService = inject(ConfirmationService);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();

    get displayedRoles(): LocalProductOrganizationRole[] {
        const roles = this.isCreateMode || this.deferSave ? this.localRoles : this.serverRoles;
        return roles;
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    openOrganizationRoleDialog(): void {
        const dialogRef = this.dialog.open(AddOrganizationRoleDialogComponent);
        const componentInstance = dialogRef.componentInstance! as AddOrganizationRoleDialogComponent;
        componentInstance.deferSave = this.isCreateMode || this.deferSave;

        componentInstance.organizationRoleAdded.subscribe((roleData: OrganizationRoleData) => {
            if (this.isCreateMode || this.deferSave) {
                const newOrganizationRole: LocalProductOrganizationRole = {
                    id: 'temp-' + Date.now(),
                    productId: '',
                    organizationId: roleData.organizationId,
                    organizationName: roleData.organizationName,
                    roleType: roleData.roleType as OrganizationType,
                    isPrimaryForRole: roleData.isPrimaryForRole,
                    notes: roleData.notes,
                    organizationDraft: (roleData as any).organizationDraft,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };

                this.localRoleAdded.emit(newOrganizationRole);
                dialogRef.close();
            } else if (this.productId) {
                const roleRequest = {
                    productId: this.productId,
                    organizationId: roleData.organizationId,
                    roleType: roleData.roleType,
                    isPrimaryForRole: roleData.isPrimaryForRole,
                    notes: roleData.notes,
                };

                this.clientRecordsService
                    .addProductOrganizationRole(this.productId, roleRequest)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (savedRole: ProductOrganizationRoleResponseDto) => {
                            const roleWithOrgName = {
                                ...savedRole,
                                organizationName: roleData.organizationName,
                            };
                            this.serverRoleAdded.emit(roleWithOrgName);
                            dialogRef.close();
                        },
                        error: (error: any) => {
                            console.error('Error saving organization role:', error);
                        },
                    });
            }
        });
    }

    editOrganizationRole(item: LocalProductOrganizationRole): void {
        if (!item || !item.roleType) {
            console.error('Invalid item or missing roleType:', item);
            return;
        }

        const dialogRef = this.dialog.open(AddOrganizationRoleDialogComponent, {
            data: {
                editMode: true,
                organizationRoleToEdit: {
                    organizationId: item.organizationId,
                    organizationName: item.organizationName,
                    roleType: item.roleType,
                    isPrimaryForRole: item.isPrimaryForRole,
                    notes: item.notes,
                },
            },
        });
        const componentInstance = dialogRef.componentInstance! as AddOrganizationRoleDialogComponent;

        componentInstance.editMode = true;
        componentInstance.deferSave = this.isCreateMode || this.deferSave;
        componentInstance.organizationRoleToEdit = {
            organizationId: item.organizationId,
            organizationName: item.organizationName || '',
            roleType: item.roleType,
            isPrimaryForRole: item.isPrimaryForRole,
            notes: item.notes,
        };

        componentInstance.organizationRoleUpdated.subscribe((roleData: OrganizationRoleData) => {
            if (this.isCreateMode || this.deferSave) {
                const updatedOrganizationRole: LocalProductOrganizationRole = {
                    ...item,
                    organizationId: roleData.organizationId,
                    organizationName: roleData.organizationName,
                    roleType: roleData.roleType as OrganizationType,
                    isPrimaryForRole: roleData.isPrimaryForRole,
                    notes: roleData.notes,
                    organizationDraft: (roleData as any).organizationDraft,
                    updatedAt: new Date(),
                };

                this.localRoleUpdated.emit(updatedOrganizationRole);
                dialogRef.close();
            } else if (this.productId) {
                const roleRequest = {
                    productId: this.productId,
                    organizationId: roleData.organizationId,
                    roleType: roleData.roleType,
                    isPrimaryForRole: roleData.isPrimaryForRole,
                    notes: roleData.notes,
                };

                this.clientRecordsService
                    .updateProductOrganizationRole(this.productId, item.id, roleRequest)
                    .pipe(takeUntil(this.destroy$))
                    .subscribe({
                        next: (savedRole: ProductOrganizationRoleResponseDto) => {
                            const roleWithOrgName = {
                                ...savedRole,
                                organizationName: roleData.organizationName,
                            };

                            this.serverRoleUpdated.emit(roleWithOrgName);
                            dialogRef.close();
                        },
                        error: (error: any) => {
                            console.error('Error updating organization role:', error);
                        },
                    });
            }
        });
    }

    removeOrganizationRole(id: string): void {
        const role = this.displayedRoles.find((r: LocalProductOrganizationRole) => r.id === id);
        const roleName =
            role && 'organizationName' in role ? role.organizationName : role?.organizationId || 'this role';

        this.confirmationService.confirm({
            message: `Are you sure you want to remove ${roleName}?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                if (this.isCreateMode || this.deferSave) {
                    this.localRoleRemoved.emit(id);
                } else if (this.productId) {
                    this.clientRecordsService
                        .removeProductOrganizationRole(this.productId, id)
                        .pipe(takeUntil(this.destroy$))
                        .subscribe({
                            next: () => {
                                this.serverRoleRemoved.emit(id);
                                this.messageService.add({
                                    severity: 'success',
                                    summary: 'Success',
                                    detail: 'Organization role deleted successfully',
                                });
                            },
                            error: (error: any) => {
                                console.error('Error deleting organization role:', error);
                                this.messageService.add({
                                    severity: 'error',
                                    summary: 'Error',
                                    detail: 'Failed to delete organization role',
                                });
                            },
                        });
                }
            },
        });
    }
}
