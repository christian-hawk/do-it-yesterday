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
                    <label class="block text-sm mb-1">Customer</label>
                    <p-select class="w-full" [options]="customerOptions" optionLabel="label" optionValue="value" [(ngModel)]="customer" name="customer" placeholder="Select customer"></p-select>
                </div>
                <div>
                    <label class="block text-sm mb-1">Shipment Ref</label>
                    <input class="border rounded px-3 py-2 w-full" [(ngModel)]="shipmentRef" name="shipmentRef" placeholder="e.g., SHP-0001" />
                </div>
                <div>
                    <label class="block text-sm mb-1">Assignees (Quality Control Officers & Auditors)</label>
                    <p-multiSelect class="w-full" [options]="assigneeOptions" optionLabel="label" optionValue="value" [(ngModel)]="assignees" name="assignees" placeholder="Select users"></p-multiSelect>
                </div>
                <button type="submit" class="bg-lime-600 text-white px-4 py-2 rounded">Create Disposition</button>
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
