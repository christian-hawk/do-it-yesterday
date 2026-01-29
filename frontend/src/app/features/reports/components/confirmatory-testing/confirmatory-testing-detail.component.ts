import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { CardModule } from 'primeng/card';
import { RippleModule } from 'primeng/ripple';
import { TooltipModule } from 'primeng/tooltip';
import { HeaderComponent } from '@/app/shared/components';
import { ConfirmatoryTestingService } from '@/app/core/services';
import { ConfirmatoryTestingScheduleResponseDto, TestingStatus } from '@qc/shared';
import { CanAccessDirective } from '@/app/shared/directives';

@Component({
    selector: 'qc-confirmatory-testing-detail',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        ToastModule,
        TableModule,
        TagModule,
        CardModule,
        RippleModule,
        TooltipModule,
        RouterLink,
        HeaderComponent,
        CanAccessDirective,
    ],
    providers: [MessageService],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <p-button
                    label="Back to List"
                    severity="secondary"
                    variant="outlined"
                    icon="pi pi-arrow-left"
                    [routerLink]="['/stability/confirmatory-testing']"
                />
                <div *canAccess="'update'" canAccessSubject="'products'">
                    <p-button
                        label="Edit Schedule"
                        icon="pi pi-pencil"
                        [routerLink]="['/stability/confirmatory-testing', scheduleId(), 'edit']"
                    />
                </div>
            </div>
        </qc-header>

        <div class="p-10" *ngIf="schedule() as scheduleData">
            <div class="grid grid-cols-1 gap-8">
                <!-- Product Information Card -->
                <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                    <div class="p-6">
                        <h3 class="text-lg font-semibold text-gray-800 mb-4">Product Information</h3>
                        <div class="grid grid-cols-3 gap-6">
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">Product Number</span>
                                <p class="text-base font-medium">{{ scheduleData.productNumber }}</p>
                            </div>
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">Product Brand and Name</span>
                                <p class="text-base font-medium">{{ scheduleData.productBrandName }}</p>
                            </div>
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">DIN/NPN</span>
                                <p class="text-base font-medium">{{ scheduleData.din || scheduleData.npn || '-' }}</p>
                            </div>
                        </div>

                        <div class="grid grid-cols-4 gap-6 mt-6" *ngIf="hasAdditionalInfo(scheduleData)">
                            <div *ngIf="scheduleData.fabricator">
                                <span class="text-sm text-gray-500 block mb-1">Fabricator</span>
                                <p class="text-base">{{ scheduleData.fabricator }}</p>
                            </div>
                            <div *ngIf="scheduleData.size">
                                <span class="text-sm text-gray-500 block mb-1">Size</span>
                                <p class="text-base">{{ scheduleData.size }}</p>
                            </div>
                            <div *ngIf="scheduleData.dosageForm">
                                <span class="text-sm text-gray-500 block mb-1">Dosage Form</span>
                                <p class="text-base">{{ scheduleData.dosageForm }}</p>
                            </div>
                            <div *ngIf="scheduleData.qtyForFullTest">
                                <span class="text-sm text-gray-500 block mb-1">Qty for Full Test</span>
                                <p class="text-base">{{ scheduleData.qtyForFullTest }}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Yearly Testing Schedule Card -->
                <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                    <div class="p-6">
                        <h3 class="text-lg font-semibold text-gray-800 mb-4">Yearly Testing Schedule</h3>

                        <p-table
                            [value]="sortedYearlyTests()"
                            styleClass="p-datatable-sm"
                            responsiveLayout="scroll"
                            dataKey="id"
                        >
                            <ng-template pTemplate="header">
                                <tr>
                                    <th style="width: 5rem">Actions</th>
                                    <th>Year</th>
                                    <th>Lot Number</th>
                                    <th>Bulk Lot Number</th>
                                    <th>Status</th>
                                    <th>Completed Date</th>
                                    <th>Notes</th>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="body" let-test>
                                <tr [class.bg-lime-50]="isCurrentYear(test.year)">
                                    <td>
                                        <button
                                            type="button"
                                            pButton
                                            pRipple
                                            class="p-button-text p-button-rounded p-button-plain"
                                            icon="pi pi-history"
                                            [routerLink]="['/stability/confirmatory-testing', scheduleId(), 'audit-log', test.id]"
                                            [queryParams]="{year: test.year}"
                                            pTooltip="View Audit Log"
                                            tooltipPosition="top"
                                        ></button>
                                    </td>
                                    <td>
                                        <span class="font-medium">
                                            {{ test.year }}
                                            <span *ngIf="isCurrentYear(test.year)" class="text-lime-600 text-xs ml-2">
                                                (Current)
                                            </span>
                                        </span>
                                    </td>
                                    <td>{{ test.lotNumber || '-' }}</td>
                                    <td>{{ test.bulkLotNumber || '-' }}</td>
                                    <td>
                                        <p-tag
                                            [value]="test.testingStatus"
                                            [severity]="getTestStatusSeverity(test.testingStatus)"
                                        />
                                    </td>
                                    <td>{{ formatDate(test.testingCompleteDate) }}</td>
                                    <td>{{ test.notes || '-' }}</td>
                                </tr>
                            </ng-template>
                            <ng-template pTemplate="emptymessage">
                                <tr>
                                    <td colspan="7" class="text-center py-8 text-gray-500">
                                        <i class="pi pi-calendar-times text-4xl mb-3 block"></i>
                                        <p>No yearly tests recorded yet</p>
                                    </td>
                                </tr>
                            </ng-template>
                        </p-table>
                    </div>
                </div>

                <!-- Metadata Card -->
                <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                    <div class="p-6">
                        <h3 class="text-lg font-semibold text-gray-800 mb-4">Record Information</h3>
                        <div class="grid grid-cols-4 gap-6">
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">Created By</span>
                                <p class="text-base">{{ scheduleData.createdBy || '-' }}</p>
                            </div>
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">Created At</span>
                                <p class="text-base">{{ formatDate(scheduleData.createdAt) }}</p>
                            </div>
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">Last Updated By</span>
                                <p class="text-base">{{ scheduleData.lastUpdatedBy || '-' }}</p>
                            </div>
                            <div>
                                <span class="text-sm text-gray-500 block mb-1">Last Updated At</span>
                                <p class="text-base">{{ formatDate(scheduleData.updatedAt) }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class ConfirmatoryTestingDetailComponent implements OnInit {
    private confirmatoryTestingService = inject(ConfirmatoryTestingService);
    private messageService = inject(MessageService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    schedule = signal<ConfirmatoryTestingScheduleResponseDto | null>(null);
    scheduleId = signal<string>('');
    currentYear = new Date().getFullYear();

    sortedYearlyTests = signal<any[]>([]);

    ngOnInit() {
        this.route.paramMap.subscribe((params: any) => {
            const id = params.get('id');
            if (id) {
                this.scheduleId.set(id);
                this.loadSchedule(id);
            }
        });
    }

    loadSchedule(id: string) {
        this.confirmatoryTestingService.getSchedule(id).subscribe({
            next: (schedule: ConfirmatoryTestingScheduleResponseDto) => {
                this.schedule.set(schedule);
                // Sort yearly tests by year descending
                const sorted = [...(schedule.yearlyTests || [])].sort((a, b) => b.year - a.year);
                this.sortedYearlyTests.set(sorted);
            },
            error: (error: any) => {
                console.error('Error loading schedule:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load schedule',
                });
                this.router.navigate(['/stability/confirmatory-testing']);
            },
        });
    }

    getHeaderTitle(): string {
        const scheduleData = this.schedule();
        if (scheduleData) {
            return `${scheduleData.productBrandName} - Confirmatory Testing Schedule`;
        }
        return 'Confirmatory Testing Schedule';
    }

    hasAdditionalInfo(schedule: ConfirmatoryTestingScheduleResponseDto): boolean {
        return !!(schedule.fabricator || schedule.size || schedule.dosageForm || schedule.qtyForFullTest);
    }

    isCurrentYear(year: number): boolean {
        return year === this.currentYear;
    }

    getTestStatusSeverity(
        status: TestingStatus,
    ): 'success' | 'info' | 'warning' | 'danger' | 'secondary' | 'contrast' | undefined {
        switch (status) {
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

    formatDate(date: Date | string | undefined): string {
        if (!date) return '-';
        return new Date(date).toLocaleDateString('en-CA');
    }
}


