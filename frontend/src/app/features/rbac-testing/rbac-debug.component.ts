import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { UserRole } from '@qc/shared';

@Component({
    selector: 'qc-rbac-debug',
    standalone: true,
    imports: [CommonModule, ButtonModule, CardModule, CanAccessDirective],
    template: `
        <div class="p-6">
            <p-card header="🔒 RBAC Debug Dashboard">
                <div class="mb-4">
                    <h3>👤 Current User</h3>
                    <div *ngIf="currentUser$ | async as user; else noUser">
                        <p><strong>Email:</strong> {{ user.email }}</p>
                        <p><strong>Role:</strong> "{{ user.role }}" ({{ typeof user.role }})</p>
                        <p><strong>ID:</strong> {{ user.id }}</p>
                        <p><strong>Status:</strong> {{ user.status }}</p>
                        
                        <h4>Role Comparison:</h4>
                        <p><strong>UserRole.AUDITOR:</strong> "{{ userRoleEnum.AUDITOR }}"</p>
                        <p><strong>Role Match:</strong> {{ user.role === userRoleEnum.AUDITOR ? '✅ YES' : '❌ NO' }}</p>
                        <p><strong>Role Match (QC Officer):</strong> {{ user.role === userRoleEnum.QC_OFFICER ? '✅ YES' : '❌ NO' }}</p>
                        <p><strong>Role Match (System Admin):</strong> {{ user.role === userRoleEnum.SYSTEM_ADMIN ? '✅ YES' : '❌ NO' }}</p>
                    </div>
                    <ng-template #noUser>
                        <p class="text-red-500">❌ No user data loaded</p>
                    </ng-template>
                </div>

                <div class="mb-4">
                    <h3>🔍 Permission Checks (TypeScript)</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <h4>Products:</h4>
                            <p>Create: {{ canCreateProducts() ? '✅' : '❌' }}</p>
                            <p>Read: {{ canReadProducts() ? '✅' : '❌' }}</p>
                            <p>Update: {{ canUpdateProducts() ? '✅' : '❌' }}</p>
                            <p>Delete: {{ canDeleteProducts() ? '✅' : '❌' }}</p>
                        </div>
                        <div>
                            <h4>Organizations:</h4>
                            <p>Create: {{ canCreateOrganizations() ? '✅' : '❌' }}</p>
                            <p>Read: {{ canReadOrganizations() ? '✅' : '❌' }}</p>
                            <p>Update: {{ canUpdateOrganizations() ? '✅' : '❌' }}</p>
                            <p>Delete: {{ canDeleteOrganizations() ? '✅' : '❌' }}</p>
                        </div>
                    </div>
                </div>

                <div class="mb-4">
                    <h3>🎯 Permission Checks (Directive)</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <h4>Products Buttons:</h4>
                            <div class="flex flex-col gap-2">
                                <div *canAccess="'create'" canAccessSubject="'products'">
                                    <p-button label="✅ Create Products" severity="success" size="small" />
                                </div>
                                <div *canAccess="'read'" canAccessSubject="'products'">
                                    <p-button label="✅ Read Products" severity="info" size="small" />
                                </div>
                                <div *canAccess="'update'" canAccessSubject="'products'">
                                    <p-button label="✅ Update Products" severity="secondary" size="small" />
                                </div>
                                <div *canAccess="'delete'" canAccessSubject="'products'">
                                    <p-button label="✅ Delete Products" severity="danger" size="small" />
                                </div>
                            </div>
                        </div>
                        <div>
                            <h4>Organizations Buttons:</h4>
                            <div class="flex flex-col gap-2">
                                <div *canAccess="'create'" canAccessSubject="'organizations'">
                                    <p-button label="✅ Create Organizations" severity="success" size="small" />
                                </div>
                                <div *canAccess="'read'" canAccessSubject="'organizations'">
                                    <p-button label="✅ Read Organizations" severity="info" size="small" />
                                </div>
                                <div *canAccess="'update'" canAccessSubject="'organizations'">
                                    <p-button label="✅ Update Organizations" severity="secondary" size="small" />
                                </div>
                                <div *canAccess="'delete'" canAccessSubject="'organizations'">
                                    <p-button label="✅ Delete Organizations" severity="danger" size="small" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mb-4">
                    <h3>📊 Raw Permission Data</h3>
                    <div *ngIf="userPermissions$ | async as permissions; else noPermissions">
                        <div *ngFor="let subject of getSubjects(permissions)" class="mb-2">
                            <strong>{{ subject }}:</strong> 
                            <span class="ml-2">{{ permissions[subject].join(', ') }}</span>
                        </div>
                    </div>
                    <ng-template #noPermissions>
                        <p class="text-red-500">❌ No permission data</p>
                    </ng-template>
                </div>

                <div class="mb-4">
                    <h3>🔧 Debug Values</h3>
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <h4>Actions:</h4>
                            <p><strong>Create:</strong> "{{ debugAction.Create }}"</p>
                            <p><strong>Read:</strong> "{{ debugAction.Read }}"</p>
                            <p><strong>Update:</strong> "{{ debugAction.Update }}"</p>
                            <p><strong>Delete:</strong> "{{ debugAction.Delete }}"</p>
                        </div>
                        <div>
                            <h4>Subjects:</h4>
                            <p><strong>Products:</strong> "{{ debugSubjects.PRODUCTS }}"</p>
                            <p><strong>Organizations:</strong> "{{ debugSubjects.ORGANIZATIONS }}"</p>
                        </div>
                    </div>
                </div>

                <div class="mb-4">
                    <h3>🧪 Manual Tests</h3>
                    <div class="flex gap-2">
                        <p-button 
                            label="Test Create Products" 
                            (click)="testPermission('create', 'products')"
                            severity="secondary"
                            size="small"
                        />
                        <p-button 
                            label="Test Update Products" 
                            (click)="testPermission('update', 'products')"
                            severity="secondary"
                            size="small"
                        />
                        <p-button 
                            label="Test Delete Products" 
                            (click)="testPermission('delete', 'products')"
                            severity="secondary"
                            size="small"
                        />
                    </div>
                    <div *ngIf="testResult" class="mt-2 p-2 border rounded">
                        <strong>Test Result:</strong> {{ testResult }}
                    </div>
                </div>
            </p-card>
        </div>
    `,
})
export class RbacDebugComponent {
    private readonly store = inject(Store);
    private readonly permissionsService = inject(PermissionsService);

    currentUser$ = this.store.select(AuthSelectors.selectUser);
    userPermissions$ = this.permissionsService.getUserPermissions$();
    testResult = '';

    // Expose enum for template
    userRoleEnum = UserRole;

    // Debug enum values
    debugAction = {
        Create: CaslAction.Create,
        Read: CaslAction.Read,
        Update: CaslAction.Update,
        Delete: CaslAction.Delete,
    };

    debugSubjects = {
        PRODUCTS: RbacSubjects.PRODUCTS,
        ORGANIZATIONS: RbacSubjects.ORGANIZATIONS,
    };

    canCreateProducts(): boolean {
        return this.permissionsService.can(CaslAction.Create, RbacSubjects.PRODUCTS);
    }

    canReadProducts(): boolean {
        return this.permissionsService.can(CaslAction.Read, RbacSubjects.PRODUCTS);
    }

    canUpdateProducts(): boolean {
        return this.permissionsService.can(CaslAction.Update, RbacSubjects.PRODUCTS);
    }

    canDeleteProducts(): boolean {
        return this.permissionsService.can(CaslAction.Delete, RbacSubjects.PRODUCTS);
    }

    canCreateOrganizations(): boolean {
        return this.permissionsService.can(CaslAction.Create, RbacSubjects.ORGANIZATIONS);
    }

    canReadOrganizations(): boolean {
        return this.permissionsService.can(CaslAction.Read, RbacSubjects.ORGANIZATIONS);
    }

    canUpdateOrganizations(): boolean {
        return this.permissionsService.can(CaslAction.Update, RbacSubjects.ORGANIZATIONS);
    }

    canDeleteOrganizations(): boolean {
        return this.permissionsService.can(CaslAction.Delete, RbacSubjects.ORGANIZATIONS);
    }

    getSubjects(permissions: Record<string, string[]>): string[] {
        return Object.keys(permissions);
    }

    testPermission(action: string, subject: string): void {
        const result = this.permissionsService.can(action as CaslAction, subject as RbacSubjects);
        this.testResult = `${action} ${subject}: ${result ? '✅ ALLOWED' : '❌ DENIED'}`;
        console.log('Permission test:', { action, subject, result });
    }
}
