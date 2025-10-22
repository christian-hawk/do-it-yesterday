import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { ConfirmDialogComponent } from '../components/confirm-dialog.component';
import { AlertDialogComponent } from '../components/alert-dialog.component';
import { firstValueFrom } from 'rxjs';

export interface DialogButton {
    label: string;
    color?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info';
    action: () => void | Promise<void>;
}

export interface AlertOptions {
    title?: string;
    message: string;
    type?: 'success' | 'error' | 'warning' | 'info';
    confirmLabel?: string;
}

export interface ConfirmOptions {
    title?: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    type?: 'danger' | 'warning' | 'info';
}

@Injectable({
    providedIn: 'root'
})
export class DialogService {
    private dialog = inject(Dialog);

    /**
     * Show an alert dialog (single button)
     */
    async alert(options: AlertOptions): Promise<void> {
        const dialogRef = this.dialog.open(AlertDialogComponent, {
            data: {
                title: options.title || this.getDefaultTitle(options.type),
                message: options.message,
                type: options.type || 'info',
                confirmLabel: options.confirmLabel || 'OK'
            },
            panelClass: ['custom-dialog-panel'],
            backdropClass: ['custom-dialog-backdrop', 'cdk-overlay-dark-backdrop'],
            disableClose: false,
            hasBackdrop: true,
            width: 'auto',
            maxWidth: '90vw'
        });

        await firstValueFrom(dialogRef.closed);
    }

    /**
     * Show a confirmation dialog (two buttons: confirm/cancel)
     * Returns true if confirmed, false if cancelled
     */
    async confirm(options: ConfirmOptions): Promise<boolean> {
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
            data: {
                title: options.title || 'Confirm Action',
                message: options.message,
                confirmLabel: options.confirmLabel || 'Confirm',
                cancelLabel: options.cancelLabel || 'Cancel',
                type: options.type || 'warning'
            },
            panelClass: ['custom-dialog-panel'],
            backdropClass: ['custom-dialog-backdrop', 'cdk-overlay-dark-backdrop'],
            disableClose: false,
            hasBackdrop: true,
            width: 'auto',
            maxWidth: '90vw'
        });

        const result = await firstValueFrom(dialogRef.closed);
        return result === true;
    }

    /**
     * Show a success message
     */
    async success(message: string, title?: string): Promise<void> {
        return this.alert({
            title: title || 'Success',
            message,
            type: 'success'
        });
    }

    /**
     * Show an error message
     */
    async error(message: string, title?: string): Promise<void> {
        return this.alert({
            title: title || 'Error',
            message,
            type: 'error'
        });
    }

    /**
     * Show a warning message
     */
    async warning(message: string, title?: string): Promise<void> {
        return this.alert({
            title: title || 'Warning',
            message,
            type: 'warning'
        });
    }

    /**
     * Show an info message
     */
    async info(message: string, title?: string): Promise<void> {
        return this.alert({
            title: title || 'Information',
            message,
            type: 'info'
        });
    }

    private getDefaultTitle(type?: string): string {
        switch (type) {
            case 'success': return 'Success';
            case 'error': return 'Error';
            case 'warning': return 'Warning';
            case 'info': return 'Information';
            default: return 'Message';
        }
    }
}
