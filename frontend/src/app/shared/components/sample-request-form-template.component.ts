import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'qc-sample-request-form-template',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div #pdfContent class="bg-white p-8" style="width: 210mm; min-height: 297mm; margin: 0 auto;">
            <!-- Header -->
            <div class="border-2 border-black mb-6">
                <div class="flex">
                    <!-- Logo Section -->
                    <div class="w-1/4 border-r-2 border-black p-4 flex flex-col items-center justify-center">
                        <div class="text-green-600 font-bold text-2xl mb-2">Q&C SERVICES</div>
                        <div class="text-xs text-center">
                            <div class="font-semibold">MCP McCaughey</div>
                            <div>Consumer Products</div>
                        </div>
                    </div>
                    
                    <!-- Title Section -->
                    <div class="w-2/4 border-r-2 border-black p-4 flex items-center justify-center">
                        <div class="text-center">
                            <div class="font-bold text-sm mb-2">QUALITY RECORD</div>
                            <div class="font-bold text-xl">Sample Request Form</div>
                        </div>
                    </div>
                    
                    <!-- QR Code Section -->
                    <div class="w-1/4 p-4 flex items-center justify-center">
                        <div class="font-bold text-lg">QR-036-2</div>
                    </div>
                </div>
            </div>

            <!-- Receiving Report Section -->
            <div class="border-2 border-black mb-6">
                <div class="flex">
                    <div class="w-3/5 border-r-2 border-black p-3">
                        <span class="font-bold">Receiving Report # PO # PSD18949-18056 (DRS)</span>
                    </div>
                    <div class="w-2/5 p-3">
                        <span class="font-bold">Date Received: {{ formattedDate }}</span>
                    </div>
                </div>
            </div>

            <!-- Products Table -->
            <div class="border-2 border-black mb-6">
                <table class="w-full">
                    <thead>
                        <tr class="border-b-2 border-black">
                            <th class="border-r-2 border-black p-2 text-left text-sm font-bold">Product Code</th>
                            <th class="border-r-2 border-black p-2 text-left text-sm font-bold">Product Name</th>
                            <th class="border-r-2 border-black p-2 text-left text-sm font-bold">Lot #</th>
                            <th class="border-r-2 border-black p-2 text-center text-sm font-bold">*QTY for Testing (units)</th>
                            <th class="border-r-2 border-black p-2 text-center text-sm font-bold">**QTY for Q&C (units)</th>
                            <th class="border-r-2 border-black p-2 text-center text-sm font-bold">***QTY for Retains (units)</th>
                            <th class="p-2 text-center text-sm font-bold">****QTY for Other samples (units)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <ng-container *ngIf="formData && formData.length > 0; else noData">
                            <ng-container *ngFor="let item of formData; let i = index">
                                <ng-container *ngIf="item.sampleRequirements && item.sampleRequirements.length > 0">
                                    <ng-container *ngFor="let req of item.sampleRequirements; let j = index">
                                        <tr class="border-b border-black" [class.border-b-2]="j === item.sampleRequirements.length - 1">
                                            <td class="border-r-2 border-black p-2 text-sm" [attr.rowspan]="j === 0 ? item.sampleRequirements.length : null" *ngIf="j === 0">
                                                {{ item.product?.productCode || 'N/A' }}
                                            </td>
                                            <td class="border-r-2 border-black p-2 text-sm">
                                                {{ item.product?.productName || 'N/A' }}
                                            </td>
                                            <td class="border-r-2 border-black p-2 text-sm">
                                                {{ req?.packageSize || 'N/A' }}
                                            </td>
                                            <td class="border-r-2 border-black p-2 text-center text-sm">
                                                {{ req?.qtyForTesting || 'N/A' }}
                                            </td>
                                            <td class="border-r-2 border-black p-2 text-center text-sm">
                                                {{ req?.qtyForQc || 'N/A' }}
                                            </td>
                                            <td class="border-r-2 border-black p-2 text-center text-sm">
                                                {{ req?.qtyForRetains || 'N/A' }}
                                            </td>
                                            <td class="p-2 text-center text-sm">
                                                {{ req?.qtyForOtherSamples || 'N/A' }}
                                            </td>
                                        </tr>
                                    </ng-container>
                                </ng-container>
                            </ng-container>
                        </ng-container>
                        <ng-template #noData>
                            <tr>
                                <td colspan="7" class="p-4 text-center text-gray-500">No data available</td>
                            </tr>
                        </ng-template>
                    </tbody>
                </table>
            </div>

            <!-- Special Instructions Section -->
            <div class="border-2 border-black mb-6">
                <div class="border-b-2 border-black p-3 font-bold text-sm">
                    Special Instructions (include shipping and handling details as applicable):
                </div>
                <div class="border-b border-black p-3 text-sm italic">
                    * Quantity to be sent to Testing Laboratory
                </div>
                <div class="border-b border-black p-3 text-sm italic">
                    ** Quantity to be sent to Quality Control Officer (Q&C)
                </div>
                <div class="p-3 text-sm">
                    <div class="font-bold mb-2">Quality & Compliance Services Inc.</div>
                    <div>2000 Argentia Road, Plaza 2, Suite 220</div>
                    <div>Mississauga, ON</div>
                    <div>L5N 1V8</div>
                </div>
                <div class="border-t border-black p-3 text-sm italic">
                    *** Quantity to be stored at the warehouse as retention sample
                </div>
                <div class="border-t border-black p-3 text-sm italic">
                    ****Quantity requested as Other samples (specify if requested by Client, Health Canada etc.)
                </div>
                <div class="border-t border-black p-2 text-xs text-gray-600">
                    (add or adjust rows as needed)
                </div>
            </div>

            <!-- Signature Section -->
            <div class="mt-8">
                <div class="font-bold text-sm mb-4">Prepared by:</div>
                <div class="border-2 border-black p-4" style="min-height: 120px;">
                    <div class="text-sm text-gray-500">Signed by:</div>
                    <!-- Signature placeholder -->
                </div>
            </div>
        </div>
    `,
    styles: [`
        @media print {
            .bg-white {
                background-color: white !important;
            }
        }
    `]
})
export class SampleRequestFormTemplateComponent {
    @Input() formData: any[] = [];
    @Input() generatedDate: string = '';

    get formattedDate(): string {
        if (!this.generatedDate) {
            return new Date().toLocaleDateString('en-US', { 
                day: '2-digit', 
                month: 'short', 
                year: 'numeric' 
            }).toUpperCase();
        }
        return new Date(this.generatedDate).toLocaleDateString('en-US', { 
            day: '2-digit', 
            month: 'short', 
            year: 'numeric' 
        }).toUpperCase();
    }
}
