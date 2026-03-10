import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError } from 'rxjs';
import { of } from 'rxjs';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ProductResponseDto } from '@qc/shared';
import { getProductStatusLabel, getProductStatusSeverity } from '@qc/shared/enums';

interface ProductWithOrganizations extends ProductResponseDto {
    organizationRoles?: Array<{
        id: string;
        organizationName: string;
        roleType: string;
        isPrimaryForRole: boolean;
    }>;
}

@Component({
    selector: 'qc-products-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="space-y-6">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                <div class="p-6 border-b border-gray-200">
                    <h3 class="text-xl font-semibold text-gray-800">Products</h3>
                </div>
                <div *ngIf="isLoading()" class="flex justify-center py-8">
                    <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
                </div>
                <div *ngIf="!isLoading()" class="overflow-x-auto">
                    <table class="w-full" *ngIf="products().length > 0; else noProducts">
                        <thead class="bg-gray-50">
                            <tr>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Product Name
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    DIN / NPN
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Dosage Form & Size
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Active Ingredients
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Organizations
                                </th>
                                <th
                                    class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                    Status
                                </th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-200">
                            <tr *ngFor="let product of products()">
                                <td class="px-6 py-4">
                                    <div class="font-medium text-gray-900">{{ product.productName }}</div>
                                    <div *ngIf="product.alternateName" class="text-sm text-gray-500">{{ product.alternateName }}</div>
                                </td>
                                <td class="px-6 py-4">
                                    <div *ngIf="product.din" class="font-mono text-sm text-gray-900">
                                        <span class="font-medium">DIN:</span> {{ product.din }}
                                    </div>
                                    <div *ngIf="product.npn" class="font-mono text-sm text-gray-900">
                                        <span class="font-medium">NPN:</span> {{ product.npn }}
                                    </div>
                                    <span *ngIf="!product.din && !product.npn" class="text-gray-400">-</span>
                                </td>
                                <td class="px-6 py-4 text-sm text-gray-900">
                                    <div *ngIf="product.dosageForm">{{ product.dosageForm }}</div>
                                    <div *ngIf="product.size" class="text-gray-600">
                                        {{ product.size }}
                                    </div>
                                    <span *ngIf="!product.dosageForm && !product.size" class="text-gray-400">-</span>
                                </td>
                                <td class="px-6 py-4 text-sm text-gray-900">
                                    {{ product.activeIngredients || '-' }}
                                </td>
                                <td class="px-6 py-4">
                                    <div
                                        class="space-y-1"
                                        *ngIf="
                                            product.organizationRoles && product.organizationRoles.length > 0;
                                            else noOrganizations
                                        "
                                    >
                                        <div
                                            *ngFor="let role of product.organizationRoles"
                                            class="flex items-center gap-2"
                                        >
                                            <span class="text-sm text-gray-900">{{ role.organizationName }}</span>
                                            <span
                                                class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800"
                                            >
                                                {{ role.roleType }}
                                            </span>
                                            <span
                                                *ngIf="role.isPrimaryForRole"
                                                class="inline-flex px-1 py-0.5 text-xs font-medium rounded-full bg-green-100 text-green-800"
                                            >
                                                Primary
                                            </span>
                                        </div>
                                    </div>
                                    <ng-template #noOrganizations>
                                        <span class="text-gray-400 text-sm">-</span>
                                    </ng-template>
                                </td>
                                <td class="px-6 py-4">
                                    <div *ngIf="product.mraStatus" class="mb-1">
                                        <span
                                            class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-purple-100 text-purple-800"
                                        >
                                            {{ product.mraStatus }}
                                        </span>
                                    </div>
                                    <div class="mb-1">
                                        <span
                                            class="inline-flex px-2 py-1 text-xs font-medium rounded-full"
                                            [ngClass]="getStatusBadgeClass(product.discontinuationStatus)"
                                        >
                                            {{ getProductStatusLabel(product.discontinuationStatus) }}
                                        </span>
                                    </div>
                                    <div *ngIf="product.schedule" class="text-xs text-gray-600">
                                        Schedule: {{ product.schedule }}
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                    <ng-template #noProducts>
                        <div class="text-center py-8 text-gray-500">No products found for this client record</div>
                    </ng-template>
                </div>
            </div>
        </div>
    `,
})
export class ProductsTabComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);

    getProductStatusLabel = getProductStatusLabel;

    @Input() clientRecordId!: string;

    isLoading = signal<boolean>(false);
    products = signal<ProductWithOrganizations[]>([]);

    ngOnInit(): void {
        this.loadProducts();
    }

    getStatusBadgeClass(status: string | null | undefined): string {
        const severity = getProductStatusSeverity(status);
        switch (severity) {
            case 'danger':
                return 'bg-red-100 text-red-800';
            case 'warning':
                return 'bg-yellow-100 text-yellow-800';
            default:
                return 'bg-green-100 text-green-800';
        }
    }

    private loadProducts(): void {
        if (!this.clientRecordId) {
            return;
        }

        this.isLoading.set(true);

        this.clientRecordsService.getProductsForClient(this.clientRecordId).subscribe({
            next: (products) => {
                const productArray = Array.isArray(products) ? products : [];
                this.loadOrganizationRoles(productArray);
            },
            error: (error) => {
                console.error('Error loading products:', error);
                this.products.set([]);
                this.isLoading.set(false);
            },
        });
    }

    private loadOrganizationRoles(products: ProductResponseDto[]): void {
        if (products.length === 0) {
            this.products.set([]);
            this.isLoading.set(false);
            return;
        }

        const productIds = products.map((p) => p.id).filter((id) => !!id);
        this.clientRecordsService
            .getProductOrganizationRolesBatch(productIds)
            .pipe(catchError(() => of([])))
            .subscribe({
                next: (allRoles: any[]) => {
                    const rolesByProductId = new Map<string, any[]>();
                    for (const role of allRoles || []) {
                        const key = role?.productId;
                        if (!key) continue;
                        const arr = rolesByProductId.get(key) || [];
                        arr.push(role);
                        rolesByProductId.set(key, arr);
                    }

                    const productsWithOrganizations = products.map((product) => ({
                        ...product,
                        organizationRoles: this.dedupeOrganizationRoles(rolesByProductId.get(product.id) || []),
                    }));
                    this.products.set(productsWithOrganizations);
                    this.isLoading.set(false);
                },
                error: (error) => {
                    console.error('Error loading organization roles:', error);
                    this.products.set(products);
                    this.isLoading.set(false);
                },
            });
    }

    private dedupeOrganizationRoles(roles: Array<{ id: string; organizationName: string; roleType: string; isPrimaryForRole: boolean }>): Array<{ id: string; organizationName: string; roleType: string; isPrimaryForRole: boolean }> {
        if (!Array.isArray(roles) || roles.length === 0) return [];
        const map = new Map<string, { id: string; organizationName: string; roleType: string; isPrimaryForRole: boolean }>();
        for (const role of roles) {
            const key = `${(role.organizationName || '').toLowerCase()}::${(role.roleType || '').toLowerCase()}`;
            if (map.has(key)) {
                const existing = map.get(key)!;
                // If any occurrence is primary, keep it primary
                existing.isPrimaryForRole = existing.isPrimaryForRole || !!role.isPrimaryForRole;
            } else {
                map.set(key, { ...role, isPrimaryForRole: !!role.isPrimaryForRole });
            }
        }
        return Array.from(map.values());
    }
}
