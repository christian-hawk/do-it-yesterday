import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { ButtonModule } from 'primeng/button';
import { AccordionModule } from 'primeng/accordion';
import { TagModule } from 'primeng/tag';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { firstValueFrom } from 'rxjs';

interface VersionInfo {
    id: string;
    versionMajor: number;
    versionMinor: number;
    versionString: string;
    versionCreatedAt: string;
    versionCreatedBy: string;
    creatorEmail?: string;
}

interface VersionChange {
    changeType: string;
    fieldName: string;
    fieldLabel: string;
    oldValue: string | null;
    newValue: string | null;
    changeCategory: string;
    createdAt: string;
}

@Component({
    selector: 'qc-cir-version-history',
    standalone: true,
    imports: [CommonModule, ButtonModule, AccordionModule, TagModule, ProgressSpinnerModule],
    template: `
        <div class="version-history-container">
            <div class="flex items-center justify-between mb-6">
                <h3 class="text-xl font-semibold text-gray-900">Version History</h3>
                <p-button
                    *ngIf="!showHistory() && !loadingVersionHistory"
                    label="Show History"
                    icon="pi pi-history"
                    severity="secondary"
                    variant="outlined"
                    size="small"
                    (onClick)="loadVersionHistory()"
                    [loading]="loading()"
                />
                <p-button
                    *ngIf="showHistory()"
                    label="Hide History"
                    icon="pi pi-times"
                    severity="secondary"
                    variant="text"
                    size="small"
                    (onClick)="hideHistory()"
                />
            </div>

            <div *ngIf="(loading() || loadingVersionHistory) && !showHistory()" class="flex justify-center py-8">
                <p-progressSpinner styleClass="w-12 h-12" />
            </div>

            <div *ngIf="showHistory() && versions().length === 0" class="text-center py-8 text-gray-500">
                <span class="material-symbols-outlined text-4xl mb-2">history</span>
                <p>No version history available</p>
            </div>

            <div *ngIf="showHistory() && versions().length > 0" class="space-y-3">
                <div *ngFor="let version of versions(); let i = index" class="version-card">
                    <div
                        class="version-header"
                        (click)="toggleVersion(version)"
                    >
                        <div class="flex items-center gap-4 flex-1">
                            <div class="version-badge">
                                <span class="material-symbols-outlined">history</span>
                                <span class="font-mono font-semibold">v{{ version.versionString }}</span>
                            </div>

                            <div class="flex-1">
                                <div class="flex items-center gap-2 mb-1">
                                    <span class="text-sm font-medium text-gray-900">
                                        Version {{ version.versionString }}
                                    </span>
                                </div>
                                <div class="flex items-center gap-4 text-xs text-gray-600">
                                    <span class="flex items-center gap-1">
                                        <span class="material-symbols-outlined text-sm">schedule</span>
                                        {{ version.versionCreatedAt | date: 'MMM d, y, h:mm a' }}
                                    </span>
                                    <span *ngIf="version.creatorEmail" class="flex items-center gap-1">
                                        <span class="material-symbols-outlined text-sm">person</span>
                                        {{ version.creatorEmail }}
                                    </span>
                                </div>
                            </div>

                            <button
                                type="button"
                                class="expand-button"
                                [class.expanded]="expandedVersionId() === version.id"
                            >
                                <span class="material-symbols-outlined">
                                    {{ expandedVersionId() === version.id ? 'expand_less' : 'expand_more' }}
                                </span>
                            </button>
                        </div>
                    </div>

                    <div *ngIf="expandedVersionId() === version.id" class="version-changes">
                        <div *ngIf="loadingChanges()" class="flex justify-center py-6">
                            <p-progressSpinner styleClass="w-8 h-8" />
                        </div>

                        <div *ngIf="!loadingChanges() && getVersionChanges(version.id).length === 0 && !getDocumentUpload(version.id)" class="text-center py-6 text-gray-500">
                            <span class="material-symbols-outlined text-2xl mb-1">info</span>
                            <p class="text-sm">No changes recorded for this version</p>
                        </div>

                        <!-- Document Upload Section -->
                        <div *ngIf="!loadingChanges() && getDocumentUpload(version.id)" class="document-upload-section">
                            <div class="document-upload-card">
                                <div class="flex items-center gap-3">
                                    <span class="material-symbols-outlined text-2xl text-blue-600">description</span>
                                    <div class="flex-1">
                                        <div class="text-sm font-medium text-gray-700 mb-1">Document uploaded:</div>
                                        <a 
                                            [href]="getDocumentDownloadUrl(version.id)" 
                                            target="_blank"
                                            class="document-link"
                                        >
                                            {{ getDocumentUpload(version.id) }}
                                            <span class="material-symbols-outlined text-sm ml-1">download</span>
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div *ngIf="!loadingChanges() && getNonDocumentChanges(version.id).length > 0" class="space-y-3">
                            <div *ngFor="let change of getNonDocumentChanges(version.id)" class="change-item">
                                <div class="flex items-start gap-3">
                                    <div class="change-type-badge" [attr.data-type]="change.changeType">
                                        <span class="text-xs font-semibold">{{ change.changeType }}</span>
                                    </div>

                                    <div class="flex-1">
                                        <div class="flex items-center gap-2 mb-2">
                                            <span class="text-sm font-medium text-gray-900">{{ change.fieldLabel }}</span>
                                            <span class="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                                                {{ change.changeCategory }}
                                            </span>
                                        </div>

                                        <div class="change-values">
                                            <div class="value-box old-value">
                                                <span class="label">Old:</span>
                                                <span class="value">{{ change.oldValue || '(empty)' }}</span>
                                            </div>
                                            <span class="material-symbols-outlined text-gray-400">arrow_forward</span>
                                            <div class="value-box new-value">
                                                <span class="label">New:</span>
                                                <span class="value">{{ change.newValue || '(empty)' }}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
    styles: [
        `
            .version-history-container {
                background: white;
                border-radius: 8px;
                padding: 24px;
                border: 1px solid #e5e7eb;
            }

            .version-card {
                border: 1px solid #e5e7eb;
                border-radius: 8px;
                overflow: hidden;
                transition: all 0.2s ease;
            }

            .version-card:hover {
                border-color: #d1d5db;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
            }

            .version-header {
                padding: 16px;
                cursor: pointer;
                background: white;
                transition: background-color 0.2s ease;
            }

            .version-header:hover {
                background: #f9fafb;
            }

            .version-badge {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 8px 16px;
                background: #f3f4f6;
                border-radius: 20px;
                color: #374151;
            }

            .expand-button {
                padding: 8px;
                border-radius: 4px;
                transition: all 0.2s ease;
                color: #6b7280;
            }

            .expand-button:hover {
                background: #f3f4f6;
                color: #111827;
            }

            .expand-button.expanded {
                color: #84cc16;
            }

            .version-changes {
                padding: 16px;
                background: #f9fafb;
                border-top: 1px solid #e5e7eb;
            }

            .change-item {
                background: white;
                border: 1px solid #e5e7eb;
                border-radius: 6px;
                padding: 12px;
            }

            .change-type-badge {
                padding: 4px 12px;
                border-radius: 4px;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
                white-space: nowrap;
            }

            .change-type-badge[data-type='CREATED'] {
                background: #dcfce7;
                color: #166534;
            }

            .change-type-badge[data-type='UPDATED'] {
                background: #dbeafe;
                color: #1e40af;
            }

            .change-type-badge[data-type='DELETED'] {
                background: #fee2e2;
                color: #991b1b;
            }

            .change-type-badge[data-type='ADDED'] {
                background: #fef3c7;
                color: #92400e;
            }

            .change-type-badge[data-type='REMOVED'] {
                background: #fce7f3;
                color: #831843;
            }

            .change-values {
                display: flex;
                align-items: center;
                gap: 12px;
                margin-top: 8px;
            }

            .value-box {
                flex: 1;
                padding: 8px 12px;
                border-radius: 4px;
                font-size: 13px;
            }

            .value-box .label {
                display: block;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                margin-bottom: 4px;
                opacity: 0.7;
            }

            .value-box .value {
                display: block;
                word-break: break-word;
            }

            .old-value {
                background: #fef2f2;
                border: 1px solid #fecaca;
                color: #991b1b;
            }

            .new-value {
                background: #f0fdf4;
                border: 1px solid #bbf7d0;
                color: #166534;
            }

            .document-upload-section {
                margin-bottom: 16px;
            }

            .document-upload-card {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 90%);
                border-radius: 8px;
                padding: 16px;
                color: white;
                box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
            }

            .document-link {
                display: inline-flex;
                align-items: center;
                color: white;
                font-weight: 600;
                text-decoration: none;
                padding: 8px 16px;
                background: rgba(255, 255, 255, 0.2);
                border-radius: 6px;
                transition: all 0.2s ease;
                backdrop-filter: blur(10px);
            }

            .document-link:hover {
                background: rgba(255, 255, 255, 0.3);
                transform: translateY(-2px);
                box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
            }
        `,

    ],
})
export class CirVersionHistoryComponent implements OnInit {
    @Input() clientRecordId!: string;
    @Input() versionHistory: any[] = [];
    @Input() loadingVersionHistory: boolean = false;

    private readonly http = inject(HttpClient);

    versions = signal<VersionInfo[]>([]);
    versionChanges = signal<Record<string, VersionChange[]>>({});
    expandedVersionId = signal<string | null>(null);
    loading = signal(false);
    loadingChanges = signal(false);
    showHistory = signal(false);

    ngOnInit(): void {
        // Set versions from input data
        if (this.versionHistory && this.versionHistory.length > 0) {
            // Transform input data to ensure it has proper IDs
            const transformedVersions = this.versionHistory.map((v: any) => {
                const versionString = v.versionString || v.version_string || `${v.versionMajor || v.version_major}.${v.versionMinor || v.version_minor}`;
                return {
                    id: versionString, // Use versionString as unique ID
                    versionMajor: v.versionMajor || v.version_major,
                    versionMinor: v.versionMinor || v.version_minor,
                    versionString: versionString,
                    versionCreatedAt: v.versionCreatedAt || v.version_created_at,
                    versionCreatedBy: v.versionCreatedBy || v.version_created_by,
                    creatorEmail: v.creatorEmail || v.creator_email,
                };
            });
            this.versions.set(transformedVersions);
            this.showHistory.set(true);
        }
    }

    async loadVersionHistory(): Promise<void> {
        this.loading.set(true);
        this.showHistory.set(true);

        try {
            const response = await firstValueFrom(
                this.http.get<any>(
                    `${APP_CONFIG.apiUrl}/client-information-records/${this.clientRecordId}/versions`
                )
            );

            // Handle both wrapped (with data/meta) and unwrapped API responses
            const versionsData = response?.data || response;

            // Ensure it's an array
            const versions = Array.isArray(versionsData) ? versionsData : [];


            const transformedVersions = versions.map((v: any) => {
                const versionString = v.versionString || v.version_string || `${v.versionMajor || v.version_major}.${v.versionMinor || v.version_minor}`;
                const versionId = versionString;

                if (v.changes && Array.isArray(v.changes)) {
                    const transformedChanges = v.changes.map((c: any) => ({
                        changeType: c.changeType || c.change_type,
                        fieldName: c.fieldName || c.field_name,
                        fieldLabel: c.fieldLabel || c.field_label,
                        oldValue: c.oldValue || c.old_value,
                        newValue: c.newValue || c.new_value,
                        changeCategory: c.changeCategory || c.change_category,
                        createdAt: c.createdAt || c.created_at,
                    }));

                    this.versionChanges.update((current) => ({
                        ...current,
                        [versionId]: transformedChanges,
                    }));
                }

                return {
                    id: versionId, // Use versionString as unique ID
                    versionMajor: v.versionMajor || v.version_major,
                    versionMinor: v.versionMinor || v.version_minor,
                    versionString: versionString,
                    versionCreatedAt: v.versionCreatedAt || v.version_created_at,
                    versionCreatedBy: v.versionCreatedBy || v.version_created_by,
                    creatorEmail: v.creatorEmail || v.creator_email,
                };
            });

            this.versions.set(transformedVersions);
        } catch (error) {
            console.error('Failed to load version history:', error);
            this.versions.set([]);
        } finally {
            this.loading.set(false);
        }
    }

    hideHistory(): void {
        this.showHistory.set(false);
        this.expandedVersionId.set(null);
    }

    async toggleVersion(version: VersionInfo): Promise<void> {
        if (this.expandedVersionId() === version.id) {
            this.expandedVersionId.set(null);
            return;
        }

        this.expandedVersionId.set(version.id);

        // Load changes if not already loaded
        if (!this.versionChanges()[version.id]) {
            await this.loadVersionChanges(version);
        }
    }

    async loadVersionChanges(version: VersionInfo): Promise<void> {
        this.loadingChanges.set(true);

        try {
            const response = await firstValueFrom(
                this.http.get<any>(
                    `${APP_CONFIG.apiUrl}/client-information-records/${this.clientRecordId}/versions/${version.versionMajor}/${version.versionMinor}/changes`
                )
            );


            // Handle both wrapped (with data/meta) and unwrapped API responses
            const changesData = response?.data || response;

            // Ensure it's an array
            const changes = Array.isArray(changesData) ? changesData : [];

            // Transform snake_case to camelCase if needed
            const transformedChanges = changes.map((c: any) => ({
                changeType: c.changeType || c.change_type,
                fieldName: c.fieldName || c.field_name,
                fieldLabel: c.fieldLabel || c.field_label,
                oldValue: c.oldValue || c.old_value,
                newValue: c.newValue || c.new_value,
                changeCategory: c.changeCategory || c.change_category,
                createdAt: c.createdAt || c.created_at,
            }));


            this.versionChanges.update((current) => ({
                ...current,
                [version.id]: transformedChanges,
            }));
        } catch (error) {
            console.error('Failed to load version changes:', error);
            this.versionChanges.update((current) => ({
                ...current,
                [version.id]: [],
            }));
        } finally {
            this.loadingChanges.set(false);
        }
    }

    getVersionChanges(versionId: string): VersionChange[] {
        return this.versionChanges()[versionId] || [];
    }

    /**
     * Get document upload info (filename) for a version
     */
    getDocumentUpload(versionId: string): string | null {
        const changes = this.getVersionChanges(versionId);
        const documentChange = changes.find(c => c.fieldName === 'document_filename');
        return documentChange?.newValue || null;
    }

    /**
     * Get document download URL (signed URL from storage_uri)
     */
    getDocumentDownloadUrl(versionId: string): string | null {
        const changes = this.getVersionChanges(versionId);
        const storageUriChange = changes.find(c => c.fieldName === 'document_storage_uri');
        return storageUriChange?.newValue || '#';
    }

    /**
     * Get all changes except document-related ones
     */
    getNonDocumentChanges(versionId: string): VersionChange[] {
        const changes = this.getVersionChanges(versionId);
        return changes.filter(c => c.fieldName !== 'document_filename' && c.fieldName !== 'document_storage_uri');
    }
}
