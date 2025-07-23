import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChangeControlFormsService } from '@/app/core/services/change-control-forms.service';

@Component({
    selector: 'qc-product-change-control-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Change Control</h3>
                <p class="text-gray-600 mt-1">Change control forms and documentation for this product</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
            </div>
            <div *ngIf="!isLoading() && changeControlForms().length === 0" class="p-6 text-center text-gray-500">
                No change control forms found for this product
            </div>
            <div *ngIf="!isLoading() && changeControlForms().length > 0" class="divide-y divide-gray-200">
                <div *ngFor="let form of changeControlForms()" class="p-6">
                    <div class="flex items-start justify-between">
                        <div class="flex-1">
                            <h4 class="text-lg font-semibold text-gray-900">
                                {{ form.formNumber || 'Change Control Form' }}
                            </h4>
                            <p class="text-sm text-gray-500 mt-1">
                                {{ form.changeType || 'Change Type Not Specified' }}
                            </p>
                            <div class="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                <div>
                                    <span class="text-xs font-medium text-gray-500">Status</span>
                                    <div class="text-gray-900">{{ form.status || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <span class="text-xs font-medium text-gray-500">Initiated By</span>
                                    <div class="text-gray-900">{{ form.initiatedBy || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <span class="text-xs font-medium text-gray-500">Date Initiated</span>
                                    <div class="text-gray-900">{{ formatDate(form.dateInitiated) }}</div>
                                </div>
                            </div>
                            <div *ngIf="form.description" class="mt-4">
                                <span class="text-xs font-medium text-gray-500">Description</span>
                                <div class="text-gray-900 mt-1">{{ form.description }}</div>
                            </div>
                            <div *ngIf="form.impactAssessment" class="mt-4">
                                <span class="text-xs font-medium text-gray-500">Impact Assessment</span>
                                <div class="text-gray-900 mt-1">{{ form.impactAssessment }}</div>
                            </div>
                        </div>
                        <div class="ml-6 text-right">
                            <span
                                class="inline-block px-2 py-1 text-xs font-medium rounded-full"
                                [class]="getStatusClass(form.status)"
                            >
                                {{ form.status || 'Unknown' }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProductChangeControlTabComponent implements OnInit {
    @Input() productId!: string;

    private changeControlFormsService = inject(ChangeControlFormsService);

    changeControlForms = signal<any[]>([]);
    isLoading = signal<boolean>(false);

    ngOnInit(): void {
        if (this.productId) {
            this.loadChangeControlForms();
        }
    }

    private loadChangeControlForms(): void {
        this.isLoading.set(true);

        this.changeControlFormsService.getByProductId(this.productId).subscribe({
            next: (forms) => {
                this.changeControlForms.set(forms);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading change control forms:', error);
                this.changeControlForms.set([]);
                this.isLoading.set(false);
            },
        });
    }

    formatDate(date: string | Date | undefined): string {
        if (!date) return 'Not specified';
        return new Date(date).toLocaleDateString();
    }

    getStatusClass(status: string | undefined): string {
        switch (status?.toLowerCase()) {
            case 'approved':
                return 'text-green-800 bg-green-100';
            case 'pending':
                return 'text-yellow-800 bg-yellow-100';
            case 'rejected':
                return 'text-red-800 bg-red-100';
            case 'in_review':
                return 'text-blue-800 bg-blue-100';
            default:
                return 'text-gray-800 bg-gray-100';
        }
    }
}
