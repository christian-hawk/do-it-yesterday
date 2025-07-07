import { Component, Input, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { SopResponseDto } from '@qc/shared';
import { forkJoin } from 'rxjs';
import { map } from 'rxjs/operators';

@Component({
    selector: 'qc-sops-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="sops-tab">
            <div *ngIf="loading()" class="flex justify-center p-4">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>

            <div *ngIf="!loading()" class="bg-white rounded-lg shadow">
                <div class="px-6 py-4 border-b border-gray-200">
                    <h3 class="text-lg font-medium text-gray-900">Standard Operating Procedures (SOPs)</h3>
                </div>
                <div class="p-6">
                    <div *ngIf="sops().length > 0; else noSops" class="overflow-x-auto">
                        <table class="min-w-full divide-y divide-gray-200">
                            <thead class="bg-gray-50">
                                <tr>
                                    <th
                                        class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                    >
                                        SOP Number
                                    </th>
                                    <th
                                        class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                    >
                                        Title
                                    </th>
                                    <th
                                        class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                    >
                                        Revision
                                    </th>
                                    <th
                                        class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                    >
                                        Next Review
                                    </th>
                                    <th
                                        class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                    >
                                        Sync Status
                                    </th>
                                    <th
                                        class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                    >
                                        Managed By
                                    </th>
                                </tr>
                            </thead>
                            <tbody class="bg-white divide-y divide-gray-200">
                                <tr *ngFor="let sop of sops()">
                                    <td class="px-6 py-4 whitespace-nowrap  font-medium text-gray-900">
                                        <a
                                            *ngIf="sop.documentUrl"
                                            [href]="sop.documentUrl"
                                            target="_blank"
                                            class="text-blue-600 hover:text-blue-800"
                                        >
                                            {{ sop.sopNumber }}
                                        </a>
                                        <span *ngIf="!sop.documentUrl">{{ sop.sopNumber }}</span>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap  text-gray-900">
                                        {{ sop.sopTitle || 'N/A' }}
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap  text-gray-900">
                                        {{ sop.sopRevision || 'N/A' }}
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap  text-gray-900">
                                        {{ sop.nextReviewDate || 'N/A' }}
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap">
                                        <span
                                            [class]="getSyncStatusClass(sop.syncStatus)"
                                            class="px-2 py-1 text-xs font-medium rounded-full"
                                        >
                                            {{ getSyncStatusLabel(sop.syncStatus) }}
                                        </span>
                                    </td>
                                    <td class="px-6 py-4 whitespace-nowrap  text-gray-900">
                                        {{ sop.managedBy || 'N/A' }}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <ng-template #noSops>
                        <div class="text-center py-8">
                            <p class="text-gray-500">No SOPs available for this client record</p>
                        </div>
                    </ng-template>
                </div>
            </div>
        </div>
    `,
})
export class SopsTabComponent implements OnInit {
    @Input() clientRecordId!: string;

    private clientRecordsService = inject(ClientRecordsService);

    loading = signal(false);
    sops = signal<SopResponseDto[]>([]);

    ngOnInit() {
        this.loadSops();
    }

    private loadSops() {
        this.loading.set(true);

        forkJoin({
            warehouseDetails: this.clientRecordsService.getWarehouseDetails(this.clientRecordId),
            allSops: this.clientRecordsService.getSOPsForClient(this.clientRecordId),
        })
            .pipe(
                map(({ warehouseDetails, allSops }) => {
                    const warehouseDetailIds = warehouseDetails.map((w) => w.id);
                    return allSops.filter((sop) => warehouseDetailIds.includes(sop.warehouseDetailId));
                }),
            )
            .subscribe({
                next: (filteredSops) => {
                    this.sops.set(filteredSops);
                    this.loading.set(false);
                },
                error: (error) => {
                    console.error('Error loading SOPs:', error);
                    this.loading.set(false);
                },
            });
    }

    getSyncStatusClass(status: string | undefined): string {
        switch (status?.toLowerCase()) {
            case 'synced':
                return 'bg-green-100 text-green-800';
            case 'pending':
                return 'bg-yellow-100 text-yellow-800';
            case 'error':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }

    getSyncStatusLabel(status: string | undefined): string {
        return status || 'Unknown';
    }
}
