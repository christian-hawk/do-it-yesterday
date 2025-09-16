import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RbacService, UserRole, RoleInfo, UserPermissionSummary, UserEntity } from '../../shared/services/rbac.service';

@Component({
    selector: 'app-rbac-testing',
    standalone: true,
    imports: [CommonModule, FormsModule],
    template: `
        <div class="rbac-testing-container">
            <h1>RBAC System Testing</h1>

            <!-- Current User Permissions -->
            <div class="section">
                <h2>My Permissions</h2>
                <button (click)="loadMyPermissions()" class="btn btn-primary">Load My Permissions</button>
                <div *ngIf="myPermissions" class="permissions-display">
                    <div class="permission-item">
                        <strong>Role:</strong> {{ myPermissions.role || 'None' }}
                    </div>
                    <div class="permission-item">
                        <strong>Data Access Level:</strong> {{ myPermissions.dataAccessLevel }}
                    </div>
                    <div class="permission-item">
                        <strong>Is System Admin:</strong> {{ myPermissions.isSystemAdmin ? 'Yes' : 'No' }}
                    </div>
                    <div class="permission-item">
                        <strong>Has Admin Privileges:</strong> {{ myPermissions.hasAdminPrivileges ? 'Yes' : 'No' }}
                    </div>
                    <div class="permission-item">
                        <strong>Can Manage Users:</strong> {{ myPermissions.canManageUsers ? 'Yes' : 'No' }}
                    </div>
                </div>
            </div>

            <!-- Available Roles -->
            <div class="section">
                <h2>Available Roles</h2>
                <button (click)="loadAllRoles()" class="btn btn-secondary">Load All Roles</button>
                <div *ngIf="allRoles.length > 0" class="roles-list">
                    <div *ngFor="let roleInfo of allRoles" class="role-item">
                        <div><strong>{{ roleInfo.role }}</strong></div>
                        <div class="role-description">{{ roleInfo.description }}</div>
                        <div class="role-hierarchy">Hierarchy: {{ roleInfo.hierarchy }}</div>
                    </div>
                </div>
            </div>

            <!-- Role Assignment -->
            <div class="section">
                <h2>Role Assignment</h2>
                <div class="form-group">
                    <label for="targetUserId">User ID:</label>
                    <input 
                        id="targetUserId"
                        type="text" 
                        [(ngModel)]="targetUserId" 
                        placeholder="Enter user ID"
                        class="form-control"
                    />
                </div>
                <div class="form-group">
                    <label for="selectedRole">Role:</label>
                    <select id="selectedRole" [(ngModel)]="selectedRole" class="form-control">
                        <option value="">Select a role</option>
                        <option [value]="role" *ngFor="let role of roleOptions">{{ role }}</option>
                    </select>
                </div>
                <button 
                    (click)="assignRole()" 
                    [disabled]="!targetUserId || !selectedRole"
                    class="btn btn-primary"
                >
                    Assign Role
                </button>
            </div>

            <!-- User Role Lookup -->
            <div class="section">
                <h2>User Role Lookup</h2>
                <div class="form-group">
                    <label for="lookupUserId">User ID:</label>
                    <input 
                        id="lookupUserId"
                        type="text" 
                        [(ngModel)]="lookupUserId" 
                        placeholder="Enter user ID"
                        class="form-control"
                    />
                </div>
                <button 
                    (click)="lookupUserRole()" 
                    [disabled]="!lookupUserId"
                    class="btn btn-secondary"
                >
                    Get User Role
                </button>
                <div *ngIf="lookedUpRole" class="result">
                    <strong>User Role:</strong> {{ lookedUpRole || 'None' }}
                </div>
            </div>

            <!-- Permission Check -->
            <div class="section">
                <h2>Permission Check</h2>
                <div class="form-group">
                    <label for="checkUserId">User ID:</label>
                    <input 
                        id="checkUserId"
                        type="text" 
                        [(ngModel)]="checkUserId" 
                        placeholder="Enter user ID"
                        class="form-control"
                    />
                </div>
                <div class="form-group">
                    <label for="operation">Operation:</label>
                    <select id="operation" [(ngModel)]="operation" class="form-control">
                        <option value="">Select operation</option>
                        <option value="create">Create</option>
                        <option value="read">Read</option>
                        <option value="update">Update</option>
                        <option value="delete">Delete</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="resource">Resource:</label>
                    <select id="resource" [(ngModel)]="resource" class="form-control">
                        <option value="">Select resource</option>
                        <option value="clients">Clients</option>
                        <option value="projects">Projects</option>
                        <option value="documents">Documents</option>
                        <option value="products">Products</option>
                        <option value="users">Users</option>
                        <option value="system_config">System Config</option>
                    </select>
                </div>
                <button 
                    (click)="checkPermission()" 
                    [disabled]="!checkUserId || !operation || !resource"
                    class="btn btn-secondary"
                >
                    Check Permission
                </button>
                <div *ngIf="permissionResult !== null" class="result">
                    <strong>Can Perform:</strong> {{ permissionResult ? 'Yes' : 'No' }}
                </div>
            </div>

            <!-- Users by Role -->
            <div class="section">
                <h2>Users by Role</h2>
                <div class="form-group">
                    <label for="roleFilter">Role:</label>
                    <select id="roleFilter" [(ngModel)]="roleFilter" class="form-control">
                        <option value="">Select role</option>
                        <option [value]="role" *ngFor="let role of roleOptions">{{ role }}</option>
                    </select>
                </div>
                <button 
                    (click)="loadUsersByRole()" 
                    [disabled]="!roleFilter"
                    class="btn btn-secondary"
                >
                    Get Users
                </button>
                <div *ngIf="usersByRole.length > 0" class="users-list">
                    <div *ngFor="let user of usersByRole" class="user-item">
                        <div><strong>{{ user.email }}</strong></div>
                        <div>ID: {{ user.id }}</div>
                        <div>Role: {{ user.role }}</div>
                        <div>Status: {{ user.status }}</div>
                    </div>
                </div>
            </div>

            <!-- Error Display -->
            <div *ngIf="errorMessage" class="error-message">
                <strong>Error:</strong> {{ errorMessage }}
            </div>

            <!-- Success Display -->
            <div *ngIf="successMessage" class="success-message">
                <strong>Success:</strong> {{ successMessage }}
            </div>
        </div>
    `,
    styles: [`
        .rbac-testing-container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }

        .section {
            background: #f8f9fa;
            border: 1px solid #dee2e6;
            border-radius: 8px;
            padding: 20px;
            margin-bottom: 20px;
        }

        .section h2 {
            margin-top: 0;
            color: #495057;
            border-bottom: 2px solid #007bff;
            padding-bottom: 10px;
        }

        .form-group {
            margin-bottom: 15px;
        }

        .form-group label {
            display: block;
            margin-bottom: 5px;
            font-weight: 500;
        }

        .form-control {
            width: 100%;
            padding: 8px 12px;
            border: 1px solid #ced4da;
            border-radius: 4px;
            font-size: 14px;
        }

        .btn {
            padding: 8px 16px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
            margin-right: 10px;
            margin-bottom: 10px;
        }

        .btn-primary {
            background-color: #007bff;
            color: white;
        }

        .btn-secondary {
            background-color: #6c757d;
            color: white;
        }

        .btn:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }

        .permissions-display {
            background: white;
            border: 1px solid #dee2e6;
            border-radius: 4px;
            padding: 15px;
            margin-top: 10px;
        }

        .permission-item {
            margin-bottom: 8px;
        }

        .roles-list {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 15px;
            margin-top: 15px;
        }

        .role-item {
            background: white;
            border: 1px solid #dee2e6;
            border-radius: 4px;
            padding: 15px;
        }

        .role-description {
            color: #6c757d;
            font-size: 14px;
            margin-top: 5px;
        }

        .role-hierarchy {
            color: #28a745;
            font-size: 12px;
            margin-top: 5px;
        }

        .users-list {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
            gap: 15px;
            margin-top: 15px;
        }

        .user-item {
            background: white;
            border: 1px solid #dee2e6;
            border-radius: 4px;
            padding: 15px;
            font-size: 14px;
        }

        .result {
            background: #e7f3ff;
            border: 1px solid #b3d7ff;
            border-radius: 4px;
            padding: 10px;
            margin-top: 10px;
        }

        .error-message {
            background: #f8d7da;
            border: 1px solid #f5c6cb;
            border-radius: 4px;
            padding: 15px;
            color: #721c24;
            margin-top: 20px;
        }

        .success-message {
            background: #d4edda;
            border: 1px solid #c3e6cb;
            border-radius: 4px;
            padding: 15px;
            color: #155724;
            margin-top: 20px;
        }
    `]
})
export class RbacTestingComponent implements OnInit {
    // Data properties
    myPermissions: UserPermissionSummary | null = null;
    allRoles: RoleInfo[] = [];
    usersByRole: UserEntity[] = [];
    
    // Form properties
    targetUserId = '';
    selectedRole: UserRole | '' = '';
    lookupUserId = '';
    lookedUpRole: UserRole | null = null;
    checkUserId = '';
    operation: 'create' | 'read' | 'update' | 'delete' | '' = '';
    resource = '';
    roleFilter: UserRole | '' = '';
    
    // UI state
    errorMessage = '';
    successMessage = '';
    permissionResult: boolean | null = null;

    // Role options
    roleOptions: UserRole[] = [
        UserRole.SYSTEM_ADMIN,
        UserRole.QC_OFFICER,
        UserRole.DISPOSITION_CONSULTANT,
        UserRole.AUDITOR
    ];

    constructor(private rbacService: RbacService) {}

    ngOnInit() {
        this.loadMyPermissions();
    }

    loadMyPermissions() {
        this.clearMessages();
        this.rbacService.getMyPermissions().subscribe({
            next: (permissions) => {
                this.myPermissions = permissions;
                this.successMessage = 'Permissions loaded successfully';
            },
            error: (error) => {
                this.errorMessage = `Failed to load permissions: ${error.error?.message || error.message}`;
            }
        });
    }

    loadAllRoles() {
        this.clearMessages();
        this.rbacService.getAllRoles().subscribe({
            next: (roles) => {
                this.allRoles = roles;
                this.successMessage = 'Roles loaded successfully';
            },
            error: (error) => {
                this.errorMessage = `Failed to load roles: ${error.error?.message || error.message}`;
            }
        });
    }

    assignRole() {
        if (!this.targetUserId || !this.selectedRole) return;
        
        this.clearMessages();
        this.rbacService.assignRoleToUser(this.targetUserId, this.selectedRole as UserRole).subscribe({
            next: (user) => {
                this.successMessage = `Role ${this.selectedRole} assigned to user ${user.email}`;
                this.targetUserId = '';
                this.selectedRole = '';
            },
            error: (error) => {
                this.errorMessage = `Failed to assign role: ${error.error?.message || error.message}`;
            }
        });
    }

    lookupUserRole() {
        if (!this.lookupUserId) return;
        
        this.clearMessages();
        this.rbacService.getUserRole(this.lookupUserId).subscribe({
            next: (response) => {
                this.lookedUpRole = response.role;
                this.successMessage = 'User role retrieved successfully';
            },
            error: (error) => {
                this.errorMessage = `Failed to lookup user role: ${error.error?.message || error.message}`;
            }
        });
    }

    checkPermission() {
        if (!this.checkUserId || !this.operation || !this.resource) return;
        
        this.clearMessages();
        this.rbacService.canPerformOperation(
            this.checkUserId, 
            this.operation as 'create' | 'read' | 'update' | 'delete', 
            this.resource
        ).subscribe({
            next: (response) => {
                this.permissionResult = response.canPerform;
                this.successMessage = 'Permission check completed';
            },
            error: (error) => {
                this.errorMessage = `Failed to check permission: ${error.error?.message || error.message}`;
            }
        });
    }

    loadUsersByRole() {
        if (!this.roleFilter) return;
        
        this.clearMessages();
        this.rbacService.getUsersByRole(this.roleFilter as UserRole).subscribe({
            next: (users) => {
                this.usersByRole = users;
                this.successMessage = `Found ${users.length} users with role ${this.roleFilter}`;
            },
            error: (error) => {
                this.errorMessage = `Failed to load users: ${error.error?.message || error.message}`;
            }
        });
    }

    private clearMessages() {
        this.errorMessage = '';
        this.successMessage = '';
        this.permissionResult = null;
    }
}
