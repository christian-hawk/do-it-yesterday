import { Component, Input, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClientRecordsService } from '../../../../core/services/client-records.service';

@Component({
    selector: 'qc-document-approvals-sidebar',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
            <h3 class="text-xl font-semibold text-gray-800 mb-4">Document Approvals</h3>
            <div class="space-y-3" *ngIf="documentApprovals().length > 0; else noApprovals">
                <div *ngFor="let approval of documentApprovals()" class="border-l-4 border-lime-500 pl-3">
                    <div class="text-sm font-medium text-gray-900">{{ approval.signerName || 'Unknown Signer' }}</div>
                    <div class="text-xs text-gray-500">{{ approval.signingReason || 'No reason provided' }}</div>
                    <div class="text-xs text-gray-500">{{ formatDateTime(approval.signingTime) }}</div>
                </div>
            </div>
            <ng-template #noApprovals>
                <div class="text-sm text-gray-500">No document approvals found.</div>
            </ng-template>
        </div>
    `
})
export class DocumentApprovalsSidebarComponent implements OnInit {
    @Input() clientRecordId!: string;
    
    documentApprovals = signal<any[]>([]);
    isLoading = signal<boolean>(false);

    constructor(private clientRecordsService: ClientRecordsService) {}

    ngOnInit(): void {
        if (this.clientRecordId) {
            this.loadDocumentApprovals();
        }
    }

    private loadDocumentApprovals(): void {
        this.isLoading.set(true);
        this.clientRecordsService.getDocumentApprovals(this.clientRecordId).subscribe({
            next: (approvals) => {
                this.documentApprovals.set(approvals);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading document approvals:', error);
                this.isLoading.set(false);
            }
        });
    }

    formatDateTime(dateString: string | undefined): string {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-CA');
    }
} 