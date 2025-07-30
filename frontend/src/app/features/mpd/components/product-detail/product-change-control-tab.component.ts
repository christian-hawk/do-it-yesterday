import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
    ChangeControlFormsService,
    ChangeControlFormsResponseDto,
} from '@/app/core/services/change-control-forms.service';

@Component({
    selector: 'qc-product-change-control-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading()">
                <div *ngIf="changeControlForms().length === 0" class="text-center py-8 text-gray-500">
                    No change control forms found for this product.
                </div>
                <div *ngIf="changeControlForms().length > 0" class="divide-y divide-gray-200">
                    <div *ngFor="let ccf of changeControlForms()" class="p-6">
                        <div class="mb-4">
                            <h4 class="text-lg font-semibold text-gray-900">{{ ccf.ccfNumber || 'Unknown' }}</h4>
                            <div class="flex gap-4 mt-2">
                                <span
                                    *ngIf="ccf.status"
                                    class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                    [class]="getStatusClass(ccf.status)"
                                >
                                    {{ ccf.status }}
                                </span>
                            </div>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div *ngIf="ccf.ccfNumber">
                                <label class="block text-sm font-medium text-gray-700 mb-1">CCF Number</label>
                                <div class="text-gray-900">{{ ccf.ccfNumber }}</div>
                            </div>
                            <div *ngIf="ccf.status">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
                                <div class="text-gray-900">{{ ccf.status }}</div>
                            </div>
                            <div *ngIf="ccf.dateOpened">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Date Opened</label>
                                <div class="text-gray-900">{{ ccf.dateOpened | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="ccf.dateClosed">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Date Closed</label>
                                <div class="text-gray-900">{{ ccf.dateClosed | date: 'mediumDate' }}</div>
                            </div>
                            <div *ngIf="ccf.description" class="md:col-span-2">
                                <label class="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                <div class="bg-gray-50 p-3 rounded border border-gray-200 whitespace-pre-wrap">
                                    {{ ccf.description }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProductChangeControlTabComponent implements OnInit {
    private changeControlFormsService = inject(ChangeControlFormsService);

    @Input() productId!: string;

    isLoading = signal<boolean>(false);
    changeControlForms = signal<ChangeControlFormsResponseDto[]>([]);

    ngOnInit(): void {
        this.loadChangeControlForms();
    }

    private loadChangeControlForms() {
        this.isLoading.set(true);
        this.changeControlFormsService.getByProductId(this.productId).subscribe({
            next: (forms) => {
                this.changeControlForms.set(Array.isArray(forms) ? forms : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading change control forms:', error);
                this.changeControlForms.set([]);
                this.isLoading.set(false);
            },
        });
    }

    getStatusClass(status: string): string {
        switch (status?.toLowerCase()) {
            case 'approved':
                return 'bg-green-100 text-green-800';
            case 'closed':
                return 'bg-green-100 text-green-800';
            case 'open':
                return 'bg-red-100 text-red-800';
            case 'in progress':
                return 'bg-blue-100 text-blue-800';
            case 'under review':
                return 'bg-yellow-100 text-yellow-800';
            case 'on hold':
                return 'bg-orange-100 text-orange-800';
            case 'rejected':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }
}
