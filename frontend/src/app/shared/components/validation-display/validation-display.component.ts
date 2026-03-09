import { Component, Input, OnInit, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ValidationService } from '../../services/validation.service';
import { ValidationSummary, ValidationIssue } from '../../interfaces/validation.interface';

@Component({
    selector: 'qc-validation-display',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="validation-display" *ngIf="summary">
            <!-- Summary Header -->
            <div
                *ngIf="showHeader"
                class="flex items-center justify-between mb-4 p-4 rounded-lg"
                [ngClass]="getHeaderClass()"
            >
                <div class="flex items-center gap-3">
                    <span class="text-2xl">{{ getStatusIcon() }}</span>
                    <div>
                        <h3 class="font-semibold text-lg">{{ getStatusText() }}</h3>
                        <p class="text-sm opacity-75">
                            {{ summary.passed }} passed · {{ summary.failed }} failed
                        </p>
                    </div>
                </div>
                <button
                    *ngIf="showRefreshButton"
                    (click)="refresh()"
                    class="px-3 py-1 text-sm rounded border hover:bg-black/5"
                    [disabled]="isRefreshing"
                >
                    {{ isRefreshing ? 'Validating...' : 'Re-validate' }}
                </button>
            </div>

            <!-- Issues List -->
            <div class="space-y-3" *ngIf="showIssues && hasIssues()">
                <div
                    *ngFor="let issue of getAllIssues()"
                    class="border rounded-lg p-4"
                    [ngClass]="getIssueClass(issue.severity)"
                >
                    <div class="flex items-start gap-3">
                        <span class="text-xl">{{ getIssueIcon(issue.severity) }}</span>
                        <div class="flex-1">
                            <div class="flex items-center gap-2 mb-1">
                                <span class="font-semibold text-sm uppercase" [ngClass]="getSeverityColor(issue.severity)">
                                    {{ issue.severity }}
                                </span>
                                <span class="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                                    {{ issue.field }}
                                </span>
                                <span
                                    *ngIf="issue.autoFixable"
                                    class="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-700"
                                >
                                    Auto-fixable
                                </span>
                            </div>
                            <p class="text-sm mb-2">{{ issue.message }}</p>

                            <!-- Expected vs Actual -->
                            <div *ngIf="issue.expected || issue.actual" class="text-xs space-y-1 bg-gray-50 p-2 rounded">
                                <div *ngIf="issue.expected">
                                    <span class="font-medium">Expected:</span>
                                    <span class="font-mono">{{ issue.expected }}</span>
                                </div>
                                <div *ngIf="issue.actual">
                                    <span class="font-medium">Actual:</span>
                                    <span class="font-mono">{{ issue.actual }}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Suggestions -->
            <div
                class="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg"
                *ngIf="showSuggestions && hasSuggestions()"
            >
                <h4 class="font-semibold text-sm mb-2 text-blue-900">💡 Suggestions</h4>
                <ul class="text-sm space-y-1 text-blue-800">
                    <li *ngFor="let suggestion of getAllSuggestions()">• {{ suggestion }}</li>
                </ul>
            </div>

            <!-- Empty State -->
            <div class="text-center py-8 text-gray-500" *ngIf="!hasIssues() && summary.totalValidations === 0">
                <p class="text-lg mb-2">No validations run yet</p>
                <p class="text-sm">Validations will run automatically after document processing</p>
            </div>
        </div>

        <!-- Loading State -->
        <div class="text-center py-8" *ngIf="isLoading">
            <div class="inline-block animate-spin rounded-full h-8 w-8 border-4 border-gray-300 border-t-lime-600"></div>
            <p class="mt-2 text-sm text-gray-600">Loading validations...</p>
        </div>

        <!-- Error State -->
        <div class="p-4 bg-red-50 border border-red-200 rounded-lg" *ngIf="error">
            <p class="text-sm text-red-800">{{ error }}</p>
        </div>
    `,
    styles: [`
        .validation-display {
            font-family: inherit;
        }
    `]
})
export class ValidationDisplayComponent implements OnInit, OnChanges {
    @Input() shipmentId!: string;
    @Input() documentId?: string; // If not provided, shows shipment-level summary
    @Input() showRefreshButton = true;
    @Input() autoLoad = true;
    @Input() showHeader = true;
    @Input() showIssues = true;
    @Input() showSuggestions = true;
    @Input() refreshTrigger?: number; // Force refresh when this value changes

    private validationService = inject(ValidationService);
    private hasLoaded = false; // Track if we've already loaded to prevent re-loading on re-render

    summary: ValidationSummary | null = null;
    isLoading = false;
    isRefreshing = false;
    error: string | null = null;

    ngOnInit() {
        if (this.autoLoad && !this.hasLoaded) {
            this.hasLoaded = true;
            this.loadValidations();
        }
    }

    ngOnChanges(changes: SimpleChanges) {
        if (changes['refreshTrigger'] && !changes['refreshTrigger'].firstChange && this.hasLoaded) {
            this.validationService.clearShipmentCache(this.shipmentId);
            if (this.documentId) {
                this.validationService.clearDocumentCache(this.shipmentId, this.documentId);
            }
            this.reloadValidations();
        }
    }

    loadValidations() {
        this.isLoading = true;
        this.error = null;

        const request = this.documentId
            ? this.validationService.getDocumentValidationSummary(this.shipmentId, this.documentId)
            : this.validationService.getShipmentValidationSummary(this.shipmentId);

        request.subscribe({
            next: (summary) => {
                this.summary = summary;
                this.isLoading = false;
            },
            error: (err) => {
                this.error = 'Failed to load validation results';
                this.isLoading = false;
                console.error('Validation load error:', err);
            }
        });
    }

    refresh() {
        if (!this.documentId) {
            // Clear cache and reload for shipment-level validation
            this.validationService.clearShipmentCache(this.shipmentId);
            this.summary = null; // Reset to show loading state
            this.error = null;
            this.loadValidations();
            return;
        }

        this.isRefreshing = true;

        // documentId is guaranteed to exist here due to the if check above
        const docId = this.documentId!;
        this.validationService.validateDocument(this.shipmentId, docId).subscribe({
            next: () => {
                // Clear cache before reloading to get fresh results
                this.validationService.clearDocumentCache(this.shipmentId, docId);
                this.summary = null; // Reset to show loading state
                this.error = null;

                // Load validations immediately - the API call has completed
                this.loadValidations();
                this.isRefreshing = false;
            },
            error: (err) => {
                this.error = 'Failed to refresh validations';
                this.isRefreshing = false;
                console.error('Validation refresh error:', err);
            }
        });
    }

    getHeaderClass(): string {
        if (!this.summary) return 'bg-gray-100';
        if (this.summary.errorCount > 0) return 'bg-red-50 border border-red-200';
        if (this.summary.warningCount > 0) return 'bg-yellow-50 border border-yellow-200';
        return 'bg-green-50 border border-green-200';
    }

    getStatusIcon(): string {
        if (!this.summary) return '⏳';
        if (this.summary.errorCount > 0) return '❌';
        if (this.summary.warningCount > 0) return '⚠️';
        return '✅';
    }

    getStatusText(): string {
        if (!this.summary) return 'Loading...';
        if (this.summary.errorCount > 0) return `${this.summary.errorCount} Error${this.summary.errorCount > 1 ? 's' : ''}`;
        if (this.summary.warningCount > 0) return `${this.summary.warningCount} Warning${this.summary.warningCount > 1 ? 's' : ''}`;
        return 'All Validations Passed';
    }

    getIssueClass(severity: string): string {
        switch (severity) {
            case 'error': return 'border-red-300 bg-red-50';
            case 'warning': return 'border-yellow-300 bg-yellow-50';
            case 'info': return 'border-blue-300 bg-blue-50';
            default: return 'border-gray-300 bg-gray-50';
        }
    }

    getIssueIcon(severity: string): string {
        switch (severity) {
            case 'error': return '🚫';
            case 'warning': return '⚠️';
            case 'info': return 'ℹ️';
            default: return '📋';
        }
    }

    getSeverityColor(severity: string): string {
        switch (severity) {
            case 'error': return 'text-red-700';
            case 'warning': return 'text-yellow-700';
            case 'info': return 'text-blue-700';
            default: return 'text-gray-700';
        }
    }

    hasIssues(): boolean {
        return this.getAllIssues().length > 0;
    }

    getAllIssues(): ValidationIssue[] {
        if (!this.summary || !this.summary.results) return [];
        return this.summary.results.flatMap(r => r.issues || []);
    }

    hasSuggestions(): boolean {
        return this.getAllSuggestions().length > 0;
    }

    getAllSuggestions(): string[] {
        if (!this.summary || !this.summary.results) return [];
        const suggestions = this.summary.results
            .flatMap(r => r.suggestions || [])
            .map(s => (s || '').trim())
            .filter(s => s);

        const seen = new Set<string>();
        const unique: string[] = [];
        for (const s of suggestions) {
            if (seen.has(s)) continue;
            seen.add(s);
            unique.push(s);
        }
        return unique;
    }

    reloadValidations() {
        this.summary = null;
        this.error = null;
        this.loadValidations();
    }
}
