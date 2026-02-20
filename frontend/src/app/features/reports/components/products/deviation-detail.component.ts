import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { HeaderComponent } from '@/app/shared/components';
import { DeviationsService, DeviationsResponseDto } from '@/app/core/services/deviations.service';
import { AddDeviationDialogComponent, DeviationData } from '@/app/shared/components/dialogs/add-deviation-dialog.component';

@Component({
    selector: 'qc-deviation-detail',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        ToastModule,
        TagModule,
        TooltipModule,
        RouterLink,
        HeaderComponent,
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
                    [routerLink]="['/reports/products/deviations']"
                />
                <p-button
                    label="Edit"
                    icon="pi pi-pencil"
                    severity="primary"
                    (click)="openEditDialog()"
                />
                <p-button
                    label="Export PDF"
                    icon="pi pi-file-pdf"
                    severity="secondary"
                    variant="outlined"
                    (click)="downloadPdf()"
                    [loading]="exporting()"
                />
            </div>
        </qc-header>

        @if (loading()) {
            <div class="p-10 text-center text-gray-500">
                <i class="pi pi-spinner pi-spin text-2xl"></i>
                <p class="mt-2">Loading deviation details...</p>
            </div>
        }

        @if (deviation(); as d) {
            <div class="p-10">
                <div class="grid grid-cols-1 gap-6">
                    <!-- Identification -->
                    <div class="bg-white border border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="px-6 py-4 bg-gray-50 border-b border-neutral-150">
                            <h3 class="text-base font-semibold text-gray-800">Identification</h3>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Deviation Number</p>
                                    <p class="text-sm font-mono font-semibold text-gray-800">{{ d.deviationNumber }}</p>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Source</p>
                                    <p-tag
                                        [value]="getSourceLabel(d.source)"
                                        [severity]="getSourceSeverity(d.source)"
                                    />
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Status</p>
                                    <p-tag
                                        [value]="d.status || 'Unknown'"
                                        [severity]="getStatusSeverity(d.status)"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Product Information -->
                    <div class="bg-white border border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="px-6 py-4 bg-gray-50 border-b border-neutral-150">
                            <h3 class="text-base font-semibold text-gray-800">Product Information</h3>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Product</p>
                                    @if (d.product) {
                                        <a
                                            [routerLink]="['/mpd/products', d.productId]"
                                            class="text-sm font-medium text-lime-600 hover:underline"
                                        >
                                            {{ d.product.productName }}
                                        </a>
                                    } @else {
                                        <p class="text-sm text-gray-400">N/A</p>
                                    }
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Product Code</p>
                                    <p class="text-sm text-gray-800">{{ d.product?.clientProductNumber || '\u2014' }}</p>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Lot Number</p>
                                    <p class="text-sm text-gray-800">{{ d.lotNumber || '\u2014' }}</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Dates & Shipment -->
                    <div class="bg-white border border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="px-6 py-4 bg-gray-50 border-b border-neutral-150">
                            <h3 class="text-base font-semibold text-gray-800">Timeline</h3>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Date Opened</p>
                                    <p class="text-sm text-gray-800">{{ formatDate(d.dateOpened) || '\u2014' }}</p>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Date Closed</p>
                                    <p class="text-sm text-gray-800">{{ formatDate(d.dateClosed) || '\u2014' }}</p>
                                </div>
                                <div>
                                    <p class="text-xs text-gray-500 mb-1">Linked Shipment</p>
                                    @if (d.shipmentId) {
                                        <a
                                            [routerLink]="['/release', d.shipmentId]"
                                            class="text-sm text-lime-600 hover:underline"
                                        >
                                            View Shipment
                                        </a>
                                    } @else {
                                        <p class="text-sm text-gray-400">\u2014</p>
                                    }
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Deviation Details -->
                    <div class="bg-white border border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="px-6 py-4 bg-gray-50 border-b border-neutral-150">
                            <h3 class="text-base font-semibold text-gray-800">Deviation Details</h3>
                        </div>
                        <div class="p-6 space-y-6">
                            <div>
                                <p class="text-xs text-gray-500 mb-1">Description</p>
                                <p class="text-sm text-gray-800 whitespace-pre-wrap">{{ d.description || '\u2014' }}</p>
                            </div>
                            <div>
                                <p class="text-xs text-gray-500 mb-1">Impact Assessment</p>
                                <p class="text-sm text-gray-800 whitespace-pre-wrap">{{ d.impact || '\u2014' }}</p>
                            </div>
                            <div>
                                <p class="text-xs text-gray-500 mb-1">Reference Note</p>
                                <p class="text-sm text-gray-800 whitespace-pre-wrap">{{ d.referenceNote || '\u2014' }}</p>
                            </div>
                        </div>
                    </div>

                    <!-- Actions & Resolution -->
                    <div class="bg-white border border-neutral-150 rounded-lg overflow-hidden shadow-sm">
                        <div class="px-6 py-4 bg-gray-50 border-b border-neutral-150">
                            <h3 class="text-base font-semibold text-gray-800">Actions & Resolution</h3>
                        </div>
                        <div class="p-6 space-y-6">
                            <div>
                                <p class="text-xs text-gray-500 mb-1">Corrective Action</p>
                                <p class="text-sm text-gray-800 whitespace-pre-wrap">{{ d.correctiveAction || '\u2014' }}</p>
                            </div>
                            <div>
                                <p class="text-xs text-gray-500 mb-1">Preventive Action</p>
                                <p class="text-sm text-gray-800 whitespace-pre-wrap">{{ d.preventiveAction || '\u2014' }}</p>
                            </div>
                            <div>
                                <p class="text-xs text-gray-500 mb-1">Resolution</p>
                                <p class="text-sm text-gray-800 whitespace-pre-wrap">{{ d.resolution || '\u2014' }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        }

        @if (!loading() && !deviation()) {
            <div class="p-10 text-center text-gray-500">
                <i class="pi pi-exclamation-triangle text-4xl mb-3 block text-amber-400"></i>
                <p class="text-lg font-medium">Deviation not found</p>
            </div>
        }

        <p-toast position="bottom-right" />
    `,
})
export class DeviationDetailComponent implements OnInit {
    private route = inject(ActivatedRoute);
    private deviationsService = inject(DeviationsService);
    private messageService = inject(MessageService);
    private dialog = inject(Dialog);

    deviation = signal<DeviationsResponseDto | null>(null);
    loading = signal(false);
    exporting = signal(false);

    ngOnInit(): void {
        const id = this.route.snapshot.paramMap.get('id');
        if (id) this.loadDeviation(id);
    }

    getHeaderTitle(): string {
        const d = this.deviation();
        return d ? `Deviation ${d.deviationNumber}` : 'Deviation Details';
    }

    private loadDeviation(id: string): void {
        this.loading.set(true);
        this.deviationsService.getById(id).subscribe({
            next: (deviation) => {
                this.deviation.set(deviation);
                this.loading.set(false);
            },
            error: () => {
                this.loading.set(false);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Could not load deviation details',
                });
            },
        });
    }

    openEditDialog(): void {
        const d = this.deviation();
        if (!d) return;

        const dialogRef = this.dialog.open(AddDeviationDialogComponent);
        const instance = dialogRef.componentInstance! as AddDeviationDialogComponent;

        instance.initialData = {
            id: d.id,
            deviationNumber: d.deviationNumber,
            description: d.description,
            referenceNote: d.referenceNote,
            dateOpened: d.dateOpened,
            dateClosed: d.dateClosed,
            status: d.status,
            impact: d.impact,
            resolution: d.resolution,
            source: d.source,
            lotNumber: d.lotNumber || undefined,
            correctiveAction: d.correctiveAction || undefined,
            preventiveAction: d.preventiveAction || undefined,
        };

        instance.deviationAdded.subscribe((data: DeviationData) => {
            const updatePayload = {
                deviationNumber: data.deviationNumber,
                description: data.description,
                referenceNote: data.referenceNote,
                dateOpened: data.dateOpened ? new Date(data.dateOpened).toISOString().split('T')[0] as any : undefined,
                dateClosed: data.dateClosed ? new Date(data.dateClosed).toISOString().split('T')[0] as any : undefined,
                status: data.status,
                impact: data.impact,
                resolution: data.resolution,
                source: data.source,
                lotNumber: data.lotNumber,
                correctiveAction: data.correctiveAction,
                preventiveAction: data.preventiveAction,
            };

            this.deviationsService.update(d.productId, d.id, updatePayload).subscribe({
                next: () => {
                    this.messageService.add({ severity: 'success', summary: 'Updated', detail: 'Deviation updated successfully' });
                    this.loadDeviation(d.id);
                },
                error: () => {
                    this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to update deviation' });
                },
            });
        });
    }

    downloadPdf(): void {
        const d = this.deviation();
        if (!d) return;

        this.exporting.set(true);
        this.deviationsService.exportPdf(d.id).subscribe({
            next: (blob) => {
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `deviation-${d.deviationNumber}.pdf`;
                link.click();
                window.URL.revokeObjectURL(url);
                this.exporting.set(false);
            },
            error: () => {
                this.exporting.set(false);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Export Failed',
                    detail: 'Could not export PDF',
                });
            },
        });
    }

    getStatusSeverity(status: string | null): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (status) {
            case 'Closed': return 'success';
            case 'In Progress': return 'warning';
            case 'Under Review': return 'info';
            case 'Open': return 'danger';
            default: return 'secondary';
        }
    }

    getSourceLabel(source: string): string {
        switch (source) {
            case 'Fabricator': return 'Fabricator';
            case 'TestLab': return 'Test Lab';
            case 'Internal': return 'Internal';
            default: return source || 'Unknown';
        }
    }

    getSourceSeverity(source: string): 'success' | 'info' | 'warning' | 'danger' | 'secondary' {
        switch (source) {
            case 'Fabricator': return 'warning';
            case 'TestLab': return 'danger';
            case 'Internal': return 'info';
            default: return 'secondary';
        }
    }

    formatDate(date: Date | string | null): string {
        if (!date) return '';
        return new Date(date).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    }
}
