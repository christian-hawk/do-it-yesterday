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

            <div *ngIf="isLoading()" class="flex justify-center py-4">
                <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-lime-500"></div>
            </div>

            <div *ngIf="!isLoading()">
                <div *ngIf="documentApprovals().length > 0; else noApprovals" class="space-y-3">
                    <div *ngFor="let approval of documentApprovals()" class="border-l-4 border-lime-500 pl-3">
                        <div class=" font-medium text-gray-900">{{ approval.signerName || 'Unknown Signer' }}</div>
                        <div class="text-xs text-gray-500">{{ approval.signingReason || 'No reason provided' }}</div>
                        <div class="text-xs text-gray-500">{{ formatDateTime(approval.signingTime) }}</div>
                    </div>
                </div>

                <ng-template #noApprovals>
                    <div class=" text-gray-500">No document approvals found.</div>
                </ng-template>
            </div>
        </div>
    `,
})
export class DocumentApprovalsSidebarComponent implements OnInit {
    @Input() clientRecordId!: string;

    documentApprovals = signal<any[]>([]);
    isLoading = signal<boolean>(false);

    constructor(private clientRecordsService: ClientRecordsService) {}

    ngOnInit(): void {
        console.log('DocumentApprovalsSidebarComponent: clientRecordId:', this.clientRecordId);
        if (this.clientRecordId) {
            this.loadDocumentApprovals();
        }
    }

    private loadDocumentApprovals(): void {
        console.log('Loading document approvals for client:', this.clientRecordId);
        this.isLoading.set(true);
        this.clientRecordsService.getDocumentApprovals(this.clientRecordId).subscribe({
            next: (approvals) => {
                console.log('Document approvals loaded:', approvals);
                this.documentApprovals.set(approvals);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading document approvals:', error);
                this.documentApprovals.set([]);
                this.isLoading.set(false);
            },
        });
    }

    formatDateTime(dateString: string | undefined): string {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleString('en-CA');
    }
}
