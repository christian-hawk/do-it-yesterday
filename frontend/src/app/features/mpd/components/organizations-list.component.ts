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
import { MenuItem, MessageService, ConfirmationService } from 'primeng/api';
import { OrganizationService } from '@/app/core/services/organization.service';
import { OrganizationResponseDto } from '@qc/shared/dto';
import { HeaderComponent } from '../../../shared/components/header.component';
import { PermissionsService, CaslAction, RbacSubjects } from '@/app/shared/services';
import { CanAccessDirective } from '@/app/shared/directives';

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
        HeaderComponent,
        RouterLink,
        CanAccessDirective,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header title="Organizations">
            <div class="flex gap-4">
                <div *canAccess="'create'; canAccessSubject: 'organizations'">
                    <p-button label="New Organization" [routerLink]="['/mpd/organizations/new']" />
                </div>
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
                                    <!-- Always show ellipsis button, context menu will filter options -->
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



        <p-contextMenu #cm [model]="contextMenuItems" />
        <p-toast position="bottom-right" />
        <p-confirmDialog />
    `,
})
export class OrganizationsListComponent implements OnInit {
    @ViewChild('cm') cm!: ContextMenu;

    private organizationService = inject(OrganizationService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private router = inject(Router);
    private permissionsService = inject(PermissionsService);

    organizations = signal<OrganizationResponseDto[]>([]);
    filteredOrganizations = signal<OrganizationResponseDto[]>([]);
    loading = signal(false);
    selectedOrganization = signal<OrganizationResponseDto | null>(null);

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

        const menuItems: MenuItem[] = [];

        // Always show View option (everyone can read)
        menuItems.push({
            label: 'View Details',
            icon: 'pi pi-eye',
            command: () => this.router.navigate(['/mpd/organizations', organization.id]),
        });

        // Show Edit option if user can update organizations
        if (this.permissionsService.can(CaslAction.Update, RbacSubjects.ORGANIZATIONS)) {
            menuItems.push({
                label: 'Edit',
                icon: 'pi pi-pencil',
                command: () => this.router.navigate(['/mpd/organizations', organization.id, 'edit']),
            });
        }

        // Show Delete option if user can delete organizations
        if (this.permissionsService.can(CaslAction.Delete, RbacSubjects.ORGANIZATIONS)) {
            menuItems.push({
                label: 'Delete',
                icon: 'pi pi-trash',
                command: () => this.deleteOrganization(organization),
            });
        }

        this.contextMenuItems = menuItems;
        this.cm.show(event);
    }
}
