import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';

export enum UserRole {
    SYSTEM_ADMIN = 'System Administrator',
    QC_OFFICER = 'Quality Control Officer',
    DISPOSITION_CONSULTANT = 'Disposition Consultant',
    AUDITOR = 'Auditor',
}

export interface RoleInfo {
    role: UserRole;
    description: string;
    hierarchy: number;
}

export interface UserPermissionSummary {
    role: UserRole | null;
    dataAccessLevel: 'FULL' | 'LIMITED' | 'READ_ONLY' | 'NONE';
    isSystemAdmin: boolean;
    hasAdminPrivileges: boolean;
    canManageUsers: boolean;
}

export interface UserEntity {
    id: string;
    email: string;
    role: UserRole;
    status: string;
    createdAt: string;
}

@Injectable({
    providedIn: 'root',
})
export class RbacService {
    private baseUrl = `${APP_CONFIG.apiUrl}/rbac`;

    constructor(private http: HttpClient) {}

    // =================== ROLE MANAGEMENT ===================

    /**
     * Get all available roles (System Admin only)
     */
    getAllRoles(): Observable<RoleInfo[]> {
        return this.http.get<{ data: RoleInfo[] }>(`${this.baseUrl}/roles`).pipe(
            map(response => response.data)
        );
    }

    // =================== USER ROLE OPERATIONS ===================

    /**
     * Assign role to user (System Admin only)
     */
    assignRoleToUser(userId: string, role: UserRole): Observable<UserEntity> {
        return this.http.post<{ data: UserEntity }>(`${this.baseUrl}/users/${userId}/roles`, { role }).pipe(
            map(response => response.data)
        );
    }

    /**
     * Get user's role (System Admin or QC Officer)
     */
    getUserRole(userId: string): Observable<{ role: UserRole | null }> {
        return this.http.get<{ data: { role: UserRole | null } }>(`${this.baseUrl}/users/${userId}/roles`).pipe(
            map(response => response.data)
        );
    }

    /**
     * Get users with specific role (System Admin or QC Officer)
     */
    getUsersByRole(role: UserRole): Observable<UserEntity[]> {
        return this.http.get<{ data: UserEntity[] }>(`${this.baseUrl}/users/role/${role}`).pipe(
            map(response => response.data)
        );
    }

    // =================== PERMISSION CHECKS ===================

    /**
     * Get user permission summary (System Admin or QC Officer)
     */
    getUserPermissionSummary(userId: string): Observable<UserPermissionSummary> {
        return this.http.get<{ data: UserPermissionSummary }>(`${this.baseUrl}/users/${userId}/permissions/summary`).pipe(
            map(response => response.data)
        );
    }

    /**
     * Get current user's permissions
     */
    getMyPermissions(): Observable<UserPermissionSummary> {
        return this.http.get<{ data: UserPermissionSummary }>(`${this.baseUrl}/my-permissions`).pipe(
            map(response => response.data)
        );
    }

    /**
     * Check if user can perform operation on resource (System Admin or QC Officer)
     */
    canPerformOperation(
        userId: string,
        operation: 'create' | 'read' | 'update' | 'delete',
        resource: string
    ): Observable<{ canPerform: boolean }> {
        return this.http.get<{ data: { canPerform: boolean } }>(
            `${this.baseUrl}/users/${userId}/can-perform/${operation}/${resource}`
        ).pipe(
            map(response => response.data)
        );
    }
}
