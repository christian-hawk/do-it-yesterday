import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { HeaderComponent } from '@/app/shared/components';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { APP_CONFIG } from '@environments/environment';
import { UserRole } from '@qc/shared/enums';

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
                    ></p-select>
                    @if (customerCtrl.invalid && (customerCtrl.touched || submitted)) {
                        <small class="text-red-500 text-xs mt-1 block">Customer is required</small>
                    }
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Shipment Ref <span class="text-red-500">*</span></label>
                    <input
                        class="border rounded px-3 py-2 w-full"
                        [class.border-red-500]="shipmentRefCtrl.invalid && (shipmentRefCtrl.touched || submitted)"
                        [(ngModel)]="shipmentRef"
                        name="shipmentRef"
                        placeholder="e.g., SHP-0001"
                        required
                        #shipmentRefCtrl="ngModel"
                    />
                    @if (shipmentRefCtrl.invalid && (shipmentRefCtrl.touched || submitted)) {
                        <small class="text-red-500 text-xs mt-1 block">Shipment reference is required</small>
                    }
                </div>
                <div>
                    <label class="block text-sm font-medium mb-1">Assignees (Quality Control Officers & Auditors) <span class="text-red-500">*</span></label>
                    <p-multiSelect
                        class="w-full"
                        [options]="assigneeOptions"
                        optionLabel="label"
                        optionValue="value"
                        [(ngModel)]="assignees"
                        name="assignees"
                        placeholder="Select users"
                        required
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
    shipmentRef = '';
    assignees: string[] = [];
    submitted = false;
    customerOptions: { label: string; value: string }[] = [];
    assigneeOptions: { label: string; value: string }[] = [];

    constructor() {
        // Load Client Information Records
        const http = inject(HttpClient);
        http.get<{ data: Array<{ id: string; clientName: string }> }>(`${APP_CONFIG.apiUrl}/client-information-records?page=1&limit=100`).subscribe((res) => {
            this.customerOptions = res.data.map((client) => ({ label: client.clientName, value: client.id }));
        });

        // Load Quality Control Officers and Auditors
        http.get<{ data: Array<{ id: string; email: string }> }>(`${APP_CONFIG.apiUrl}/users?role=${encodeURIComponent(UserRole.QC_OFFICER)}`).subscribe((res) => {
            this.assigneeOptions = [...this.assigneeOptions, ...res.data.map((u) => ({ label: `${u.email} (${UserRole.QC_OFFICER})`, value: u.id }))];
        });
        http.get<{ data: Array<{ id: string; email: string }> }>(`${APP_CONFIG.apiUrl}/users?role=${encodeURIComponent(UserRole.AUDITOR)}`).subscribe((res) => {
            this.assigneeOptions = [...this.assigneeOptions, ...res.data.map((u) => ({ label: `${u.email} (${UserRole.AUDITOR})`, value: u.id }))];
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
                shipmentRef: this.shipmentRef || undefined,
                assignees: selected.map((id) => ({ userId: id, role: this.labelToRole(id) })),
            })
            .subscribe((res) => this.router.navigate(['/release', res.data.id]));
    }

    private labelToRole(userId: string): string {
        const found = this.assigneeOptions.find((o) => o.value === userId)?.label || '';
        return found.includes(UserRole.AUDITOR) ? UserRole.AUDITOR : UserRole.QC_OFFICER;
    }
}
