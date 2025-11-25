import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { DialogBaseComponent } from './dialog-base.component';
import { ButtonModule } from 'primeng/button';

interface AlertDialogData {
    title: string;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
    confirmLabel: string;
}

@Component({
    selector: 'app-alert-dialog',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    template: `
        <div class="alert-dialog">
            <div class="alert-dialog-header" [ngClass]="'alert-' + data.type">
                <div class="flex items-center gap-3 flex-1">
                    <i [class]="getIconClass()"></i>
                    <h2>{{ data.title }}</h2>
                </div>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="close(false)">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>
            <div class="alert-dialog-content">
                <p>{{ data.message }}</p>
            </div>
            <div class="alert-dialog-footer">
                <button
                    pButton
                    [label]="data.confirmLabel"
                    [severity]="getSeverity()"
                    (click)="close(true)"
                    class="p-button-sm"
                ></button>
            </div>
        </div>
    `,
    styles: [`
        .alert-dialog {
            min-width: 400px;
            max-width: 600px;
            background: var(--p-dialog-background);
            border-radius: var(--p-border-radius);
            box-shadow: var(--p-dialog-shadow);
        }

        .alert-dialog-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            padding: 1.5rem;
            border-bottom: 1px solid var(--p-content-border-color);
        }

        .alert-dialog-header i {
            font-size: 1.5rem;
        }

        .alert-dialog-header h2 {
            margin: 0;
            font-size: 1.25rem;
            font-weight: 600;
        }

        .alert-success {
            border-left: 4px solid var(--p-green-500);
        }

        .alert-success i {
            color: var(--p-green-500);
        }

        .alert-error {
            border-left: 4px solid var(--p-red-500);
        }

        .alert-error i {
            color: var(--p-red-500);
        }

        .alert-warning {
            border-left: 4px solid var(--p-orange-500);
        }

        .alert-warning i {
            color: var(--p-orange-500);
        }

        .alert-info {
            border-left: 4px solid var(--p-blue-500);
        }

        .alert-info i {
            color: var(--p-blue-500);
        }

        .alert-dialog-content {
            padding: 1.5rem;
            font-size: 0.95rem;
            line-height: 1.6;
            color: var(--p-text-color);
        }

        .alert-dialog-content p {
            margin: 0;
            white-space: pre-wrap;
        }

        .alert-dialog-footer {
            display: flex;
            justify-content: flex-end;
            gap: 0.75rem;
            padding: 1rem 1.5rem;
            border-top: 1px solid var(--p-content-border-color);
        }
    `]
})
export class AlertDialogComponent extends DialogBaseComponent {
    data: AlertDialogData = inject(DIALOG_DATA);

    constructor() {
        super();
    }

    getIconClass(): string {
        switch (this.data.type) {
            case 'success': return 'pi pi-check-circle';
            case 'error': return 'pi pi-times-circle';
            case 'warning': return 'pi pi-exclamation-triangle';
            case 'info': return 'pi pi-info-circle';
            default: return 'pi pi-info-circle';
        }
    }

    getSeverity(): 'success' | 'danger' | 'warn' | 'info' {
        switch (this.data.type) {
            case 'success': return 'success';
            case 'error': return 'danger';
            case 'warning': return 'warn';
            case 'info': return 'info';
            default: return 'info';
        }
    }
}
