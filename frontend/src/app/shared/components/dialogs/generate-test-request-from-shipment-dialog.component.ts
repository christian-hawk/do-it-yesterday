import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';

@Component({
    selector: 'app-generate-test-request-from-shipment-dialog',
    standalone: true,
    imports: [CommonModule, DialogModule, ButtonModule],
    template: `
        <div class="space-y-4">
            <div class="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div class="font-semibold text-blue-900">This dialog has been replaced</div>
                <div class="text-sm text-blue-700 mt-1">
                    Test Request PDF preview, download, and email are now handled by the Dynamic Test Request dialog.
                </div>
            </div>

            <div class="flex justify-end gap-2">
                <p-button label="Close" severity="secondary" [outlined]="true" (onClick)="closeDialog()" />
            </div>
        </div>
    `,
})
export class GenerateTestRequestFromShipmentDialogComponent implements OnInit {
    private readonly config = inject(DynamicDialogConfig);
    private readonly ref = inject(DynamicDialogRef);
    shipmentId: string = '';

    ngOnInit(): void {
        this.shipmentId = this.config.data?.shipmentId;
    }

    closeDialog(): void {
        this.ref.close(false);
    }
}
