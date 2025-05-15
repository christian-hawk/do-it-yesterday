import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { MfaMethodResponseDto } from '@qc/shared/dto';

@Component({
    selector: 'app-mfa-methods-list',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        TableModule,
    ],
    template: `
        <p-table
            [value]="methods"
            [paginator]="true"
            [rows]="5"
            [showCurrentPageReport]="true"
            styleClass="p-datatable-sm"
            [rowHover]="true"
            responsiveLayout="scroll"
            [loading]="loading"
            emptyMessage="No MFA methods found"
        >
            <ng-template pTemplate="header">
                <tr>
                    <th>Type</th>
                    <th>Identifier</th>
                    <th>Added</th>
                    <th>Last Verified</th>
                    <th>Actions</th>
                </tr>
            </ng-template>
            <ng-template pTemplate="body" let-device>
                <tr>
                    <td>
                        <span class="inline-flex items-center">
                            <i class="pi pi-shield mr-2"></i>
                            {{ device.type }}
                        </span>
                    </td>
                    <td>{{ device.identifier }}</td>
                    <td>{{ device.createdAt | date: 'medium' }}</td>
                    <td>
                        {{ device.lastVerifiedAt ? (device.lastVerifiedAt | date: 'medium') : 'Never' }}
                    </td>
                    <td>
                        <button
                            pButton
                            type="button"
                            icon="pi pi-pencil"
                            class="p-button-text p-button-sm mr-2"
                            (click)="onEditDevice(device)"
                        ></button>
                        <button
                            *ngIf="!device.isDefault"
                            pButton
                            type="button"
                            icon="pi pi-trash"
                            class="p-button-text p-button-danger p-button-sm"
                            (click)="onDeleteDevice(device)"
                        ></button>
                    </td>
                </tr>
            </ng-template>
        </p-table>
    `,
})
export class MfaMethodsListComponent {
    @Input() methods: MfaMethodResponseDto[] = [];
    @Input() loading = false;
    
    @Output() editDevice = new EventEmitter<MfaMethodResponseDto>();
    @Output() deleteDevice = new EventEmitter<MfaMethodResponseDto>();
    
    onEditDevice(device: MfaMethodResponseDto): void {
        this.editDevice.emit(device);
    }
    
    onDeleteDevice(device: MfaMethodResponseDto): void {
        this.deleteDevice.emit(device);
    }
} 