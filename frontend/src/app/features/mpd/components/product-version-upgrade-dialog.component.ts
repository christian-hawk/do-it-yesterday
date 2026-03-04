import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DynamicDialogConfig, DynamicDialogRef } from 'primeng/dynamicdialog';
import { ProductVersionUpgradePanelComponent } from './product-version-upgrade-panel.component';
import { ProductVersionUpgradeDialogData, ProductVersionUpgradeDialogResult } from './product-version-upgrade.types';

export type { ProductVersionUpgradeDialogData, ProductVersionUpgradeDialogResult } from './product-version-upgrade.types';

@Component({
    selector: 'qc-product-version-upgrade-dialog',
    standalone: true,
    imports: [CommonModule, ProductVersionUpgradePanelComponent],
    template: `
        <qc-product-version-upgrade-panel [data]="data" (confirm)="onConfirm($event)" (cancel)="onCancel()" />
    `,
})
export class ProductVersionUpgradeDialogComponent {
    private readonly dialogRef = inject(DynamicDialogRef);
    private readonly config = inject(DynamicDialogConfig);

    data: ProductVersionUpgradeDialogData = this.config.data;

    onConfirm(result: ProductVersionUpgradeDialogResult): void {
        this.dialogRef.close(result);
    }

    onSaveWithoutUpgrade(): void {
        this.dialogRef.close({
            cancelled: false,
            upgradeMajor: false,
            targetVersion: undefined,
        } as ProductVersionUpgradeDialogResult);
    }

    onCancel(): void {
        this.dialogRef.close({
            cancelled: true,
        } as ProductVersionUpgradeDialogResult);
    }
}
