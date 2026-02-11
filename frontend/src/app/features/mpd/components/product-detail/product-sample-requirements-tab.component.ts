import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
    ProductSampleRequirementsService,
    ProductSampleRequirementsResponseDto,
} from '@/app/core/services/product-sample-requirements.service';

@Component({
    selector: 'qc-product-sample-requirements-tab',
    standalone: true,
    imports: [CommonModule, TableModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-lg font-semibold text-gray-800">Sample Request Summary</h3>
            </div>

            <p-table [value]="sampleRequirements()" [loading]="isLoading()" responsiveLayout="scroll" styleClass="p-datatable-sm">
                <ng-template pTemplate="header">
                    <tr>
                        <th>Pkg. Size</th>
                        <th>QTY for Testing</th>
                        <th>QTY for ID Testing</th>
                        <th>QTY for Q&C</th>
                        <th>QTY for Retains</th>
                        <th>QTY for Other Samples</th>
                        <th>Notes</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.packageSize || '-' }}</td>
                        <td>{{ item.qtyForTesting || '-' }}</td>
                        <td>{{ item.qtyForIdTesting || '-' }}</td>
                        <td>{{ item.qtyForQc || '-' }}</td>
                        <td>{{ item.qtyForRetains || '-' }}</td>
                        <td>{{ item.qtyForOtherSamples || '-' }}</td>
                         <td>
                            <div class="text-sm">
                                <div *ngIf="item.noteForTesting" class="mb-1"><strong>Testing:</strong> {{ item.noteForTesting }}</div>
                                <div *ngIf="item.noteForIdTesting" class="mb-1"><strong>ID Testing:</strong> {{ item.noteForIdTesting }}</div>
                                <div *ngIf="item.noteForQc" class="mb-1"><strong>Q&C:</strong> {{ item.noteForQc }}</div>
                                <div *ngIf="item.noteForRetains" class="mb-1"><strong>Retains:</strong> {{ item.noteForRetains }}</div>
                                <div *ngIf="item.noteForOtherSamples" class="mb-1"><strong>Other:</strong> {{ item.noteForOtherSamples }}</div>
                                <div *ngIf="item.notes">{{ item.notes }}</div>
                                <span *ngIf="!item.noteForTesting && !item.noteForIdTesting && !item.noteForQc && !item.noteForRetains && !item.noteForOtherSamples && !item.notes">-</span>
                            </div>
                        </td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="7" class="text-center p-4 text-gray-500">No sample requirements found for this product</td>
                    </tr>
                </ng-template>
            </p-table>
        </div>
    `,
})
export class ProductSampleRequirementsTabComponent implements OnInit {
    private sampleRequirementsService = inject(ProductSampleRequirementsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    sampleRequirements = signal<ProductSampleRequirementsResponseDto[]>([]);

    ngOnInit(): void {
        this.loadSampleRequirements();
    }

    private loadSampleRequirements() {
        this.isLoading.set(true);
        this.sampleRequirementsService
            .getByProductId(this.productId)
            .pipe(
                catchError((error) => {
                    console.error('Error loading sample requirements:', error);
                    return of([]);
                }),
            )
            .subscribe({
                next: (requirements) => {
                    const requirementsArray = Array.isArray(requirements) ? requirements : [];
                    this.sampleRequirements.set(requirementsArray);
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Error in sample requirements subscription:', error);
                    this.sampleRequirements.set([]);
                    this.isLoading.set(false);
                },
            });
    }
}

