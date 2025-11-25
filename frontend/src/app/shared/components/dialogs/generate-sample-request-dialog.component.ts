import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogRef } from '@angular/cdk/dialog';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ProductService } from '@/app/core/services/product.service';
import { ProductSampleRequirementsService } from '@/app/core/services/product-sample-requirements.service';
import { ProductResponseDto } from '@qc/shared/dto';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

@Component({
    selector: 'qc-generate-sample-request-dialog',
    standalone: true,
    imports: [CommonModule, ButtonModule, TableModule, ToastModule],
    providers: [MessageService],
    template: `
        <div class="bg-white rounded-lg shadow-lg" style="min-width: 800px; max-width: 900px;">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-semibold">Generate Sample Request Form</h2>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="onCancel()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>
            <div class="p-6">
                <p class="text-gray-600 mb-4">Select products to include in the sample request form:</p>

            <p-table
                [value]="products()"
                [loading]="loading()"
                [(selection)]="selectedProducts"
                dataKey="id"
                responsiveLayout="scroll"
                styleClass="p-datatable-sm"
                [paginator]="true"
                [rows]="10"
            >
                <ng-template pTemplate="header">
                    <tr>
                        <th style="width: 4rem">
                            <p-tableHeaderCheckbox />
                        </th>
                        <th>Product Name</th>
                        <th>Type</th>
                        <th>DIN/NPN</th>
                    </tr>
                </ng-template>
                <ng-template pTemplate="body" let-product>
                    <tr>
                        <td>
                            <p-tableCheckbox [value]="product" />
                        </td>
                        <td>
                            <div>{{ product.productName }}</div>
                            <div class="text-sm text-gray-500" *ngIf="product.alternateName">
                                {{ product.alternateName }}
                            </div>
                        </td>
                        <td>{{ product.dosageForm || '-' }}</td>
                        <td>{{ product.din || product.npn || '-' }}</td>
                    </tr>
                </ng-template>
                <ng-template pTemplate="emptymessage">
                    <tr>
                        <td colspan="4" class="text-center p-4 text-gray-500">No products available</td>
                    </tr>
                </ng-template>
            </p-table>

                <div class="flex justify-between items-center mt-6">
                    <div class="text-sm text-gray-600">
                        {{ selectedProducts.length }} product(s) selected
                    </div>
                    <div class="flex gap-2">
                        <p-button label="Cancel" variant="outlined" severity="secondary" (onClick)="onCancel()" />
                        <p-button
                            label="Generate PDF"
                            icon="pi pi-file-pdf"
                            severity="success"
                            [disabled]="selectedProducts.length === 0 || generating()"
                            [loading]="generating()"
                            (onClick)="generatePDF()"
                        />
                    </div>
                </div>

                <p-toast position="bottom-right" />
            </div>
        </div>
    `,
})
export class GenerateSampleRequestDialogComponent implements OnInit {
    private dialogRef = inject(DialogRef);
    private productService = inject(ProductService);
    private sampleRequirementsService = inject(ProductSampleRequirementsService);
    private messageService = inject(MessageService);

    products = signal<ProductResponseDto[]>([]);
    loading = signal(false);
    generating = signal(false);
    selectedProducts: ProductResponseDto[] = [];

    ngOnInit() {
        this.loadProducts();
    }

    loadProducts() {
        this.loading.set(true);
        this.productService.getAllProducts().subscribe({
            next: (products) => {
                this.products.set(products);
                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading products:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load products',
                });
                this.loading.set(false);
            },
        });
    }

    generatePDF() {
        if (this.selectedProducts.length === 0) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Warning',
                detail: 'Please select at least one product',
            });
            return;
        }

        this.generating.set(true);
        const productIds = this.selectedProducts.map((p) => p.id);

        this.sampleRequirementsService.generateSampleRequestPDF(productIds).subscribe({
            next: (blob) => {
                // Open PDF in new tab instead of directly downloading
                const url = window.URL.createObjectURL(blob);
                const newWindow = window.open(url, '_blank');
                
                if (newWindow) {
                    // Clean up the URL after a delay to allow the browser to load it
                    setTimeout(() => {
                        window.URL.revokeObjectURL(url);
                    }, 100);
                    
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Sample request form PDF generated successfully. It will open in a new tab.',
                    });
                    
                    // Close the modal after a short delay
                    setTimeout(() => {
                        this.dialogRef.close();
                    }, 500);
                } else {
                    // Fallback to download if popup was blocked
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `sample-request-form-${new Date().toISOString().split('T')[0]}.pdf`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);
                    
                    this.messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Sample request form PDF generated and downloaded successfully',
                    });
                    
                    // Close the modal
                    setTimeout(() => {
                        this.dialogRef.close();
                    }, 500);
                }
                
                this.generating.set(false);
            },
            error: (error: any) => {
                console.error('Error generating PDF:', error);
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: error?.error?.message || error?.message || 'Failed to generate PDF',
                });
                this.generating.set(false);
            },
        });
    }

    onCancel() {
        this.dialogRef.close();
    }
}
