import { Component, Input, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ValidationService } from '../../services/validation.service';
import { ValidationSummary } from '../../interfaces/validation.interface';

@Component({
    selector: 'qc-validation-badge',
    standalone: true,
    imports: [CommonModule],
    template: `
        <!-- Error Badge -->
        <span
            *ngIf="summary && summary.errorCount > 0"
            class="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700"
            title="{{summary.errorCount}} validation error(s)"
        >
            ❌ {{ summary.errorCount }}
        </span>

        <!-- Warning Badge -->
        <span
            *ngIf="summary && summary.errorCount === 0 && summary.warningCount > 0"
            class="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-700"
            title="{{summary.warningCount}} validation warning(s)"
        >
            ⚠️ {{ summary.warningCount }}
        </span>

        <!-- Success Badge -->
        <span
            *ngIf="summary && summary.errorCount === 0 && summary.warningCount === 0 && summary.totalValidations > 0"
            class="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700"
            title="All validations passed"
        >
            ✅ Valid
        </span>

        <!-- Loading -->
        <span
            *ngIf="isLoading"
            class="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-600"
        >
            ⏳ Validating...
        </span>
    `
})
export class ValidationBadgeComponent implements OnInit, OnChanges {
    @Input() shipmentId!: string;
    @Input() documentId?: string;
    @Input() autoLoad = true;
    @Input() refreshTrigger?: number; // Force refresh when this value changes

    private validationService = inject(ValidationService);
    private hasLoaded = false; // Track if we've already loaded to prevent re-loading on re-render

    summary: ValidationSummary | null = null;
    isLoading = false;

    ngOnInit() {
        if (this.autoLoad && !this.hasLoaded) {
            this.hasLoaded = true;
            this.loadValidations();
        }
    }

    ngOnChanges(changes: SimpleChanges) {
        // Reload when refreshTrigger changes
        if (changes['refreshTrigger'] && !changes['refreshTrigger'].firstChange && this.hasLoaded) {
            this.reload();
        }
    }

    loadValidations() {
        this.isLoading = true;

        const request = this.documentId
            ? this.validationService.getDocumentValidationSummary(this.shipmentId, this.documentId)
            : this.validationService.getShipmentValidationSummary(this.shipmentId);

        request.subscribe({
            next: (summary) => {
                this.summary = summary;
                this.isLoading = false;
            },
            error: () => {
                this.isLoading = false;
            }
        });
    }

    /**
     * Force reload validation summary (clears cache and reloads)
     */
    reload() {
        // Clear cache before reloading
        if (this.documentId) {
            this.validationService.clearDocumentCache(this.shipmentId, this.documentId);
        } else {
            this.validationService.clearShipmentCache(this.shipmentId);
        }
        // Reset hasLoaded flag to allow reloading
        this.hasLoaded = false;
        this.loadValidations();
    }
}
