import { Component, inject, OnInit, signal, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule } from 'primeng/paginator';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DropdownModule } from 'primeng/dropdown';
import { MessageService, ConfirmationService } from 'primeng/api';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { AdminUserService } from '@/app/core/services';
import { UserService } from '@/app/core/services';
import { UserResponseDto } from '@qc/shared/dto';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';
import { UserRoleAssignmentDialogComponent } from './user-role-assignment-dialog.component';
import { UserDetailsDialogComponent } from './user-details-dialog.component';
import { AddUserDialogComponent } from './add-user-dialog.component';
import { EditUserDialogComponent } from './edit-user-dialog.component';

@Component({
    selector: 'app-users-management',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ButtonModule,
        CardModule,
        TableModule,
        InputTextModule,
        PaginatorModule,
        TagModule,
        ToastModule,
        ConfirmDialogModule,
        DropdownModule,
        CanAccessDirective,
        UserRoleAssignmentDialogComponent,
        UserDetailsDialogComponent,
        AddUserDialogComponent,
        EditUserDialogComponent,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <p-toast position="bottom-right"></p-toast>
        <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>

        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <!-- Header Section -->
            <div class="mb-6 flex justify-between items-start">
                <div>
                    <h1 class="text-2xl font-bold text-gray-900">User Management</h1>
                    <p class="text-gray-600 mt-1">Manage user accounts, roles, and permissions</p>
                </div>
                <div *canAccess="'create'" canAccessSubject="'users'">
                    <p-button
                        label="Add User"
                        icon="pi pi-user-plus"
                        severity="primary"
                        (click)="openAddUserDialog()"
                    />
                </div>
            </div>

            <!-- Statistics Cards -->
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                    <div class="flex items-center">
                        <div class="p-2 bg-blue-100 rounded-lg">
                            <i class="pi pi-users text-blue-600"></i>
                        </div>
                        <div class="ml-3">
                            <p class="text-sm font-medium text-gray-600">Total Users</p>
                            <p class="text-2xl font-bold text-gray-900">{{ staticTotalUsers }}</p>
                        </div>
                    </div>
                </div>
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                    <div class="flex items-center">
                        <div class="p-2 bg-green-100 rounded-lg">
                            <i class="pi pi-check-circle text-green-600"></i>
                        </div>
                        <div class="ml-3">
                            <p class="text-sm font-medium text-gray-600">Active Users</p>
                            <p class="text-2xl font-bold text-gray-900">{{ staticActiveUsers }}</p>
                        </div>
                    </div>
                </div>
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                    <div class="flex items-center">
                        <div class="p-2 bg-yellow-100 rounded-lg">
                            <i class="pi pi-exclamation-triangle text-yellow-600"></i>
                        </div>
                        <div class="ml-3">
                            <p class="text-sm font-medium text-gray-600">Blocked Users</p>
                            <p class="text-2xl font-bold text-gray-900">{{ staticBlockedUsers }}</p>
                        </div>
                    </div>
                </div>
                <div class="bg-white p-4 rounded-lg shadow-sm border">
                    <div class="flex items-center">
                        <div class="p-2 bg-purple-100 rounded-lg">
                            <i class="pi pi-shield text-purple-600"></i>
                        </div>
                        <div class="ml-3">
                            <p class="text-sm font-medium text-gray-600">Admins</p>
                            <p class="text-2xl font-bold text-gray-900">{{ staticAdminUsers }}</p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Main Content -->
            <div class="bg-white shadow-sm rounded-lg">
                <div class="p-4 border-b flex justify-between items-center">
                    <div class="flex items-center space-x-4">
                        <div class="relative">
                            <input
                                type="text"
                                pInputText
                                placeholder="Search users by email, name, or role..."
                                class="pl-10 w-80"
                                [(ngModel)]="searchTerm"
                                (input)="onSearchChange()"
                            />
                        </div>
                        <p-dropdown
                            [options]="roleFilterOptions"
                            [(ngModel)]="selectedRoleFilter"
                            placeholder="Filter by role"
                            [showClear]="true"
                            (onChange)="onRoleFilterChange()"
                            [style]="{ width: '200px' }"
                        />
                    </div>
                </div>

                <p-table
                    [value]="filteredUsers()"
                    [loading]="loading"
                    styleClass="p-datatable-sm"
                    [paginator]="false"
                    responsiveLayout="scroll"
                    [rowHover]="true"
                >
                    <ng-template pTemplate="header">
                        <tr>
                            <th>User</th>
                            <th>Role</th>
                            <th>Status</th>
                            <th>Created</th>
                            <th>Actions</th>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="body" let-user>
                        <tr>
                            <td>
                                <div class="flex items-center">
                                    <div class="flex-shrink-0">
                                        <div class="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                                            <i class="pi pi-user text-gray-600"></i>
                                        </div>
                                    </div>
                                    <div class="ml-3">
                                        <div class="text-sm text-gray-500">{{ user.email }}</div>
                                        <div class="text-xs text-gray-400 font-mono">{{ user.id.substring(0, 8) }}...</div>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <p-tag
                                    [value]="getRoleLabel(user.role)"
                                    [severity]="getRoleSeverity(user.role)"
                                    [rounded]="true"
                                />
                            </td>
                            <td>
                                <p-tag 
                                    [value]="user.status || UserStatus.ACTIVE" 
                                    [severity]="getStatusSeverity(user.status)"
                                    [rounded]="true"
                                />
                            </td>
                            <td>
                                <div class="text-sm text-gray-900">{{ formatDate(user.createdAt) }}</div>
                            </td>
                            <td>
                                <div class="flex items-center space-x-1">
                                    <!-- View Details Button -->
                                    <div *canAccess="'read'" canAccessSubject="'users'">
                                        <p-button
                                            type="button"
                                            icon="pi pi-eye"
                                            class="p-button-text p-button-sm"
                                            title="View Details"
                                            (click)="viewUserDetails(user)"
                                        />
                                    </div>
                                    <!-- Edit User Button -->
                                    <div *canAccess="'update'" canAccessSubject="'users'">
                                        <p-button
                                            type="button"
                                            icon="pi pi-pencil"
                                            class="p-button-text p-button-sm"
                                            title="Edit User"
                                            (click)="editUser(user)"
                                        />
                                    </div>
                                    <!-- Assign Role Button (System Admin only) -->
                                    <div *canAccess="'update'" canAccessSubject="'users'">
                                        <p-button
                                            type="button"
                                            icon="pi pi-user-edit"
                                            class="p-button-text p-button-sm"
                                            title="Assign Role"
                                            (click)="assignUserRole(user)"
                                        />
                                    </div>
                                    <!-- Block/Unblock Button -->
                                    <div *canAccess="'delete'" canAccessSubject="'users'">
                                        <p-button
                                            type="button"
                                            [icon]="user.status === UserStatus.BLOCKED ? 'pi pi-unlock' : 'pi pi-ban'"
                                            [class]="user.status === UserStatus.BLOCKED ? 'p-button-text p-button-sm p-button-success' : 'p-button-text p-button-sm p-button-danger'"
                                            [title]="user.status === UserStatus.BLOCKED ? 'Unblock User' : 'Block User'"
                                            (click)="toggleUserStatus(user)"
                                        />
                                    </div>
                                    <!-- Delete User Button -->
                                    <div *canAccess="'delete'" canAccessSubject="'users'">
                                        <p-button
                                            type="button"
                                            icon="pi pi-trash"
                                            class="p-button-text p-button-sm p-button-danger"
                                            title="Delete User"
                                            (click)="confirmDeleteUser(user)"
                                        />
                                    </div>
                                    <!-- Reset MFA Button -->
                                    <div *canAccess="'update'" canAccessSubject="'users'">
                                        <p-button
                                            type="button"
                                            icon="pi pi-key"
                                            class="p-button-text p-button-sm p-button-warning"
                                            title="Reset MFA"
                                            (click)="resetUserMfa(user)"
                                        />
                                    </div>
                                </div>
                            </td>
                        </tr>
                    </ng-template>
                    <ng-template pTemplate="emptymessage">
                        <tr>
                            <td colspan="6" class="text-center p-6">
                                <div *ngIf="loading" class="flex items-center justify-center">
                                    <i class="pi pi-spin pi-spinner mr-2"></i>
                                    Loading users...
                                </div>
                                <div *ngIf="!loading && filteredUsers().length === 0" class="text-gray-500">
                                    <i class="pi pi-users text-4xl mb-4 block"></i>
                                    <p class="text-lg font-medium">No users found</p>
                                    <p class="text-sm">Try adjusting your search or filter criteria</p>
                                </div>
                            </td>
                        </tr>
                    </ng-template>
                </p-table>

                <div class="p-4 border-t">
                    <p-paginator
                        [rows]="limit"
                        [totalRecords]="totalRecords"
                        [rowsPerPageOptions]="[10, 25, 50]"
                        (onPageChange)="onPageChange($event)"
                        dropdownAppendTo="body"
                    ></p-paginator>
                </div>
            </div>
        </div>

        <!-- User Details Dialog -->
        <qc-user-details-dialog
            [user]="selectedUser()"
            [visible]="showUserDetailsDialog()"
            (closed)="closeUserDetailsDialog()"
        />

        <!-- Role Assignment Dialog -->
        <qc-user-role-assignment-dialog
            [user]="selectedUser()"
            [visible]="showRoleAssignmentDialog()"
            (roleAssigned)="onRoleAssigned($event)"
            (cancelled)="closeRoleAssignmentDialog()"
        />

        <!-- Add User Dialog -->
        <qc-add-user-dialog
            [visible]="showAddUserDialog()"
            (userAdded)="onUserAdded($event)"
            (cancelled)="closeAddUserDialog()"
        />

        <!-- Edit User Dialog -->
        <qc-edit-user-dialog
            [visible]="showEditUserDialog()"
            [user]="selectedUser()"
            (userUpdated)="onUserUpdated()"
            (cancelled)="closeEditUserDialog()"
        />
    `,
})
export class UsersManagementComponent implements OnInit, OnDestroy {
    readonly #adminUserService = inject(AdminUserService);
    readonly #userService = inject(UserService);
    readonly #messageService = inject(MessageService);
    readonly #confirmationService = inject(ConfirmationService);
    readonly #permissionsService = inject(PermissionsService);

    users: UserResponseDto[] = [];
    allUsers: UserResponseDto[] = []; // Store all users for statistics
    loading = true;
    userEmail = '';

    page = 1;
    limit = 10;
    totalRecords = 0;
    searchTerm = '';
    selectedRoleFilter: UserRole | null = null;

    // Static statistics - only updated on initial load
    staticTotalUsers = 0;
    staticActiveUsers = 0;
    staticBlockedUsers = 0;
    staticAdminUsers = 0;

    // Expose enums to template
    UserStatus = UserStatus;

    // Dialog states
    selectedUser = signal<UserResponseDto | null>(null);
    showUserDetailsDialog = signal<boolean>(false);
    showRoleAssignmentDialog = signal<boolean>(false);
    showAddUserDialog = signal<boolean>(false);
    showEditUserDialog = signal<boolean>(false);

    // Role filter options (QCO is legacy, hidden from UI)
    roleFilterOptions = [
        { label: 'All Roles', value: null },
        { label: 'System Administrator', value: UserRole.SYSTEM_ADMIN },
        { label: 'Quality Control Officer', value: UserRole.QC_OFFICER },
        { label: 'Auditor', value: UserRole.AUDITOR },
    ];

    // Search debounce
    private searchSubject = new Subject<string>();
    private destroy$ = new Subject<void>();

    ngOnInit(): void {
        this.loadUserProfile();
        this.loadUsers();
        
        // Set up search debounce
        this.searchSubject
            .pipe(
                debounceTime(300),
                distinctUntilChanged(),
                takeUntil(this.destroy$)
            )
            .subscribe(searchTerm => {
                this.searchTerm = searchTerm;
                this.page = 1; // Reset to first page when searching
                this.loadUsers();
            });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadUserProfile(): void {
        this.#userService.getProfile().subscribe({
            next: ({ data }) => {
                this.userEmail = data.email;
            },
        });
    }

    loadUsers(): void {
        this.loading = true;
        this.#adminUserService.getUsers(this.page, this.limit, this.searchTerm, this.selectedRoleFilter).subscribe({
            next: (response) => {
                this.users = response.users;
                this.totalRecords = response.totalCount;
                this.loading = false;
                
                // Load all users for statistics only when no filters are applied
                if (!this.searchTerm && !this.selectedRoleFilter) {
                    this.loadAllUsersForStatistics();
                }
            },
            error: () => {
                this.loading = false;
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load users',
                });
            },
        });
    }

    private loadAllUsersForStatistics(): void {
        // Load all users without pagination for statistics
        this.#adminUserService.getUsers(1, 1000, '', null).subscribe({
            next: (response) => {
                this.allUsers = response.users;
                this.calculateStaticStatistics();
            },
            error: () => {
                // If loading all users fails, we'll still show the current page data
                console.warn('Failed to load all users for statistics');
            },
        });
    }

    private calculateStaticStatistics(): void {
        this.staticTotalUsers = this.allUsers.length;
        this.staticActiveUsers = this.allUsers.filter(user => !user.status || user.status === UserStatus.ACTIVE).length;
        this.staticBlockedUsers = this.allUsers.filter(user => user.status === UserStatus.BLOCKED).length;
        this.staticAdminUsers = this.allUsers.filter(user => user.role === UserRole.SYSTEM_ADMIN).length;
    }

    onPageChange(event: any): void {
        this.page = event.page + 1;
        this.limit = event.rows;
        this.loadUsers();
    }

    onSearchChange(): void {
        this.searchSubject.next(this.searchTerm);
    }

    onRoleFilterChange(): void {
        this.page = 1;
        this.loadUsers();
    }

    // Filter users based on search term and role filter
    filteredUsers(): UserResponseDto[] {
        let filtered = this.users;

        // Apply role filter
        if (this.selectedRoleFilter) {
            filtered = filtered.filter(user => user.role === this.selectedRoleFilter);
        }

        return filtered;
    }

    // Statistics methods - now using static values calculated from allUsers

    // User actions
    viewUserDetails(user: UserResponseDto): void {
        this.selectedUser.set(user);
        this.showUserDetailsDialog.set(true);
    }

    assignUserRole(user: UserResponseDto): void {
        this.selectedUser.set(user);
        this.showRoleAssignmentDialog.set(true);
    }

    toggleUserStatus(user: UserResponseDto): void {
        const action = user.status === UserStatus.BLOCKED ? 'unblock' : 'block';
        const actionText = user.status === UserStatus.BLOCKED ? 'Unblock' : 'Block';
        
        this.#confirmationService.confirm({
            message: `Are you sure you want to ${action} ${user.email}?`,
            header: `${actionText} User`,
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                this.performUserStatusToggle(user, action);
            },
        });
    }

    private performUserStatusToggle(user: UserResponseDto, action: string): void {
        const serviceCall = action === 'block'
            ? this.#adminUserService.blockUser(user.id)
            : this.#adminUserService.unblockUser(user.id);

        serviceCall.subscribe({
            next: () => {
                this.#messageService.add({
                    severity: 'success',
                    summary: `User ${action === 'block' ? 'Blocked' : 'Unblocked'}`,
                    detail: `${user.email} has been ${action}ed`,
                });

                // Update the user in allUsers array for statistics
                const userIndex = this.allUsers.findIndex(u => u.id === user.id);
                if (userIndex !== -1) {
                    this.allUsers[userIndex] = {
                        ...this.allUsers[userIndex],
                        status: action === 'block' ? UserStatus.BLOCKED : UserStatus.ACTIVE
                    };
                    this.calculateStaticStatistics();
                }

                this.loadUsers();
            },
            error: () => {
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: `Failed to ${action} user`,
                });
            },
        });
    }

    confirmDeleteUser(user: UserResponseDto): void {
        this.#confirmationService.confirm({
            message: `Are you sure you want to delete ${user.email}? This action cannot be undone.`,
            header: 'Delete User',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.#adminUserService.deleteUser(user.id).subscribe({
                    next: () => {
                        this.#messageService.add({
                            severity: 'success',
                            summary: 'User Deleted',
                            detail: `${user.email} has been deleted`,
                        });
                        this.loadUsers();
                    },
                    error: () => {
                        this.#messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete user',
                        });
                    },
                });
            },
        });
    }

    resetUserMfa(user: UserResponseDto): void {
        this.#confirmationService.confirm({
            message: `Are you sure you want to reset MFA for ${user.email}? This will remove all MFA methods and require the user to set up MFA again on their next login.`,
            header: 'Reset MFA',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                this.performMfaReset(user);
            },
        });
    }

    private performMfaReset(user: UserResponseDto): void {
        this.#adminUserService.resetUserMfa(user.id).subscribe({
            next: (response) => {
                this.#messageService.add({
                    severity: 'success',
                    summary: 'MFA Reset',
                    detail: response.message,
                });
            },
            error: () => {
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to reset MFA for user',
                });
            },
        });
    }

    addNewUser(): void {
        this.#messageService.add({
            severity: 'info',
            summary: 'Feature Coming Soon',
            detail: 'User creation functionality will be available soon',
        });
    }

    exportUsers(): void {
        this.#messageService.add({
            severity: 'info',
            summary: 'Export Feature',
            detail: 'User export functionality will be available soon',
        });
    }

    // Dialog management
    closeUserDetailsDialog(): void {
        this.showUserDetailsDialog.set(false);
        this.selectedUser.set(null);
    }

    closeRoleAssignmentDialog(): void {
        this.showRoleAssignmentDialog.set(false);
        this.selectedUser.set(null);
    }

    openAddUserDialog(): void {
        this.showAddUserDialog.set(true);
    }

    closeAddUserDialog(): void {
        this.showAddUserDialog.set(false);
    }

    editUser(user: UserResponseDto): void {
        this.selectedUser.set(user);
        this.showEditUserDialog.set(true);
    }

    closeEditUserDialog(): void {
        this.showEditUserDialog.set(false);
        this.selectedUser.set(null);
    }

    onUserUpdated(): void {
        this.closeEditUserDialog();
        this.loadUsers();
        this.loadAllUsersForStatistics();
    }

    onRoleAssigned(event: { userId: string; newRole: UserRole }): void {
        this.closeRoleAssignmentDialog();
        
        // Update the user in allUsers array for statistics
        const userIndex = this.allUsers.findIndex(u => u.id === event.userId);
        if (userIndex !== -1) {
            this.allUsers[userIndex] = {
                ...this.allUsers[userIndex],
                role: event.newRole
            };
            this.calculateStaticStatistics();
        }
        
        this.loadUsers(); // Refresh the user list
    }

    onUserAdded(event: { email: string; firstName?: string; lastName?: string }): void {
        this.closeAddUserDialog();
        this.loadUsers(); // Refresh the user list to show the new user
        this.loadAllUsersForStatistics(); // Refresh statistics
    }

    // Utility methods
    getRoleLabel(role: UserRole): string {
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return 'System Administrator';
            case UserRole.QC_OFFICER:
                return 'Quality Control Officer';
            case UserRole.AUDITOR:
                return 'Auditor';
            default:
                return role;
        }
    }

    getRoleSeverity(role: UserRole): string {
        switch (role) {
            case UserRole.SYSTEM_ADMIN:
                return 'danger';
            case UserRole.QC_OFFICER:
                return 'info';
            case UserRole.AUDITOR:
                return 'secondary';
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
                return 'success'; // Default to active if no status
        }
    }

    formatDate(date: string | Date | undefined): string {
        if (!date) return 'Not available';
        const dateObj = typeof date === 'string' ? new Date(date) : date;
        return dateObj.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    }
}
