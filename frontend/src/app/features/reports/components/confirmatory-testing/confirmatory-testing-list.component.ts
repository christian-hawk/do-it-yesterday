import { Component, OnInit, inject, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService, ConfirmationService, MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ContextMenuModule, ContextMenu } from 'primeng/contextmenu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { ToolbarModule } from 'primeng/toolbar';
import { HeaderComponent } from '@/app/shared/components';
import { ConfirmatoryTestingService } from '@/app/core/services';
import { ConfirmatoryTestingScheduleResponseDto, TestingStatus } from '@qc/shared';
import { CanAccessDirective } from '@/app/shared/directives';
import { PermissionsService } from '@/app/shared/services/permissions.service';
import { CaslAction, RbacSubjects } from '@/app/shared/services/casl-ability.factory';

@Component({
    selector: 'qc-confirmatory-testing-list',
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
        RouterLink,
        HeaderComponent,
        CanAccessDirective,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header title="Confirmatory Testing Schedule">
            <div class="flex gap-4">
                <div *canAccess="'create'" canAccessSubject="'products'">
                    <p-button label="Create New Schedule" icon="pi pi-plus" (click)="createNewSchedule()" />
                </div>
            </div>
        </qc-header>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <div class="p-6">
                    <form [formGroup]="filterForm">
                        <div class="mb-6 flex flex-col md:flex-row gap-4">
                            <div class="flex-1">
                                <input
                                    type="text"
                                    pInputText
                                    placeholder="Search by product number, brand name, or DIN/NPN..."
                                    class="w-full"
                                    formControlName="searchTerm"
                                    pSize="large"
                                />
                            </div>
                        </div>
                    </form>

                    <p-table
                        [value]="filteredSchedules()"
                        [paginator]="true"
                        [rows]="10"
                        [showCurrentPageReport]="true"
                        currentPageReportTemplate="Showing {first} to {last} of {totalRecords} schedules"
                        styleClass="p-datatable-sm"
                        responsiveLayout="scroll"
                        [loading]="loading()"
                    >
                        <ng-template pTemplate="header">
                            <tr>
                                <th>Product Number</th>
                                <th>Product Brand and Name</th>
                                <th>DIN/NPN</th>
                                <th>Status</th>
                                <th>Active</th>
                                <th>Last Updated</th>
                                <th></th>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="body" let-schedule>
                            <tr [class.opacity-60]="!schedule.isActive">
                                <td>
                                    <a
                                        [routerLink]="['/stability/confirmatory-testing', schedule.id]"
                                        class="text-lime-600 hover:underline font-medium"
                                    >
                                        {{ schedule.productNumber }}
                                    </a>
                                </td>
                                <td>
                                    {{ schedule.productBrandName }}
                                    <div *ngIf="!schedule.isActive" class="text-xs text-gray-500 mt-1">
                                        <i class="pi pi-ban text-orange-500"></i> {{ schedule.disabledReason || 'No annual testing required' }}
                                    </div>
                                </td>
                                <td [class.text-gray-300]="!schedule.din && !schedule.npn">
                                    {{ schedule.din || schedule.npn || '-' }}
                                </td>
                                <td>
                                    <p-tag
                                        *ngIf="schedule.isActive"
                                        [value]="getYearStatusLabel(schedule)"
                                        [severity]="getYearStatusSeverity(schedule)"
                                    />
                                    <p-tag
                                        *ngIf="!schedule.isActive"
                                        value="Exempt"
                                        severity="secondary"
                                        icon="pi pi-ban"
                                    />
                                </td>
                                <td>
                                    <p-tag
                                        [value]="schedule.isActive ? 'Active' : 'Disabled'"
                                        [severity]="schedule.isActive ? 'success' : 'secondary'"
                                        [icon]="schedule.isActive ? 'pi pi-check' : 'pi pi-ban'"
                                    />
                                </td>
                                <td>{{ formatDate(schedule.updatedAt) }}</td>
                                <td>
                                    <div class="min-h-[48px] flex items-center justify-end">
                                        <p-button
                                            variant="text"
                                            severity="secondary"
                                            size="small"
                                            (click)="onContextMenu($event, schedule)"
                                            icon="pi pi-ellipsis-v"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                        <ng-template pTemplate="emptymessage">
                            <tr>
                                <td colspan="6" class="text-center py-8">
                                    <div class="text-gray-500">
                                        <i class="pi pi-inbox text-4xl mb-3"></i>
                                        <p>No confirmatory testing schedules found</p>
                                        <p-button
                                            label="Create First Schedule"
                                            size="small"
                                            class="mt-3"
                                            (click)="createNewSchedule()"
                                        />
                                    </div>
                                </td>
                            </tr>
                        </ng-template>
                    </p-table>
                </div>
            </div>
        </div>

        <p-contextMenu #cm [model]="contextMenuItems" appendTo="body" />
        <p-confirmDialog />
        <p-toast position="bottom-right" />
    `,
})
export class ConfirmatoryTestingListComponent implements OnInit {
    @ViewChild('cm') cm!: ContextMenu;

    private confirmatoryTestingService = inject(ConfirmatoryTestingService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private permissions = inject(PermissionsService);
    private router = inject(Router);
    private fb = inject(FormBuilder);

    schedules = signal<ConfirmatoryTestingScheduleResponseDto[]>([]);
    filteredSchedules = signal<ConfirmatoryTestingScheduleResponseDto[]>([]);
    loading = signal(false);
    filterForm: FormGroup;
    contextMenuItems: MenuItem[] = [];
    currentYear = new Date().getFullYear();

    constructor() {
        this.filterForm = this.fb.group({
            searchTerm: [''],
        });

        this.filterForm.valueChanges.subscribe(() => {
            this.filterSchedules();
        });
    }

    ngOnInit() {
        this.loadSchedules();
    }

    loadSchedules() {
        this.loading.set(true);
        this.confirmatoryTestingService.getAllSchedules().subscribe({
            next: (schedules: ConfirmatoryTestingScheduleResponseDto[]) => {
                this.schedules.set(schedules);
                this.filterSchedules();
                this.loading.set(false);
            },
            error: (error: unknown) => {
                console.error('Error loading schedules:', error);
                
                // Extract error message from backend response
                let errorMessage = 'Failed to load confirmatory testing schedules';
                if (error instanceof HttpErrorResponse) {
                    const httpError = error as HttpErrorResponse;
                    errorMessage = httpError.error?.message || httpError.message || errorMessage;
                } else if (error instanceof Error) {
                    errorMessage = error.message;
                }
                
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
                this.loading.set(false);
            },
        });
    }

    filterSchedules() {
        const searchTerm = this.filterForm.get('searchTerm')?.value?.toLowerCase() || '';
        const allSchedules = this.schedules();

        if (!searchTerm) {
            this.filteredSchedules.set(allSchedules);
            return;
        }

        const filtered = allSchedules.filter(
            (schedule: ConfirmatoryTestingScheduleResponseDto) =>
                schedule.productNumber?.toLowerCase().includes(searchTerm) ||
                schedule.productBrandName?.toLowerCase().includes(searchTerm) ||
                schedule.din?.toLowerCase().includes(searchTerm) ||
                schedule.npn?.toLowerCase().includes(searchTerm),
        );

        this.filteredSchedules.set(filtered);
    }

    getYearStatusLabel(schedule: ConfirmatoryTestingScheduleResponseDto): string {
        // First try to find current year's test
        const currentYearTest = schedule.yearlyTests?.find((test) => test.year === this.currentYear);
        if (currentYearTest) {
            return currentYearTest.testingStatus;
        }

        // If no current year test, find the most recent year's test
        if (schedule.yearlyTests && schedule.yearlyTests.length > 0) {
            const sortedTests = [...schedule.yearlyTests].sort((a, b) => b.year - a.year);
            return sortedTests[0].testingStatus;
        }

        return 'Not Scheduled';
    }

    getYearStatusSeverity(
        schedule: ConfirmatoryTestingScheduleResponseDto,
    ): 'success' | 'info' | 'warning' | 'danger' | 'secondary' | 'contrast' | undefined {
        // First try to find current year's test
        const currentYearTest = schedule.yearlyTests?.find((test) => test.year === this.currentYear);
        if (currentYearTest) {
            switch (currentYearTest.testingStatus) {
                case TestingStatus.COMPLETE:
                    return 'success';
                case TestingStatus.IN_PROGRESS:
                    return 'info';
                case TestingStatus.SCHEDULED:
                    return 'info';
                case TestingStatus.TBD:
                    return 'warning';
                case TestingStatus.NOT_SCHEDULED:
                    return 'danger';
                default:
                    return 'secondary';
            }
        }

        // If no current year test, find the most recent year's test
        if (schedule.yearlyTests && schedule.yearlyTests.length > 0) {
            const sortedTests = [...schedule.yearlyTests].sort((a, b) => b.year - a.year);
            const mostRecentTest = sortedTests[0];
            switch (mostRecentTest.testingStatus) {
                case TestingStatus.COMPLETE:
                    return 'success';
                case TestingStatus.IN_PROGRESS:
                    return 'info';
                case TestingStatus.SCHEDULED:
                    return 'info';
                case TestingStatus.TBD:
                    return 'warning';
                case TestingStatus.NOT_SCHEDULED:
                    return 'danger';
                default:
                    return 'secondary';
            }
        }

        return 'danger';
    }

    formatDate(date: Date | string | undefined): string {
        if (!date) return '-';
        return new Date(date).toLocaleDateString('en-CA');
    }

    onContextMenu(event: Event, schedule: ConfirmatoryTestingScheduleResponseDto) {
        const canUpdate = this.permissions.can(CaslAction.Update, RbacSubjects.PRODUCTS);
        const canDelete = this.permissions.can(CaslAction.Delete, RbacSubjects.PRODUCTS);

        this.contextMenuItems = [
            {
                label: 'View Details',
                icon: 'pi pi-eye',
                command: () => this.viewSchedule(schedule),
            },
            ...(canUpdate ? [
                {
                    label: 'Edit',
                    icon: 'pi pi-pencil',
                    command: () => this.editSchedule(schedule),
                },
                { separator: true },
                {
                    label: schedule.isActive ? 'Disable Schedule' : 'Enable Schedule',
                    icon: schedule.isActive ? 'pi pi-ban' : 'pi pi-check',
                    command: () => this.toggleScheduleActive(schedule),
                },
            ] : []),
            ...(canDelete ? [
                { separator: true },
                {
                    label: 'Delete',
                    icon: 'pi pi-trash',
                    command: () => this.confirmDelete(schedule),
                },
            ] : []),
        ];

        this.cm.show(event);
        event.stopPropagation();
    }

    createNewSchedule() {
        this.router.navigate(['/stability/confirmatory-testing/new']);
    }

    viewSchedule(schedule: ConfirmatoryTestingScheduleResponseDto) {
        this.router.navigate(['/stability/confirmatory-testing', schedule.id]);
    }

    editSchedule(schedule: ConfirmatoryTestingScheduleResponseDto) {
        this.router.navigate(['/stability/confirmatory-testing', schedule.id, 'edit']);
    }

    confirmDelete(schedule: ConfirmatoryTestingScheduleResponseDto) {
        this.confirmationService.confirm({
            message: `Are you sure you want to delete the confirmatory testing schedule for ${schedule.productBrandName}?`,
            header: 'Confirm Deletion',
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                this.deleteSchedule(schedule.id);
            },
        });
    }

    toggleScheduleActive(schedule: ConfirmatoryTestingScheduleResponseDto) {
        const action = schedule.isActive ? 'disable' : 'enable';
        const message = schedule.isActive
            ? 'Disabling this schedule means the product will not require annual confirmatory testing. Are you sure?'
            : 'Enabling this schedule means the product will require annual confirmatory testing. Are you sure?';

        this.confirmationService.confirm({
            message: message,
            header: `${action === 'disable' ? 'Disable' : 'Enable'} Schedule`,
            icon: 'pi pi-exclamation-triangle',
            accept: () => {
                if (!schedule.isActive) {
                    // Enabling - just update
                    this.updateScheduleActiveStatus(schedule.id, true, null);
                } else {
                    // Disabling - update without asking for reason
                    this.updateScheduleActiveStatus(schedule.id, false, 'Disabled by user');
                }
            },
        });
    }

    updateScheduleActiveStatus(id: string, isActive: boolean, disabledReason: string | null) {
        this.confirmatoryTestingService
            .updateSchedule(id, { isActive, disabledReason: disabledReason || undefined })
            .subscribe({
                next: () => {
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: `Schedule ${isActive ? 'enabled' : 'disabled'} successfully`,
                    });
                    this.loadSchedules();
                },
                error: (error: unknown) => {
                    console.error('Error updating schedule:', error);
                    
                    // Extract error message from backend response
                    let errorMessage = 'Failed to update schedule';
                    if (error instanceof HttpErrorResponse) {
                        const httpError = error as HttpErrorResponse;
                        errorMessage = httpError.error?.message || httpError.message || errorMessage;
                    } else if (error instanceof Error) {
                        errorMessage = error.message;
                    }
                    
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: errorMessage,
                    });
                },
            });
    }

    deleteSchedule(id: string) {
        this.confirmatoryTestingService.deleteSchedule(id).subscribe({
            next: () => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Schedule deleted successfully',
                });
                this.loadSchedules();
            },
            error: (error: unknown) => {
                console.error('Error deleting schedule:', error);
                
                // Extract error message from backend response
                let errorMessage = 'Failed to delete schedule';
                if (error instanceof HttpErrorResponse) {
                    const httpError = error as HttpErrorResponse;
                    errorMessage = httpError.error?.message || httpError.message || errorMessage;
                } else if (error instanceof Error) {
                    errorMessage = error.message;
                }
                
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
            },
        });
    }
}

