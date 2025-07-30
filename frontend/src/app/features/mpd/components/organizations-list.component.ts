import { Component, OnInit, signal, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { DialogModule } from 'primeng/dialog';
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { OrganizationService } from '@/app/core/services/organization.service';
import { OrganizationResponseDto } from '@qc/shared/dto';
import { OrganizationFormComponent } from '../../../shared/components/entity-selection';
import { HeaderComponent } from '../../../shared/components/header.component';

@Component({
    selector: 'qc-organizations-list',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        ButtonModule,
        TableModule,
        InputTextModule,
        ContextMenuModule,
        ConfirmDialogModule,
        ToastModule,
        TagModule,
        ToolbarModule,
        DialogModule,
        OrganizationFormComponent,
        HeaderComponent,
        RouterLink,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header title="Organizations">
            <div class="flex gap-4">
                <p-button label="New Organization" [routerLink]="['/mpd/organizations/new']" />
            </div>
        </qc-header>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <div class="mb-6">
                        <input
                            pInputText
                            type="text"
                            placeholder="Search organizations..."
                            [(ngModel)]="searchTerm"
                            (input)="filterOrganizations()"
                            class="w-full"
                            pSize="large"
                        />
                    </div>
                    <p-table
                        [value]="filteredOrganizations()"
                        [loading]="loading()"
                        [paginator]="true"
                        [rows]="10"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} organizations"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [rowHover]="true"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th>Organization Name</th>
                                <th>Type</th>
                                <th>Address</th>
                                <th>Country</th>
                                <th>Licenses</th>
                                <th>Updated</th>
                                <th></th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-organization>
                            <tr>
                                <td>
                                    <a
                                        [routerLink]="['/mpd/organizations', organization.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ organization.organizationName }}
                                    </a>
                                </td>
                                <td>
                                    <p-tag [value]="organization.organizationType" severity="info" />
                                </td>
                                <td>
                                    <div class="text-sm">{{ organization.address || '-' }}</div>
                                </td>
                                <td>{{ organization.address || '-' }}</td>
                                <td>
                                    <div class="flex flex-wrap gap-1">
                                        <p-tag
                                            *ngIf="organization.hasDel"
                                            value="DEL"
                                            severity="success"
                                            size="small"
                                        />
                                        <p-tag
                                            *ngIf="organization.hasNhpSiteLicence"
                                            value="NHP"
                                            severity="success"
                                            size="small"
                                        />
                                        <p-tag
                                            *ngIf="organization.hasMdel"
                                            value="MDEL"
                                            severity="success"
                                            size="small"
                                        />
                                        <p-tag
                                            *ngIf="organization.hasDealersLicence"
                                            value="Dealers"
                                            severity="success"
                                            size="small"
                                        />
                                        <span
                                            *ngIf="
                                                !organization.hasDel &&
                                                !organization.hasNhpSiteLicence &&
                                                !organization.hasMdel &&
                                                !organization.hasDealersLicence
                                            "
                                        >
                                            -
                                        </span>
                                    </div>
                                </td>
                                <td>{{ organization.updatedAt | date: 'short' }}</td>
                                <td>
                                    <p-button
                                        icon="pi pi-ellipsis-v"
                                        variant="text"
                                        severity="secondary"
                                        size="small"
                                        (click)="onContextMenu($event, organization)"
                                    />
                                </td>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="7" class="text-center p-6">
                                    <div *ngIf="loading()">Loading organizations...</div>
                                    <div *ngIf="!loading() && filteredOrganizations().length === 0">
                                        No organizations found
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <p-dialog
            [(visible)]="showEditDialog"
            [modal]="true"
            [style]="{ width: '70vw' }"
            [draggable]="false"
            [resizable]="false"
            header="Edit Organization"
        >
            <div class="p-6">
                <qc-organization-form
                    #editForm
                    mode="edit"
                    [organization]="selectedOrganization()"
                    [organizationId]="selectedOrganization()?.id || null"
                    (save)="onUpdateOrganization($event)"
                    (cancel)="closeEditDialog()"
                />
            </div>
            <div class="flex justify-end gap-2 mt-6 p-6 border-t" style="display: none;">
                <!-- Buttons are now handled by the form component -->
            </div>
        </p-dialog>

        <p-contextMenu #cm [model]="contextMenuItems" />
        <p-toast position="bottom-right" />
        <p-confirmDialog />
    `,
})
export class OrganizationsListComponent implements OnInit {
    @ViewChild('cm') cm!: ContextMenu;
    @ViewChild('editForm') editForm!: OrganizationFormComponent;

    private organizationService = inject(OrganizationService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private router = inject(Router);

    organizations = signal<OrganizationResponseDto[]>([]);
    filteredOrganizations = signal<OrganizationResponseDto[]>([]);
    loading = signal(false);
    selectedOrganization = signal<OrganizationResponseDto | null>(null);

    showEditDialog = signal(false);

    searchTerm = '';
    contextMenuItems: MenuItem[] = [];

    ngOnInit() {
        this.loadOrganizations();
    }

    loadOrganizations() {
        this.loading.set(true);
        this.organizationService.getAllOrganizations().subscribe({
            next: (organizations: OrganizationResponseDto[]) => {
                this.organizations.set(organizations);
                this.filteredOrganizations.set(organizations);
                this.loading.set(false);
            },
            error: (error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load organizations',
                });
                this.loading.set(false);
            },
        });
    }

    filterOrganizations() {
        const filtered = this.organizations().filter(
            (org) =>
                org.organizationName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
                (org.address && org.address.toLowerCase().includes(this.searchTerm.toLowerCase())) ||
                (org.organizationType && org.organizationType.toLowerCase().includes(this.searchTerm.toLowerCase())),
        );
        this.filteredOrganizations.set(filtered);
    }

    openEditDialog(organization: OrganizationResponseDto) {
        console.log('Opening edit dialog for organization:', organization);
        this.selectedOrganization.set(organization);
        this.showEditDialog.set(true);
    }

    closeEditDialog() {
        this.showEditDialog.set(false);
        this.selectedOrganization.set(null);
    }

    onUpdateOrganization(organizationData: any) {
        const organizationId = this.selectedOrganization()?.id;
        if (organizationId) {
            this.organizationService.updateOrganization(organizationId, organizationData).subscribe({
                next: () => {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Organization updated successfully',
                    });
                    this.loadOrganizations();
                    this.closeEditDialog();
                },
                error: (error: any) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to update organization',
                    });
                },
            });
        }
    }

    deleteOrganization(organization: OrganizationResponseDto) {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete "${organization.organizationName}"?`,
            header: 'Confirm Delete',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonStyleClass: 'p-button-danger',
            accept: () => {
                this.organizationService.deleteOrganization(organization.id).subscribe({
                    next: () => {
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Success',
                            detail: 'Organization deleted successfully',
                        });
                        this.loadOrganizations();
                    },
                    error: (error: any) => {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete organization',
                        });
                    },
                });
            },
        });
    }

    onContextMenu(event: Event, organization: OrganizationResponseDto) {
        event.preventDefault();
        this.selectedOrganization.set(organization);

        this.contextMenuItems = [
            {
                label: 'View Details',
                icon: 'pi pi-eye',
                command: () => this.router.navigate(['/mpd/organizations', organization.id]),
            },
            {
                label: 'Edit',
                icon: 'pi pi-pencil',
                command: () => this.openEditDialog(organization),
            },
            {
                label: 'Delete',
                icon: 'pi pi-trash',
                command: () => this.deleteOrganization(organization),
            },
        ];

        this.cm.show(event);
    }
}
