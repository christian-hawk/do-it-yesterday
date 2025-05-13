import { Component, inject, OnInit } from '@angular/core';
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
import { MessageService, ConfirmationService } from 'primeng/api';

import { AdminLayoutComponent } from '../../../shared/layouts/admin-layout.component';
import { AdminUserService } from '../../../core/services/admin-user.service';
import { UserService } from '../../../core/services/user.service';
import { UserResponseDto } from '@qc/shared/dto';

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
        AdminLayoutComponent,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <app-admin-layout pageTitle="User Management" [userEmail]="userEmail">
            <p-toast></p-toast>
            <p-confirmDialog header="Confirmation" icon="pi pi-exclamation-triangle"></p-confirmDialog>

            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="bg-white shadow-sm rounded-lg overflow-hidden">
                    <div class="p-4 border-b flex justify-between items-center">
                        <div class="relative">
                            <span class="absolute inset-y-0 left-0 flex items-center pl-3">
                                <i class="pi pi-search text-gray-400"></i>
                            </span>
                            <input
                                type="text"
                                pInputText
                                placeholder="Search users..."
                                class="pl-10"
                                [(ngModel)]="searchTerm"
                                (input)="onSearchChange()"
                            />
                        </div>

                        <div>
                            <button
                                pButton
                                type="button"
                                label="Filter"
                                icon="pi pi-filter"
                                class="p-button-outlined mr-2"
                            ></button>
                            <button
                                pButton
                                type="button"
                                label="Export"
                                icon="pi pi-download"
                                class="p-button-outlined"
                            ></button>
                        </div>
                    </div>

                    <p-table
                        [value]="users"
                        [loading]="loading"
                        styleClass="p-datatable-sm"
                        [paginator]="false"
                        responsiveLayout="scroll"
                        [rowHover]="true"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th>ID</th>
                                <th>Email</th>
                                <th>Role</th>
                                <th>Status</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-user>
                            <tr>
                                <td class="truncate max-w-[120px]">{{ user.id }}</td>
                                <td>{{ user.email }}</td>
                                <td>
                                    <p-tag
                                        [value]="user.role"
                                        [severity]="user.role === 'Admin' ? 'danger' : 'info'"
                                    ></p-tag>
                                </td>
                                <td>
                                    <p-tag [value]="user.status" [severity]="getSeverity(user.status)"></p-tag>
                                </td>
                                <td>{{ user.createdAt | date }}</td>
                                <td>
                                    <button
                                        pButton
                                        type="button"
                                        icon="pi pi-eye"
                                        class="p-button-text p-button-sm"
                                        title="View Details"
                                        (click)="viewUserDetails(user)"
                                    ></button>
                                    <button
                                        pButton
                                        type="button"
                                        icon="pi pi-user-edit"
                                        class="p-button-text p-button-sm"
                                        title="Edit User"
                                    ></button>
                                    <button
                                        *ngIf="user.status !== 'Blocked'"
                                        pButton
                                        type="button"
                                        icon="pi pi-ban"
                                        class="p-button-text p-button-danger p-button-sm"
                                        title="Block User"
                                        (click)="confirmBlockUser(user)"
                                    ></button>
                                </td>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center p-6">
                                    <div *ngIf="loading">Loading users...</div>
                                    <div *ngIf="!loading && users.length === 0">No users found</div>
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
                        ></p-paginator>
                    </div>
                </div>
            </div>
        </app-admin-layout>
    `,
})
export class UsersManagementComponent implements OnInit {
    readonly #adminUserService = inject(AdminUserService);
    readonly #userService = inject(UserService);
    readonly #messageService = inject(MessageService);
    readonly #confirmationService = inject(ConfirmationService);

    users: UserResponseDto[] = [];
    loading = true;
    userEmail = '';

    page = 1;
    limit = 10;
    totalRecords = 0;
    searchTerm = '';

    ngOnInit(): void {
        this.loadUserProfile();
        this.loadUsers();
    }

    loadUserProfile(): void {
        this.#userService.getProfile().subscribe({
            next: (userData) => {
                this.userEmail = userData.email;
            },
        });
    }

    loadUsers(): void {
        this.loading = true;

        this.#adminUserService.getUsers(this.page, this.limit).subscribe({
            next: (data) => {
                this.users = data.users;
                this.totalRecords = data.totalCount;
                this.loading = false;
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

    onPageChange(event: any): void {
        this.page = event.page + 1;
        this.limit = event.rows;
        this.loadUsers();
    }

    onSearchChange(): void {
        this.page = 1;
        this.loadUsers();
    }

    viewUserDetails(user: UserResponseDto): void {
        this.#adminUserService.getUserDetails(user.id).subscribe({
            next: (userData) => {
                this.#messageService.add({
                    severity: 'info',
                    summary: 'User Details',
                    detail: `Viewing details for ${userData.email}`,
                });
            },
            error: () => {
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load user details',
                });
            },
        });
    }

    confirmBlockUser(user: UserResponseDto): void {
        this.#confirmationService.confirm({
            message: `Are you sure you want to block user "${user.email}"?`,
            accept: () => {
                this.#messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: `User ${user.email} has been blocked`,
                });
            },
        });
    }

    getSeverity(status: string): string {
        switch (status) {
            case 'Active':
                return 'success';
            case 'Pending':
                return 'warning';
            case 'Blocked':
                return 'danger';
            default:
                return 'info';
        }
    }
}
