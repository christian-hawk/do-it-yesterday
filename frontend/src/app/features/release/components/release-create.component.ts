import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { HeaderComponent } from '@/app/shared/components';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { UserRole } from '@qc/shared/enums';
import { APP_CONFIG } from '@environments/environment';

@Component({
    selector: 'qc-release-create',
    standalone: true,
    imports: [CommonModule, FormsModule, HeaderComponent, SelectModule, MultiSelectModule],
    template: `
        <qc-header title="Create New Disposition"></qc-header>
        <div class="p-6 max-w-xl">
            <form (ngSubmit)="create()" #f="ngForm" class="space-y-4">
                <div>
                    <label class="block text-sm font-medium mb-1">Customer <span class="text-red-500">*</span></label>
                    <p-select
                        class="w-full"
                        [options]="customerOptions"
                        optionLabel="label"
                        optionValue="value"
                        [(ngModel)]="customer"
                        name="customer"
                        placeholder="Select customer"
                        required
                        #customerCtrl="ngModel"
                        [class.ng-invalid]="customerCtrl.invalid && (customerCtrl.touched || submitted)"
                        [styleClass]="customerCtrl.invalid && (customerCtrl.touched || submitted) ? 'ng-invalid ng-dirty' : ''"
                        (ngModelChange)="onCustomerChange($event)"
                    ></p-select>
                    @if (customerCtrl.invalid && (customerCtrl.touched || submitted)) {
                        <small class="text-red-500 text-xs mt-1 block">Customer is required</small>
                    }
                </div>

                <div>
                    <label class="block text-sm font-medium mb-1">Product <span class="text-red-500">*</span></label>
                    <p-select
                        class="w-full"
                        [options]="productOptions"
                        optionLabel="label"
                        optionValue="value"
                        [(ngModel)]="product"
                        name="product"
                        [placeholder]="!customer ? 'Select a customer first' : (loadingProducts ? 'Loading products...' : 'Select product')"
                        required
                        [disabled]="!customer || loadingProducts"
                        #productCtrl="ngModel"
                        [class.ng-invalid]="productCtrl.invalid && (productCtrl.touched || submitted)"
                        [styleClass]="productCtrl.invalid && (productCtrl.touched || submitted) ? 'ng-invalid ng-dirty' : ''"
                    ></p-select>
                    @if (productCtrl.invalid && (productCtrl.touched || submitted)) {
                        <small class="text-red-500 text-xs mt-1 block">Product is required</small>
                    }
                </div>

                <div>
                    <label class="block text-sm font-medium mb-1">Lot Number <span class="text-red-500">*</span></label>
                    <input
                        type="text"
                        class="w-full px-3 py-2 border rounded"
                        [(ngModel)]="lotNumber"
                        name="lotNumber"
                        placeholder="Enter lot number"
                        required
                        maxlength="30"
                        pattern="[a-zA-Z0-9]*"
                        #lotNumberCtrl="ngModel"
                        [class.border-red-500]="lotNumberCtrl.invalid && (lotNumberCtrl.touched || submitted)"
                    />
                    @if (lotNumberCtrl.invalid && (lotNumberCtrl.touched || submitted)) {
                        @if (lotNumberCtrl.errors?.['required']) {
                            <small class="text-red-500 text-xs mt-1 block">Lot number is required</small>
                        }
                        @if (lotNumberCtrl.errors?.['pattern']) {
                            <small class="text-red-500 text-xs mt-1 block">Lot number must be alphanumeric only</small>
                        }
                    }
                </div>

                <div>
                    <label class="block text-sm font-medium mb-1">Assignees <span class="text-red-500">*</span></label>
                    <p-multiSelect
                        class="w-full"
                        [options]="assigneeOptions"
                        optionLabel="label"
                        optionValue="value"
                        [(ngModel)]="assignees"
                        name="assignees"
                        [placeholder]="!customer ? 'Select a customer first' : 'Select users'"
                        required
                        [disabled]="!customer"
                        #assigneesCtrl="ngModel"
                        [styleClass]="assigneesCtrl.invalid && (assigneesCtrl.touched || submitted) ? 'ng-invalid ng-dirty' : ''"
                    ></p-multiSelect>
                    @if (assigneesCtrl.invalid && (assigneesCtrl.touched || submitted)) {
                        <small class="text-red-500 text-xs mt-1 block">At least one assignee is required</small>
                    }
                </div>
                <button
                    type="submit"
                    class="px-4 py-2 rounded font-medium transition-colors"
                    [class]="f.valid ? 'bg-lime-600 text-white hover:bg-lime-700' : 'bg-gray-300 text-gray-500 cursor-not-allowed'"
                    [disabled]="f.invalid"
                >Create Disposition</button>
            </form>
        </div>
    `,
})
export class ReleaseCreateComponent {
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);

    customer = '';
    product = '';
    lotNumber = '';
    assignees: string[] = [];
    submitted = false;
    customerOptions: { label: string; value: string }[] = [];
    productOptions: { label: string; value: string }[] = [];
    assigneeOptions: { label: string; value: string }[] = [];
    loadingProducts = false;

    constructor() {
        const http = inject(HttpClient);
        http.get<{ data: Array<{ id: string; clientName: string }> }>(`${APP_CONFIG.apiUrl}/client-information-records?page=1&limit=100`).subscribe((res) => {
            this.customerOptions = res.data.map((client) => ({ label: client.clientName, value: client.id }));
        });
    }

    onCustomerChange(clientId: string): void {
        this.assignees = [];
        this.product = '';
        this.lotNumber = '';
        this.assigneeOptions = [];
        this.productOptions = [];
        if (!clientId) return;

        // Load products for this customer
        this.loadingProducts = true;
        this.http.get<any>(
            `${APP_CONFIG.apiUrl}/client-information-records/${clientId}/products`
        ).subscribe({
            next: (response) => {
                const products = response.data || response;
                this.productOptions = (products || []).map((p: any) => ({
                    label: `${p.productName}${p.size ? ' - ' + p.size : ''}`,
                    value: p.id,
                }));
                this.loadingProducts = false;
            },
            error: () => {
                this.loadingProducts = false;
            }
        });

        // Load assignees
        this.http.get<{ data: Array<{ id: string; email: string; role: string }> }>(
            `${APP_CONFIG.apiUrl}/users/by-client/${clientId}`
        ).subscribe((res) => {
            this.assigneeOptions = (res.data || []).map((u) => ({
                label: `${u.email} (${u.role})`,
                value: u.id,
            }));
        });
    }

    create(): void {
        const selected = Array.isArray(this.assignees)
            ? this.assignees
            : this.assignees
                ? [this.assignees as unknown as string]
                : [];
        this.http
            .post<{ data: { id: string } }>(`${APP_CONFIG.apiUrl}/shipments`, {
                customer: this.customer || undefined,
                productId: this.product || undefined,
                lotNumbers: this.lotNumber ? [this.lotNumber] : undefined,
                assignees: selected.map((id) => ({ userId: id, role: this.labelToRole(id) })),
            })
            .subscribe({
                next: (res) => {
                    this.router.navigate(['/release', res.data.id]);
                },
                error: (err) => {
                    alert(err.error?.message || 'Failed to create shipment');
                }
            });
    }

    private labelToRole(userId: string): string {
        const found = this.assigneeOptions.find((o) => o.value === userId)?.label || '';
        return found.includes(UserRole.AUDITOR) ? UserRole.AUDITOR : UserRole.QC_OFFICER;
    }
}
