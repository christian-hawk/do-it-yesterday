import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'qc-record-timestamps-sidebar',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-6">
            <h3 class="text-xl font-bold mb-4">Record Timestamps</h3>
            <div class="space-y-3">
                <div>
                    <span class="block text-sm opacity-50 mb-1">Created</span>
                    <div class="text-sm">{{ formatDateTime(clientRecord.createdAt) }}</div>
                </div>
                <div>
                    <span class="block text-sm opacity-50 mb-1">Last Updated</span>
                    <div class="text-sm">{{ formatDateTime(clientRecord.updatedAt) }}</div>
                </div>
            </div>
        </div>
    `
})
export class RecordTimestampsSidebarComponent {
    @Input() clientRecord: any;

    formatDateTime(dateString: string | undefined): string {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-CA');
    }
} 