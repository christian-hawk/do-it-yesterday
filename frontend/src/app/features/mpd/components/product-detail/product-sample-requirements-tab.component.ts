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
                        <th>Sold By</th>
                        <th>Identity Testing (I)</th>
                        <th>Packaging ID (P)</th>
                        <th>Lab Testing (L)</th>
                        <th>Full Testing (C)</th>
                        <th>Retain (ID/PKG) (R)</th>
                        <th>Retain (Full) (R)</th>
                        <th>Retain (Lab) (R)</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-item>
                    <tr>
                        <td>{{ item.packageSize || '-' }}</td>
                        <td>{{ item.soldBy || '-' }}</td>
                        <td>{{ item.qtyForIdTesting || '-' }}</td>
                        <td>{{ item.qtyForPackagingId || '-' }}</td>
                        <td>{{ item.qtyForLabTesting || '-' }}</td>
                        <td>{{ item.qtyForFullTesting || '-' }}</td>
                        <td>{{ item.qtyForRetainsId || '-' }}</td>
                        <td>{{ item.qtyForRetainsFull || '-' }}</td>
                        <td>{{ item.qtyForRetainsLab || '-' }}</td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="9" class="text-center p-4 text-gray-500">No sample requirements found for this product</td>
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

