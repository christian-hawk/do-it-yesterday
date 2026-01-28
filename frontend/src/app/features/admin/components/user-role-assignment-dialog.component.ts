import { Component, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { UserResponseDto } from '@qc/shared/dto';
import { UserRole } from '@qc/shared/enums';
import { AdminUserService } from '@/app/core/services';
import { ROLE_DESCRIPTIONS } from '@/app/shared/constants/role-descriptions';

@Component({
    selector: 'qc-user-role-assignment-dialog',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ButtonModule,
        DialogModule,
        DropdownModule,
        InputTextModule,
        MessageModule,
        ToastModule,
    ],
    providers: [MessageService],
    template: `
        <p-dialog
            [visible]="visible()"
            [modal]="true"
            [closable]="true"
            [draggable]="false"
            [resizable]="false"
            [style]="{ width: '500px' }"
            header="Assign User Role"
            (onHide)="onCancel()"
            (visibleChange)="onCancel()"
        >
            <div class="p-4">
                <div *ngIf="user() as selectedUser" class="space-y-4">
                    <!-- User Information -->
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="font-medium text-gray-900 mb-2">User Information</h4>
                        <div class="space-y-2">
                            <div>
                                <span class="text-sm font-medium text-gray-600">Email:</span>
                                <span class="ml-2 text-gray-900">{{ selectedUser.email }}</span>
                            </div>
                            <div>
                                <span class="text-sm font-medium text-gray-600">Current Role:</span>
                                <span class="ml-2">
                                    <span
                                        class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                        [ngClass]="getRoleBadgeClass(selectedUser.role)"
                                    >
                                        {{ selectedUser.role }}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Role Selection -->
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">
                            Select New Role
                        </label>
                        <p-dropdown
                            [options]="availableRoles()"
                            [(ngModel)]="selectedRole"
                            placeholder="Choose a role"
                            [style]="{ width: '100%' }"
                            optionLabel="label"
                            optionValue="value"
                            [showClear]="false"
                            appendTo="body"
                        />
                        <div *ngIf="selectedRole" class="mt-2 p-3 bg-blue-50 rounded-lg">
                            <p class="text-sm text-blue-800">
                                <strong>{{ getRoleLabel(selectedRole) }}:</strong>
                                {{ getRoleDescription(selectedRole) }}
                            </p>
                        </div>
                    </div>

                    <!-- Warning Message -->
                    <div *ngIf="selectedRole && selectedRole !== selectedUser.role" class="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div class="flex">
                            <i class="pi pi-exclamation-triangle text-yellow-600 mt-0.5 mr-2"></i>
                            <div class="text-sm text-yellow-800">
                                <p class="font-medium">Role Change Warning</p>
                                <p class="mt-1">
                                    Changing this user's role will immediately affect their system permissions. 
                                    This action cannot be undone.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <ng-template pTemplate="footer">
                <div class="flex justify-end gap-2">
                    <p-button
                        label="Cancel"
                        severity="secondary"
                        (click)="onCancel()"
                        [disabled]="isLoading()"
                    />
                    <p-button
                        label="Assign Role"
                        severity="success"
                        (click)="onConfirm()"
                        [disabled]="!selectedRole || selectedRole === user()?.role || isLoading()"
                        [loading]="isLoading()"
                    />
                </div>
            </ng-template>
        </p-dialog>

        <p-toast position="top-right" />
    `,
})
export class UserRoleAssignmentDialogComponent {
    // Inputs
    user = input<UserResponseDto | null>(null);
    visible = input<boolean>(false);

    // Outputs
    roleAssigned = output<{ userId: string; newRole: UserRole }>();
    cancelled = output<void>();

    // Services
    private readonly adminUserService = inject(AdminUserService);
    private readonly messageService = inject(MessageService);

    // State
    selectedRole: UserRole | null = null;
    isLoading = signal<boolean>(false);

    // Available roles for assignment (excluding current user's role)
    availableRoles = signal<Array<{ label: string; value: UserRole }>>([]);

    ngOnInit(): void {
        this.initializeRoles();
    }

    ngOnChanges(): void {
        if (this.user()) {
            this.selectedRole = this.user()?.role || null;
            this.initializeRoles();
        }
    }

    private initializeRoles(): void {
        // Active roles shown in UI (QCO is legacy, hidden)
        const activeRoles = [
            UserRole.SYSTEM_ADMIN,
            UserRole.QC_OFFICER,
            UserRole.AUDITOR,
            UserRole.DIRECTOR,
        ];

        this.availableRoles.set(
            activeRoles.map(role => ({
                label: this.getRoleLabel(role),
                value: role
            }))
        );
    }

    getRoleLabel(role: UserRole): string {
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return 'System Administrator';
            case UserRole.QC_OFFICER:
                return 'Quality Control Officer';
            case UserRole.QCO:
                return 'QCO';
            case UserRole.AUDITOR:
                return 'Auditor';
            case UserRole.DIRECTOR:
                return 'Director';
            default:
                return role;
        }
    }

    getRoleDescription(role: UserRole): string {
        return ROLE_DESCRIPTIONS[role] || 'No description available';
    }

    getRoleBadgeClass(role: UserRole): string {
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return 'bg-red-100 text-red-800';
            case UserRole.QC_OFFICER:
                return 'bg-blue-100 text-blue-800';
            case UserRole.QCO:
                return 'bg-green-100 text-green-800';
            case UserRole.AUDITOR:
                return 'bg-gray-100 text-gray-800';
            case UserRole.DIRECTOR:
                return 'bg-purple-100 text-purple-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }

    onConfirm(): void {
        if (!this.user() || !this.selectedRole) {
            return;
        }

        this.isLoading.set(true);

        this.adminUserService.assignUserRole(this.user()!.id, this.selectedRole).subscribe({
            next: () => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Role Assigned',
                    detail: `User role has been successfully updated to ${this.getRoleLabel(this.selectedRole!)}`,
                });

                this.roleAssigned.emit({
                    userId: this.user()!.id,
                    newRole: this.selectedRole!
                });

                this.reset();
            },
            error: (error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Assignment Failed',
                    detail: error.message || 'Failed to assign user role. Please try again.',
                });
                this.isLoading.set(false);
            },
        });
    }

    onCancel(): void {
        this.reset();
        this.cancelled.emit();
    }

    private reset(): void {
        this.selectedRole = null;
        this.isLoading.set(false);
    }
}
