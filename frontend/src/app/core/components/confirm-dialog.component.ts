import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DIALOG_DATA } from '@angular/cdk/dialog';
import { DialogBaseComponent } from './dialog-base.component';
import { ButtonModule } from 'primeng/button';

interface ConfirmDialogData {
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    type: 'danger' | 'warning' | 'info';
}

@Component({
    selector: 'app-confirm-dialog',
    standalone: true,
    imports: [CommonModule, ButtonModule],
    template: `
        <div class="confirm-dialog">
            <div class="confirm-dialog-header" [ngClass]="'confirm-' + data.type">
                <div class="flex items-center gap-3 flex-1">
                    <i [class]="getIconClass()"></i>
                    <h2>{{ data.title }}</h2>
                </div>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="close(false)">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>
            <div class="confirm-dialog-content">
                <p>{{ data.message }}</p>
            </div>
            <div class="confirm-dialog-footer">
                <button
                    pButton
                    [label]="data.cancelLabel"
                    severity="secondary"
                    (click)="close(false)"
                    class="p-button-sm p-button-outlined"
                ></button>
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
        .confirm-dialog {
            min-width: 400px;
            max-width: 600px;
            background: var(--p-dialog-background);
            border-radius: var(--p-border-radius);
            box-shadow: var(--p-dialog-shadow);
        }

        .confirm-dialog-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 0.75rem;
            padding: 1.5rem;
            border-bottom: 1px solid var(--p-content-border-color);
        }

        .confirm-dialog-header i {
            font-size: 1.5rem;
        }

        .confirm-dialog-header h2 {
            margin: 0;
            font-size: 1.25rem;
            font-weight: 600;
        }

        .confirm-danger {
            border-left: 4px solid var(--p-red-500);
        }

        .confirm-danger i {
            color: var(--p-red-500);
        }

        .confirm-warning {
            border-left: 4px solid var(--p-orange-500);
        }

        .confirm-warning i {
            color: var(--p-orange-500);
        }

        .confirm-info {
            border-left: 4px solid var(--p-blue-500);
        }

        .confirm-info i {
            color: var(--p-blue-500);
        }

        .confirm-dialog-content {
            padding: 1.5rem;
            font-size: 0.95rem;
            line-height: 1.6;
            color: var(--p-text-color);
        }

        .confirm-dialog-content p {
            margin: 0;
            white-space: pre-wrap;
        }

        .confirm-dialog-footer {
            display: flex;
            justify-content: flex-end;
            gap: 0.75rem;
            padding: 1rem 1.5rem;
            border-top: 1px solid var(--p-content-border-color);
        }
    `]
})
export class ConfirmDialogComponent extends DialogBaseComponent {
    data: ConfirmDialogData = inject(DIALOG_DATA);

    constructor() {
        super();
    }

    getIconClass(): string {
        switch (this.data.type) {
            case 'danger': return 'pi pi-exclamation-circle';
            case 'warning': return 'pi pi-exclamation-triangle';
            case 'info': return 'pi pi-question-circle';
            default: return 'pi pi-question-circle';
        }
    }

    getSeverity(): 'danger' | 'warn' | 'info' {
        switch (this.data.type) {
            case 'danger': return 'danger';
            case 'warning': return 'warn';
            case 'info': return 'info';
            default: return 'info';
        }
    }
}
