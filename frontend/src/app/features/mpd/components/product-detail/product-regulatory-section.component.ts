import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TagModule } from 'primeng/tag';
import { ProductResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'qc-product-regulatory-section',
    standalone: true,
    imports: [CommonModule, TagModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
            <h2 class="text-xl font-bold mb-6">Regulatory & Status</h2>
            <div *ngIf="product; else noData">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label class="block opacity-50 mb-1">Status</label>
                        <div class="">
                            <p-tag
                                [value]="getStatusLabel(product.discontinuationStatus)"
                                [severity]="getStatusSeverity(product.discontinuationStatus)"
                            />
                        </div>
                    </div>
                    <div>
                        <label class="block opacity-50 mb-1">Current Status Notes</label>
                        <div class="">{{ product.currentStatusNotes || 'Not specified' }}</div>
                    </div>
                    <div *ngIf="product.discontinuationNotes" class="md:col-span-2">
                        <label class="block opacity-50 mb-1">Discontinuation Notes</label>
                        <div class="bg-orange-50 p-3 rounded border">{{ product.discontinuationNotes }}</div>
                    </div>
                    <div *ngIf="product.approvalLaunchNotes" class="md:col-span-2">
                        <label class="block opacity-50 mb-1">Approval & Launch Notes</label>
                        <div class="bg-gray-50 p-3 rounded border border-gray-200">
                            {{ product.approvalLaunchNotes }}
                        </div>
                    </div>
                    <div *ngIf="product.generalComments" class="md:col-span-2">
                        <label class="block opacity-50 mb-1">General Comments</label>
                        <div class="bg-gray-50 p-3 rounded border">{{ product.generalComments }}</div>
                    </div>
                </div>
            </div>
            <ng-template #noData>
                <div class="text-gray-500 text-center py-4">Loading regulatory information...</div>
            </ng-template>
        </div>
    `,
})
export class ProductRegulatorySectionComponent {
    @Input() product!: ProductResponseDto;

    getStatusLabel(status: string | undefined): string {
        if (!status) return 'ACTIVE';
        return status.replace('_', ' ');
    }

    getStatusSeverity(status: string | undefined): 'success' | 'info' | 'warning' | 'danger' {
        if (!status || status === 'ACTIVE') return 'success';
        if (status === 'DISCONTINUED') return 'danger';
        if (status === 'ON_HOLD') return 'warning';
        return 'info';
    }
}
