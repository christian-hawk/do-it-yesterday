import { Component, inject, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { FileUploadModule } from 'primeng/fileupload';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { Store } from '@ngrx/store';
import { AuthSelectors } from '@/app/+state/auth';
import { UserSignatureService, UserSignature } from '@/app/core/services/user-signature.service';
import { firstValueFrom } from 'rxjs';
import SignaturePad from 'signature_pad';

@Component({
    selector: 'qc-signatures',
    standalone: true,
    imports: [
        CommonModule,
        ButtonModule,
        CardModule,
        FileUploadModule,
        TagModule,
        TooltipModule,
        DialogModule,
        ConfirmDialogModule,
    ],
    providers: [ConfirmationService],
    template: `
        <p-confirmDialog />
        <div class="flex justify-between items-center mb-6">
            <h2 class="text-2xl font-bold text-gray-900">Signature</h2>
        </div>

        <!-- Signature Card -->
        <div *ngIf="signature" class="mb-6">
            <p-card styleClass="shadow-qc">
                <ng-template pTemplate="header">
                    <div class="flex justify-between items-center p-4 bg-green-50 border-b border-green-200">
                        <div class="flex items-center gap-3">
                            <i class="pi pi-check-circle text-green-600 text-2xl"></i>
                            <div>
                                <h3 class="text-lg font-semibold text-gray-900">Your Signature</h3>
                                <p class="text-sm text-gray-600">Version {{ signature.version }}</p>
                            </div>
                        </div>
                        <p-tag severity="success" value="Active" icon="pi pi-check" />
                    </div>
                </ng-template>
                <div class="flex items-center justify-center py-6">
                    <img
                        *ngIf="signature.signedUrl"
                        [src]="signature.signedUrl"
                        alt="Your signature"
                        class="max-h-32 border-2 border-green-200 rounded-lg shadow-sm bg-white p-4"
                    />
                </div>
                <ng-template pTemplate="footer">
                    <div class="flex justify-between items-center">
                        <div class="text-sm text-gray-600">
                            
                            <div><strong>Last Updated:</strong> {{ signature.updatedAt | date : 'medium' }}</div>
                        </div>
                        <div class="flex gap-2">
                            <p-button
                                type="button"
                                label="Update"
                                icon="pi pi-upload"
                                size="small"
                                (click)="showUploadDialog()"
                                pTooltip="Upload a new signature"
                            />
                            <p-button
                                type="button"
                                label="Delete"
                                icon="pi pi-trash"
                                size="small"
                                severity="danger"
                                [outlined]="true"
                                (click)="deleteSignature()"
                                pTooltip="Delete signature"
                            />
                        </div>
                    </div>
                </ng-template>
            </p-card>
        </div>

        <!-- No Signature Message -->
        <div *ngIf="!signature && !loading" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-8 text-center">
                <i class="pi pi-file text-6xl text-gray-300 mb-4"></i>
                <h3 class="text-xl font-semibold text-gray-800 mb-2">No Signature Found</h3>
                <p class="text-gray-600 mb-6">Add your signature to use for document signing.</p>
                <p-button
                    type="button"
                    label="Add New Signature"
                    icon="pi pi-plus"
                    (click)="showUploadDialog()"
                />
            </div>
        </div>

        <!-- Upload Dialog -->
        <p-dialog
            [(visible)]="uploadDialogVisible"
            [modal]="true"
            [style]="{ width: '600px' }"
            [header]="signature ? 'Update Signature' : 'Add New Signature'"
            [closable]="true"
        >
            <div class="mb-4">
                <h4 class="font-semibold mb-2">Option 1: Upload Image</h4>
                <p class="text-sm text-gray-600 mb-3">Upload a PNG or JPG image of your signature (max 5MB)</p>
                <input
                    type="file"
                    #fileInput
                    accept="image/png,image/jpeg,image/jpg"
                    (change)="onFileSelected($event)"
                    class="hidden"
                />
                <p-button
                    type="button"
                    label="Choose File"
                    icon="pi pi-upload"
                    (click)="fileInput.click()"
                    [outlined]="true"
                />
                <span *ngIf="selectedFile" class="ml-3 text-sm text-gray-600">{{ selectedFile.name }}</span>
            </div>

            <div class="border-t pt-4">
                <h4 class="font-semibold mb-2">Option 2: Draw Signature</h4>
                <p class="text-sm text-gray-600 mb-3">Draw your signature using your mouse or touchscreen</p>
                <div class="border border-gray-300 rounded bg-white">
                    <canvas #signaturePadCanvas width="550" height="200" class="cursor-crosshair"></canvas>
                </div>
                <div class="flex gap-2 mt-2">
                    <p-button
                        type="button"
                        label="Clear"
                        icon="pi pi-times"
                        size="small"
                        [outlined]="true"
                        (click)="clearSignaturePad()"
                    />
                </div>
            </div>

            <ng-template pTemplate="footer">
                <p-button
                    type="button"
                    label="Cancel"
                    icon="pi pi-times"
                    [outlined]="true"
                    (click)="uploadDialogVisible = false"
                />
                <p-button
                    type="button"
                    [label]="signature ? 'Update' : 'Upload'"
                    icon="pi pi-check"
                    (click)="uploadSignature()"
                    [loading]="uploading"
                    [disabled]="!selectedFile && isSignaturePadEmpty()"
                />
            </ng-template>
        </p-dialog>
    `,
})
export class SignaturesComponent implements OnInit {
    readonly #store = inject(Store);
    readonly #signatureService = inject(UserSignatureService);
    readonly #messageService = inject(MessageService);
    readonly #confirmationService = inject(ConfirmationService);

    @ViewChild('signaturePadCanvas') signaturePadCanvas!: ElementRef<HTMLCanvasElement>;

    user$ = this.#store.select(AuthSelectors.selectUser);
    signature: UserSignature | null = null;
    loading = false;
    uploadDialogVisible = false;
    selectedFile: File | null = null;
    uploading = false;
    signaturePad: SignaturePad | null = null;

    async ngOnInit() {
        await this.loadSignature();
    }

    initializeSignaturePad() {
        if (this.signaturePadCanvas?.nativeElement) {
            this.signaturePad = new SignaturePad(this.signaturePadCanvas.nativeElement, {
                backgroundColor: 'rgb(255, 255, 255)',
                penColor: 'rgb(0, 0, 0)',
            });
        }
    }

    showUploadDialog() {
        this.uploadDialogVisible = true;
        this.selectedFile = null;
        // Initialize signature pad when dialog opens
        setTimeout(() => {
            this.initializeSignaturePad();
        }, 100);
    }

    onFileSelected(event: Event) {
        const input = event.target as HTMLInputElement;
        if (input.files && input.files.length > 0) {
            const file = input.files[0];

            // Validate file type
            if (!file.type.startsWith('image/')) {
                this.#messageService.add({
                    severity: 'error',
                    summary: 'Invalid File',
                    detail: 'Please select an image file (PNG or JPG)',
                });
                return;
            }

            // Validate file size (5MB)
            if (file.size > 5 * 1024 * 1024) {
                this.#messageService.add({
                    severity: 'error',
                    summary: 'File Too Large',
                    detail: 'File size must not exceed 5MB',
                });
                return;
            }

            this.selectedFile = file;
        }
    }

    clearSignaturePad() {
        if (this.signaturePad) {
            this.signaturePad.clear();
        }
    }

    isSignaturePadEmpty(): boolean {
        return !this.signaturePad || this.signaturePad.isEmpty();
    }

    async uploadSignature() {
        const user = await firstValueFrom(this.user$);
        if (!user) return;

        let fileToUpload: File;

        // If user drew a signature, convert it to a file
        if (!this.selectedFile && !this.isSignaturePadEmpty() && this.signaturePad) {
            const dataUrl = this.signaturePad.toDataURL('image/png');
            const blob = this.dataURLtoBlob(dataUrl);
            fileToUpload = new File([blob], `signature-v${Date.now()}.png`, { type: 'image/png' });
        } else if (this.selectedFile) {
            fileToUpload = this.selectedFile;
        } else {
            this.#messageService.add({
                severity: 'error',
                summary: 'No Signature',
                detail: 'Please either upload an image or draw a signature',
            });
            return;
        }

        this.uploading = true;

        try {
            await firstValueFrom(this.#signatureService.createOrUpdateSignature(user.id, fileToUpload));

            this.#messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: this.signature ? 'Signature updated successfully' : 'Signature created successfully',
            });

            this.uploadDialogVisible = false;
            this.selectedFile = null;
            this.clearSignaturePad();
            await this.loadSignature();
        } catch (error: unknown) {
            const errorMessage = error && typeof error === 'object' && 'error' in error
                ? (error as any).error?.message
                : 'Failed to upload signature';
            this.#messageService.add({
                severity: 'error',
                summary: 'Upload Failed',
                detail: errorMessage,
            });
        } finally {
            this.uploading = false;
        }
    }

    async deleteSignature() {
        const user = await firstValueFrom(this.user$);
        if (!user) return;

        this.#confirmationService.confirm({
            header: 'Delete Signature',
            message: 'Are you sure you want to delete your signature? This action cannot be undone.',
            icon: 'pi pi-exclamation-triangle',
            acceptIcon: 'pi pi-trash',
            rejectIcon: 'pi pi-times',
            acceptLabel: 'Delete',
            rejectLabel: 'Cancel',
            acceptButtonStyleClass: 'p-button-danger',
            rejectButtonStyleClass: 'p-button-outlined',
            accept: async () => {
                try {
                    await firstValueFrom(this.#signatureService.deleteSignature(user.id));

                    this.#messageService.add({
                        severity: 'success',
                        summary: 'Success',
                        detail: 'Signature deleted successfully',
                    });

                    await this.loadSignature();
                } catch (error: unknown) {
                    const errorMessage = error && typeof error === 'object' && 'error' in error
                        ? (error as any).error?.message
                        : 'Failed to delete signature';
                    this.#messageService.add({
                        severity: 'error',
                        summary: 'Delete Failed',
                        detail: errorMessage,
                    });
                }
            },
        });
    }

    private async loadSignature() {
        const user = await firstValueFrom(this.user$);
        if (!user) return;

        this.loading = true;
        try {
            const response = await firstValueFrom(this.#signatureService.getUserSignature(user.id));
            this.signature = response.data;
        } catch {
            this.#messageService.add({
                severity: 'error',
                summary: 'Load Failed',
                detail: 'Failed to load signature',
            });
        } finally {
            this.loading = false;
        }
    }

    private dataURLtoBlob(dataURL: string): Blob {
        // Validate data URL format
        if (!dataURL.startsWith('data:')) {
            throw new Error('Invalid data URL: must start with "data:"');
        }

        // Convert data URL to blob without using fetch() to avoid CSP violations
        const parts = dataURL.split(',');
        if (parts.length !== 2) {
            throw new Error('Invalid data URL format: missing comma separator');
        }

        const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
    }
}
