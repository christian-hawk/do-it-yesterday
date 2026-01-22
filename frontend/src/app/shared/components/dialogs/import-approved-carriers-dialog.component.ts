import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogRef } from '@angular/cdk/dialog';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ClientRecordsService } from '@/app/core/services/client-records.service';

interface ClientOption {
    label: string;
    value: string;
}

@Component({
    selector: 'qc-import-approved-carriers-dialog',
    standalone: true,
    imports: [CommonModule, FormsModule, ButtonModule, DropdownModule, ToastModule],
    providers: [MessageService],
    template: `
        <div class="bg-white rounded-lg shadow-lg" style="min-width: 720px; max-width: 900px;">
            <div class="flex justify-between items-center p-6 border-b border-gray-200">
                <h2 class="text-xl font-semibold">Import Carriers</h2>
                <button type="button" class="p-2 hover:bg-gray-100 rounded-lg" (click)="onCancel()">
                    <i class="pi pi-times text-gray-400"></i>
                </button>
            </div>

            <div class="p-6 space-y-6">
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">Select Client</label>
                    <p-dropdown
                        [options]="clientOptions()"
                        [(ngModel)]="selectedClientId"
                        optionLabel="label"
                        optionValue="value"
                        placeholder="Select client"
                        [filter]="true"
                        filterBy="label"
                        appendTo="body"
                        class="w-full"
                    />
                </div>

                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">Select File</label>
                    <input
                        #fileInput
                        type="file"
                        accept=".pdf,.doc,.docx"
                        (change)="onFileSelected($event)"
                        style="display: none"
                    />

                    <div
                        class="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-lime-400 transition-colors cursor-pointer"
                        (click)="fileInput.click()"
                        [class.border-lime-400]="selectedFile"
                    >
                        <div *ngIf="!selectedFile">
                            <span class="material-symbols-outlined text-4xl text-gray-400 mb-2">upload_file</span>
                            <p class="text-gray-600 mb-1">Click to choose a file or drag and drop</p>
                            <p class="text-sm text-gray-500">Supported formats: PDF, Word (.docx, .doc)</p>
                            <p class="text-sm text-gray-500 mt-1">Maximum file size: 10MB</p>
                        </div>

                        <div *ngIf="selectedFile" class="flex items-center justify-center gap-3">
                            <span class="material-symbols-outlined text-4xl text-lime-600">description</span>
                            <div class="text-left">
                                <p class="text-sm font-medium text-gray-800">{{ selectedFile.name }}</p>
                                <p class="text-xs text-gray-600">{{ formatFileSize(selectedFile.size) }}</p>
                            </div>
                            <button
                                type="button"
                                (click)="removeFile($event)"
                                class="ml-4 text-red-500 hover:text-red-700"
                            >
                                <span class="material-symbols-outlined">close</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div *ngIf="uploadProgress() > 0 && uploadProgress() < 100" class="mb-2">
                    <div class="bg-gray-200 rounded-full h-2">
                        <div
                            class="bg-lime-500 h-2 rounded-full transition-all duration-300"
                            [style.width.%]="uploadProgress()"
                        ></div>
                    </div>
                    <p class="text-sm text-gray-600 mt-2 text-center">Uploading... {{ uploadProgress() }}%</p>
                </div>

                <div class="flex justify-end gap-2">
                    <p-button label="Cancel" variant="outlined" severity="secondary" (onClick)="onCancel()" />
                    <p-button
                        label="Upload and Process"
                        icon="pi pi-cloud-upload"
                        severity="success"
                        [disabled]="!selectedClientId || !selectedFile || isUploading()"
                        [loading]="isUploading()"
                        (onClick)="uploadFile()"
                    />
                </div>

                <p-toast position="bottom-right" />
            </div>
        </div>
    `,
})
export class ImportApprovedCarriersDialogComponent implements OnInit {
    private dialogRef = inject(DialogRef);
    private clientRecordsService = inject(ClientRecordsService);
    private http = inject(HttpClient);
    private messageService = inject(MessageService);

    clientOptions = signal<ClientOption[]>([]);
    selectedClientId: string | null = null;

    selectedFile: File | null = null;
    isUploading = signal(false);
    uploadProgress = signal(0);

    ngOnInit(): void {
        this.loadClients();
    }

    private loadClients(): void {
        this.clientRecordsService.getClientRecords(1, 100).subscribe({
            next: (resp) => {
                const options: ClientOption[] = (resp.data || []).map((r: any) => ({
                    label: `${r.clientName} (${r.documentNumber})`,
                    value: r.id,
                }));
                this.clientOptions.set(options);
            },
            error: () => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load clients',
                    life: 5000,
                });
            },
        });
    }

    onFileSelected(event: any): void {
        const file = event.target.files[0];
        if (!file) {
            return;
        }

        const allowedTypes = [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/msword',
        ];

        if (!allowedTypes.includes(file.type)) {
            this.messageService.add({
                severity: 'error',
                summary: 'Invalid File Type',
                detail: 'Please select a PDF or Word file (.pdf, .docx, .doc).',
                life: 5000,
            });
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            this.messageService.add({
                severity: 'error',
                summary: 'File Too Large',
                detail: 'File size must be less than 10MB.',
                life: 5000,
            });
            return;
        }

        this.selectedFile = file;
    }

    removeFile(event?: Event): void {
        if (event) {
            event.stopPropagation();
        }
        this.selectedFile = null;
        this.uploadProgress.set(0);
        this.isUploading.set(false);
    }

    formatFileSize(bytes: number): string {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    uploadFile(): void {
        if (!this.selectedFile || !this.selectedClientId) {
            return;
        }

        this.isUploading.set(true);
        this.uploadProgress.set(0);

        const formData = new FormData();
        formData.append('file', this.selectedFile);
        formData.append('clientRecordId', this.selectedClientId);

        this.http
            .post(`${APP_CONFIG.apiUrl}/products/approved-carriers/upload`, formData, {
                reportProgress: true,
                observe: 'events',
                withCredentials: true,
            })
            .subscribe({
                next: (event) => {
                    if (event.type === HttpEventType.UploadProgress) {
                        this.uploadProgress.set(Math.round((100 * event.loaded) / (event.total || 1)));
                    } else if (event.type === HttpEventType.Response) {
                        const result = event.body as any;
                        this.messageService.add({
                            severity: 'success',
                            summary: 'Upload Successful',
                            detail: result?.message || 'Carrier document uploaded successfully. Processing has started.',
                            life: 5000,
                        });

                        setTimeout(() => {
                            this.dialogRef.close(true);
                        }, 500);
                    }
                },
                error: (error) => {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Upload Failed',
                        detail: error?.error?.message || 'Failed to upload file. Please try again.',
                        life: 5000,
                    });
                    this.isUploading.set(false);
                    this.uploadProgress.set(0);
                },
                complete: () => {
                    this.isUploading.set(false);
                    this.uploadProgress.set(100);
                },
            });
    }

    onCancel(): void {
        this.dialogRef.close(false);
    }
}
