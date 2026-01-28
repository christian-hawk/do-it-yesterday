import { Component, inject, signal, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { DividerModule } from 'primeng/divider';
import { UserResponseDto } from '@qc/shared/dto';
import { UserRole } from '@qc/shared/enums';
import { ROLE_DESCRIPTIONS, ROLE_PERMISSIONS } from '@/app/shared/constants/role-descriptions';

@Component({
    selector: 'qc-user-details-dialog',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        DialogModule,
        TagModule,
        DividerModule,
    ],
    template: `
        <p-dialog
            [visible]="visible()"
            [modal]="true"
            [closable]="true"
            [draggable]="false"
            [resizable]="false"
            [style]="{ width: '600px' }"
            header="User Details"
            (onHide)="onClose()"
            (visibleChange)="onClose()"
        >
            <div class="p-4" *ngIf="user() as selectedUser">
                <!-- User Basic Information -->
                <div class="space-y-6">
                    <div class="bg-gray-50 p-4 rounded-lg">
                        <h4 class="font-medium text-gray-900 mb-4">Basic Information</h4>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div *ngIf="selectedUser.firstName || selectedUser.lastName">
                                <label class="block text-sm font-medium text-gray-600">Name</label>
                                <p class="mt-1 text-gray-900">
                                    {{ getFullName(selectedUser) }}
                                </p>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-600">Email</label>
                                <p class="mt-1 text-gray-900">{{ selectedUser.email }}</p>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-600">User ID</label>
                                <p class="mt-1 text-gray-900 font-mono text-sm">{{ selectedUser.id }}</p>
                            </div>
                        </div>
                    </div>

                    <!-- Role Information -->
                    <div class="bg-blue-50 p-4 rounded-lg">
                        <h4 class="font-medium text-gray-900 mb-4">Role Information</h4>
                        <div class="space-y-3">
                            <div>
                                <label class="block text-sm font-medium text-gray-600">Current Role</label>
                                <div class="mt-1">
                                    <p-tag
                                        [value]="getRoleLabel(selectedUser.role)"
                                        [severity]="getRoleSeverity(selectedUser.role)"
                                        [rounded]="true"
                                    />
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-600">Role Description</label>
                                <p class="mt-1 text-sm text-gray-700">{{ getRoleDescription(selectedUser.role) }}</p>
                            </div>
                        </div>
                    </div>

                    <!-- Permissions -->
                    <div class="bg-green-50 p-4 rounded-lg">
                        <h4 class="font-medium text-gray-900 mb-4">Permissions</h4>
                        <div class="space-y-2">
                            <p class="text-sm text-gray-600 mb-3">This user has the following permissions:</p>
                            <ul class="space-y-1">
                                <li *ngFor="let permission of getRolePermissions(selectedUser.role)" 
                                    class="flex items-center text-sm text-gray-700">
                                    <i class="pi pi-check-circle text-green-600 mr-2"></i>
                                    {{ permission }}
                                </li>
                            </ul>
                        </div>
                    </div>

                    <!-- Account Status -->
                    <div class="bg-yellow-50 p-4 rounded-lg">
                        <h4 class="font-medium text-gray-900 mb-4">Account Status</h4>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-sm font-medium text-gray-600">Status</label>
                                <div class="mt-1">
                                    <p-tag
                                        [value]="selectedUser.status || 'Active'"
                                        [severity]="getStatusSeverity(selectedUser.status)"
                                        [rounded]="true"
                                    />
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm font-medium text-gray-600">Created</label>
                                <p class="mt-1 text-gray-900">{{ formatDate(selectedUser.createdAt) }}</p>
                            </div>
                            <div *ngIf="selectedUser.updatedAt">
                                <label class="block text-sm font-medium text-gray-600">Last Updated</label>
                                <p class="mt-1 text-gray-900">{{ formatDate(selectedUser.updatedAt) }}</p>
                            </div>
                        </div>
                    </div>

                </div>
            </div>

            <ng-template pTemplate="footer">
                <div class="flex justify-end gap-2">
                    <p-button
                        label="Close"
                        severity="secondary"
                        (click)="onClose()"
                    />
                </div>
            </ng-template>
        </p-dialog>
    `,
})
export class UserDetailsDialogComponent {
    // Inputs
    user = input<UserResponseDto | null>(null);
    visible = input<boolean>(false);

    // Outputs
    closed = output<void>();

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

    getRolePermissions(role: UserRole): string[] {
        return ROLE_PERMISSIONS[role] || [];
    }

    getRoleSeverity(role: UserRole): string {
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return 'danger';
            case UserRole.QC_OFFICER:
                return 'info';
            case UserRole.QCO:
                return 'success';
            case UserRole.AUDITOR:
                return 'secondary';
            case UserRole.DIRECTOR:
                return 'contrast';
            default:
                return 'secondary';
        }
    }

    getStatusSeverity(status: string | undefined): string {
        switch (status?.toLowerCase()) {
            case 'active':
                return 'success';
            case 'inactive':
                return 'warning';
            case 'blocked':
                return 'danger';
            case 'pending':
                return 'info';
            default:
                return 'secondary';
        }
    }

    formatDate(date: string | Date | undefined): string {
        if (!date) return 'Not available';
        const dateObj = typeof date === 'string' ? new Date(date) : date;
        return dateObj.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    }

    onClose(): void {
        this.closed.emit();
    }

    getFullName(user: UserResponseDto): string {
        return [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Not set';
    }
}
