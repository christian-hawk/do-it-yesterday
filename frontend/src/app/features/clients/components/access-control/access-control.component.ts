import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Store } from '@ngrx/store';
import { firstValueFrom } from 'rxjs';
import { HeaderComponent } from '@/app/shared/components/header.component';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { UsersService, User } from '../../../../core/services/users.service';
import { UserRole, UserStatus } from '@qc/shared/enums';
import { selectUser } from '@/app/+state/auth/auth.selectors';

interface ClientRecord {
    id: string;
    documentNumber: string;
    clientName: string;
    clientAddress: string;
}

interface UserClientAccess {
    id: string;
    userId: string;
    clientId: string;
    userName: string;
    userEmail: string;
    userRole: string;
    clientName: string;
    clientDocumentNumber: string;
    grantedAt: string;
}

@Component({
    selector: 'qc-access-control',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        HeaderComponent,
        ButtonModule,
        TableModule,
        InputTextModule,
        SelectModule,
        DialogModule,
        ConfirmDialogModule,
        ToastModule,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header title="Client Access Control">
            <div class="flex gap-4">
                <div *ngIf="isSysAdmin">
                    <p-button
                        label="Grant Access"
                        icon="pi pi-plus"
                        (click)="showGrantAccessDialog()"
                    />
                </div>
            </div>
        </qc-header>

        <div class="p-10">
            <!-- Search and Filter Section -->
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
                <div class="p-6">
                    <form [formGroup]="searchForm">
                        <div class="flex flex-col md:flex-row gap-4">
                            <div class="flex-1">
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by user name, email, or client name..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                    pSize="large"
                                />
                            </div>
                            <div class="flex gap-4">
                                <p-select
                                    [options]="roleOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="All Roles"
                                    formControlName="roleFilter"
                                    [showClear]="true"
                                    appendTo="body"
                                    [style]="{'min-width': '200px'}"
                                />
                                <p-select
                                    [options]="clientOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="All Clients"
                                    formControlName="clientFilter"
                                    [showClear]="true"
                                    appendTo="body"
                                    [style]="{'min-width': '250px'}"
                                />
                            </div>
                        </div>
                    </form>
                </div>
            </div>

            <!-- Access Control Table -->
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <h3 class="text-xl font-semibold mb-4">User-Client Access Permissions</h3>
                    
                    <div *ngIf="loading()" class="flex justify-center py-8">
                        <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
                    </div>

                    <p-table
                        *ngIf="!loading()"
                        [value]="filteredAccessList()"
                        [paginator]="true"
                        [rows]="10"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} access permissions"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th>User</th>
                                <th>Role</th>
                                <th>Client</th>
                                <th>Document Number</th>
                                <th>Granted At</th>
                                <th></th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-access>
                            <tr>
                                <td>
                                    <div class="font-semibold">{{ access.userName }}</div>
                                    <div class="text-sm text-gray-500">{{ access.userEmail }}</div>
                                </td>
                                <td>
                                    <span class="px-2 py-1 rounded-full text-xs font-medium"
                                          [ngClass]="getRoleBadgeClass(access.userRole)">
                                        {{ access.userRole }}
                                    </span>
                                </td>
                                <td>
                                    <div class="font-medium">{{ access.clientName }}</div>
                                </td>
                                <td>
                                    <span class="font-mono text-sm">{{ access.clientDocumentNumber }}</span>
                                </td>
                                <td>{{ formatDate(access.grantedAt) }}</td>
                                <td>
                                    <div class="min-h-[48px] flex items-center justify-end">
                                        <p-button
                                            *ngIf="isSysAdmin"
                                            variant="text"
                                            severity="danger"
                                            size="small"
                                            icon="pi pi-trash"
                                            (click)="revokeAccess(access)"
                                            pTooltip="Revoke Access"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>

                    <div *ngIf="!loading() && filteredAccessList().length === 0" class="text-center py-8 text-gray-500">
                        No access permissions found. Grant access to users to get started.
                    </div>
                </div>
            </div>
        </div>

        <!-- Grant Access Dialog -->
        <p-dialog
            header="Grant Client Access"
            [(visible)]="showGrantDialog"
            [modal]="true"
            [style]="{ width: '600px', 'z-index': '9999' }"
            [closable]="true"
            [draggable]="false"
            [resizable]="false"
            appendTo="body"
        >
            <form [formGroup]="grantAccessForm" (ngSubmit)="grantAccess()">
                <div class="grid grid-cols-1 gap-4">
                    <div>
                        <label class="block text-sm font-medium mb-2">Select User</label>
                        <p-select
                            [options]="users()"
                            optionLabel="displayName"
                            optionValue="id"
                            placeholder="Choose a user..."
                            formControlName="userId"
                            [loading]="loadingUsers()"
                            [showClear]="true"
                            [filter]="true"
                            filterBy="displayName"
                            appendTo="body"
                            [style]="{'width': '100%'}"
                        />
                    </div>
                    <div>
                        <label class="block text-sm font-medium mb-2">Select Client</label>
                        <p-select
                            [options]="clients()"
                            optionLabel="displayName"
                            optionValue="id"
                            placeholder="Choose a client..."
                            formControlName="clientId"
                            [loading]="loadingClients()"
                            [showClear]="true"
                            [filter]="true"
                            filterBy="displayName"
                            appendTo="body"
                            [style]="{'width': '100%'}"
                        />
                    </div>
                </div>
                
                <div class="flex justify-end gap-2 mt-6">
                    <p-button
                        type="button"
                        label="Cancel"
                        severity="secondary"
                        (click)="cancelGrantAccess()"
                    />
                    <p-button
                        type="submit"
                        label="Grant Access"
                        [loading]="grantingAccess()"
                        [disabled]="!grantAccessForm.valid"
                    />
                </div>
            </form>
        </p-dialog>

        <p-confirmDialog />
        <p-toast position="bottom-right" />
    `,
})
export class AccessControlComponent implements OnInit {
    private store = inject(Store);

    // Current user info
    private currentUserId: string | null = null;
    private currentUserRole: string | null = null;
    private currentUserAccessibleClientIds: Set<string> = new Set();

    get isSysAdmin(): boolean {
        return this.currentUserRole === UserRole.SYSTEM_ADMIN;
    }

    // Signals
    accessList = signal<UserClientAccess[]>([]);
    users = signal<User[]>([]);
    clients = signal<ClientRecord[]>([]);
    loading = signal<boolean>(false);
    loadingUsers = signal<boolean>(false);
    loadingClients = signal<boolean>(false);
    grantingAccess = signal<boolean>(false);
    showGrantDialog = signal<boolean>(false);
    filterValues = signal<{ searchTerm: string; roleFilter: string; clientFilter: string }>({ searchTerm: '', roleFilter: '', clientFilter: '' });

    // Forms
    searchForm: FormGroup;
    grantAccessForm: FormGroup;

    // Filter options (excluding roles that have full access)
    roleOptions = [
        { label: 'All Roles', value: '' },
        { label: 'Quality Control Officer', value: UserRole.QC_OFFICER },
        { label: 'Auditor', value: UserRole.AUDITOR },
    ];

    clientOptions: { label: string; value: string }[] = [];

    constructor(
        private fb: FormBuilder,
        private clientRecordsService: ClientRecordsService,
        private usersService: UsersService,
        private messageService: MessageService,
        private confirmationService: ConfirmationService,
    ) {
        this.searchForm = this.fb.group({
            searchTerm: [''],
            roleFilter: [''],
            clientFilter: [''],
        });

        this.grantAccessForm = this.fb.group({
            userId: ['', Validators.required],
            clientId: ['', Validators.required],
        });
    }

    ngOnInit(): void {
        this.loadData();
        this.setupSearchForm();
    }

    private setupSearchForm(): void {
        this.searchForm.valueChanges.subscribe((values) => {
            this.filterValues.set({
                searchTerm: values.searchTerm || '',
                roleFilter: values.roleFilter || '',
                clientFilter: values.clientFilter || '',
            });
        });
    }

    private async loadData(): Promise<void> {
        this.loading.set(true);
        try {
            // Get current user first
            const user = await firstValueFrom(this.store.select(selectUser));
            this.currentUserId = user?.id || null;
            this.currentUserRole = user?.role || null;

            // Load access list first to determine current user's accessible clients
            await this.loadAccessList();

            // For non-admins, determine which clients they have access to
            if (this.currentUserRole !== UserRole.SYSTEM_ADMIN && this.currentUserId) {
                this.currentUserAccessibleClientIds = new Set(
                    this.accessList()
                        .filter((a) => a.userId === this.currentUserId)
                        .map((a) => a.clientId)
                );
            }

            await Promise.all([
                this.loadUsers(),
                this.loadClients(),
            ]);
        } finally {
            this.loading.set(false);
        }
    }

    private async loadAccessList(): Promise<void> {
        try {
            const accessData = await this.clientRecordsService.getUserClientAccess().toPromise();
            this.accessList.set(accessData || []);
        } catch (error: any) {
            console.error('Error loading access list:', error);
            console.error('Error details:', {
                status: error?.status,
                message: error?.message,
                error: error?.error
            });
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: `Failed to load access permissions: ${error?.message || error?.error?.message || 'Unknown error'}`,
            });
        }
    }

    private async loadUsers(): Promise<void> {
        this.loadingUsers.set(true);
        try {
            const users = await this.usersService.getAllUsers().toPromise();
            // Filter out System Admins (they already have full access), Blocked users,
            // and the currently logged-in user (cannot grant access to yourself)
            const filteredUsers = (users || []).filter((user: User) =>
                user.role !== UserRole.SYSTEM_ADMIN &&
                user.status !== UserStatus.BLOCKED &&
                user.id !== this.currentUserId
            );
            this.users.set(filteredUsers.map((user: User) => ({
                ...user,
                displayName: `${user.email} (${user.role})`
            })));
        } catch (error: any) {
            console.error('Error loading users:', error);
        } finally {
            this.loadingUsers.set(false);
        }
    }

    private async loadClients(): Promise<void> {
        this.loadingClients.set(true);
        try {
            const response = await this.clientRecordsService.getClientRecords().toPromise();
            let clients = response?.data || [];

            // Non-admin users can only manage access for clients they themselves have access to
            if (this.currentUserRole !== UserRole.SYSTEM_ADMIN && this.currentUserAccessibleClientIds.size > 0) {
                clients = clients.filter((client: any) => this.currentUserAccessibleClientIds.has(client.id));
            }

            this.clients.set(clients.map((client: any) => ({
                ...client,
                displayName: `${client.clientName} (${client.documentNumber})`
            })));

            // Update client filter options
            this.clientOptions = [
                { label: 'All Clients', value: '' },
                ...clients.map((client: any) => ({
                    label: `${client.clientName} (${client.documentNumber})`,
                    value: client.id
                }))
            ];
        } catch (error: any) {
            console.error('Error loading clients:', error);
        } finally {
            this.loadingClients.set(false);
        }
    }

    filteredAccessList = computed<UserClientAccess[]>(() => {
        const { searchTerm: rawSearch, roleFilter, clientFilter } = this.filterValues();
        const searchTerm = rawSearch?.toLowerCase() || '';
        const isAdmin = this.currentUserRole === UserRole.SYSTEM_ADMIN;

        // Build the set of accessible client IDs from the loaded clients list
        // (covers both explicit grants and shipment-based access)
        const accessibleClientIds = new Set(this.clients().map((c: any) => c.id));

        return this.accessList().filter(access => {
            // Filter out System Admins as they have inherent access
            if (access.userRole === UserRole.SYSTEM_ADMIN) {
                return false;
            }

            // Non-admin users can only see access records for their own accessible clients
            if (!isAdmin && !accessibleClientIds.has(access.clientId)) {
                return false;
            }

            const matchesSearch = !searchTerm ||
                (access.userName?.toLowerCase() || '').includes(searchTerm) ||
                (access.userEmail?.toLowerCase() || '').includes(searchTerm) ||
                (access.clientName?.toLowerCase() || '').includes(searchTerm);

            const matchesRole = !roleFilter || access.userRole === roleFilter;
            const matchesClient = !clientFilter || access.clientId === clientFilter;

            return matchesSearch && matchesRole && matchesClient;
        });
    });

    showGrantAccessDialog(): void {
        this.grantAccessForm.reset();
        this.showGrantDialog.set(true);
    }

    cancelGrantAccess(): void {
        this.showGrantDialog.set(false);
        this.grantAccessForm.reset();
    }

    async grantAccess(): Promise<void> {
        if (!this.grantAccessForm.valid) return;

        this.grantingAccess.set(true);
        try {
            const { userId, clientId } = this.grantAccessForm.value;
            
            // Call the backend API to grant access
            await this.clientRecordsService.grantUserAccess(clientId, userId).toPromise();
            
            this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Access granted successfully',
            });

            this.showGrantDialog.set(false);
            this.grantAccessForm.reset();
            await this.loadAccessList();
        } catch (error: any) {
            console.error('Error granting access:', error);
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to grant access',
            });
        } finally {
            this.grantingAccess.set(false);
        }
    }

    revokeAccess(access: UserClientAccess): void {
        this.confirmationService.confirm({
            message: `Are you sure you want to revoke access for ${access.userName} to ${access.clientName}?`,
            header: 'Confirm Revoke Access',
            icon: 'pi pi-exclamation-triangle',
            accept: async () => {
                try {
                    await this.clientRecordsService.revokeUserAccess(access.clientId, access.userId).toPromise();
                    
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Access revoked successfully',
                    });

                    await this.loadAccessList();
                } catch (error: any) {
                    console.error('Error revoking access:', error);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to revoke access',
                    });
                }
            }
        });
    }

    getRoleBadgeClass(role: string): string {
        const roleClasses: { [key: string]: string } = {
            [UserRole.SYSTEM_ADMIN]: 'bg-red-100 text-red-800',
            [UserRole.QC_OFFICER]: 'bg-blue-100 text-blue-800',
            [UserRole.AUDITOR]: 'bg-purple-100 text-purple-800',
        };
        return roleClasses[role] || 'bg-gray-100 text-gray-800';
    }

    formatDate(dateString: string): string {
        return new Date(dateString).toLocaleDateString();
    }
}
