import { Component, EventEmitter, Input, Output, ViewChild, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MfaMethodResponseDto, MfaType } from '@qc/shared';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { ContextMenu, ContextMenuModule } from 'primeng/contextmenu';
import { MenuItem } from 'primeng/api';

@Component({
    selector: 'qc-mfa-methods-list',
    standalone: true,
    imports: [CommonModule, ButtonModule, TableModule, ContextMenuModule],
    template: `
        <p-table
            [value]="methods"
            [paginator]="true"
            [rows]="5"
            [showCurrentPageReport]="true"
            styleClass="p-datatable-sm"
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
                    <th></th>
                </tr>
            </ng-template>
            <ng-template pTemplate="body" let-device let-i="rowIndex">
                <tr>
                    <td>
                        <span class="inline-flex items-center gap-2">
                            <i class="pi pi-shield"></i>
                            {{ device.type }}
                            <span
                                *ngIf="device.isDefault"
                                class="flex bg-lime-500 rounded-lg px-2 py-1 text-sm text-white"
                                >Default</span
                            >
                        </span>
                    </td>
                    <td>
                        @if (device.type === MfaType.SMS) {
                            {{ device.identifier }}
                        } @else {
                            -
                        }
                    </td>
                    <td>{{ device.createdAt | date: 'medium' }}</td>
                    <td>
                        {{ device.lastVerifiedAt ? (device.lastVerifiedAt | date: 'medium') : 'Never' }}
                    </td>
                    <td class="flex justify-end">
                        <p-button
                            variant="text"
                            severity="secondary"
                            size="small"
                            (click)="onContextMenu($event, device)"
                            icon="pi pi-ellipsis-v"
                        />
                    </td>
                </tr>
            </ng-template>
        </p-table>

        <p-contextMenu #cm [model]="contextMenuItems" appendTo="body" />
    `,
})
export class MfaMethodsListComponent {
    @Input() methods: MfaMethodResponseDto[] = [];
    @Input() loading = false;

    @Output() setAsDefault = new EventEmitter<MfaMethodResponseDto>();
    @Output() deleteDevice = new EventEmitter<MfaMethodResponseDto>();

    @ViewChild('cm') cm!: ContextMenu;

    contextMenuItems: MenuItem[] = [];
    selectedDevice: MfaMethodResponseDto | null = null;

    onContextMenu(event: Event, device: MfaMethodResponseDto): void {
        event.preventDefault();
        event.stopPropagation();

        this.selectedDevice = device;
        this.contextMenuItems = [
            {
                label: 'Delete',
                icon: 'pi pi-trash',
                command: () => this.onDeleteDevice(),
                disabled: device.isDefault,
            },
            {
                label: 'Set as Default',
                icon: 'pi pi-asterisk',
                command: () => this.onSetAsDefault(),
                disabled: device.isDefault,
            },
        ];

        this.cm.show(event);
    }

    onSetAsDefault(): void {
        if (this.selectedDevice) {
            this.setAsDefault.emit(this.selectedDevice);
        }
    }

    onDeleteDevice(): void {
        if (this.selectedDevice) {
            this.deleteDevice.emit(this.selectedDevice);
        }
    }

    protected readonly MfaType = MfaType;
}
