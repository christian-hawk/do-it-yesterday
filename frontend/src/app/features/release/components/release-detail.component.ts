import { Component, inject, OnInit, OnDestroy, ViewChildren, QueryList, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from '@environments/environment';
import { HeaderComponent } from '@/app/shared/components';
import { CanAccessDirective, CannotAccessDirective } from '@/app/shared/directives/can-access.directive';
import { MultiSelectModule } from 'primeng/multiselect';
import { DropdownModule } from 'primeng/dropdown';
import { TabViewModule } from 'primeng/tabview';
import { ProgressBarModule } from 'primeng/progressbar';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { DialogService as PrimeDialogService } from 'primeng/dynamicdialog';
import { DialogService } from '@/app/core/services/dialog.service';
import { ValidationDisplayComponent } from '@/app/shared/components/validation-display/validation-display.component';
import { ValidationBadgeComponent } from '@/app/shared/components/validation-badge/validation-badge.component';
import { PROCESSING_TIMEOUT_MS, STUCK_JOB_WARNING_MS } from '@/app/core/constants/app.constants';
import { ValidationService } from '@/app/shared/services/validation.service';
import { ValidationIssue, ValidationSummary } from '@/app/shared/interfaces/validation.interface';
import { DynamicTestRequestDialogComponent } from '@/app/shared/components/dialogs/dynamic-test-request-dialog.component';
import { PackagingInspectionDialogComponent } from '@/app/shared/components/dialogs/packaging-inspection-dialog.component';
import { GenerateSampleRequestDialogComponent } from '@/app/shared/components/dialogs/generate-sample-request-dialog.component';
import { MLJobStatusService } from '@/app/core/services/ml-job-status.service';
import { MessageService } from 'primeng/api';
import { UserRole } from '@qc/shared/enums';

interface DocumentDetail {
    id: string;
    type: string;
    filename: string;
    storageUri?: string;
    displayStatus?: string;
    isProcessing?: boolean;
    confidence?: number | null; // Document-level confidence (0-1 scale, average of all field confidences)
    parsedFields?: any[];
    tables?: any[];
    parseStatus?: string;
    updatedAt?: string | Date; // When document was last updated
    createdAt?: string | Date; // When document was created
    uploadedAt?: string | Date;
    // If this document was replaced by another, this is the ID of the replacement
    replacedById?: string | null;
    // Previous versions of this document (documents that were replaced by this one)
    replacedDocuments?: Array<{
        id: string;
        type: string;
        filename: string;
        createdAt: string | Date;
        fields: Record<string, any>;
        tables?: any[];
    }>;
}

interface ProvisionFieldConfig {
    label: string;
    fieldKey: string;
    provisionField?: boolean;
    noFileUpload?: boolean;
    multipleImages?: boolean;
    acceptedFileTypes?: string;
    inputField?: boolean;
    inputType?: 'text' | 'textarea';
}

interface Product {
    id: string;
    productName: string;
    clientProductNumber?: string;
    size?: string;
    dosageForm?: string;
    din?: string;
    npn?: string;
    activeIngredients?: string;
    dosageStrength?: string;
}

interface ShipmentDetail {
    id: string;
    customer?: string | null;
    customerName?: string | null;
    assigneeName?: string | null;
    assigneeTitle?: string | null;
    shipmentRef?: string | null;
    projectStatus?: string | null;
    warehouse?: string | null;
    receivingNumber?: string | null;
    regulatoryScope?: string | null;
    lotNumbers?: string[];
    productId?: string | null;
    product?: Product | null;
    documents?: DocumentDetail[];
    createdAt?: string | Date;
    updatedAt?: string | Date;
    assignees?: { userId: string; role: string; email?: string }[];
    predictedReleaseNoLab?: string | Date | null;
    predictedReleaseWithLab?: string | Date | null;
    releaseDate?: string | Date | null;
}

@Component({
    selector: 'qc-release-detail',
    standalone: true,
    imports: [CommonModule, FormsModule, HeaderComponent, CanAccessDirective, CannotAccessDirective, MultiSelectModule, DropdownModule, TabViewModule, ProgressBarModule, BadgeModule, ButtonModule, ToastModule, TooltipModule, ValidationDisplayComponent, ValidationBadgeComponent],
    providers: [PrimeDialogService, MessageService],
    template: `
        <p-toast></p-toast>
        <qc-header title="Disposition {{ shipment?.shipmentRef || shipment?.id?.slice(0,8) || '' }}"></qc-header>
        <div class="p-10">
            <ng-container *ngIf="shipment as s">
                <!-- Progress Bar -->
                <div class="mb-6 border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                    <div class="flex items-center justify-between mb-3">
                        <h3 class="text-lg font-semibold">Overall Progress</h3>
                        <span class="text-2xl font-bold text-lime-600">{{ getProgressPercent() }}%</span>
                    </div>
                    <p-progressBar [value]="getProgressPercent()" [showValue]="false"></p-progressBar>
                </div>

                <!-- Tabbed Interface -->
                <p-tabView [(activeIndex)]="activeTabIndex">
                    <!-- Tab 1: Overview -->
                    <p-tabPanel header="Overview">
                        <div class="space-y-4">
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm mb-1">Customer</label>
                                    <input class="border rounded px-3 py-2 w-full opacity-70" [disabled]="true" [ngModel]="s.customerName" />
                                </div>

                                <div>
                                    <label class="block text-sm mb-1">Status</label>
                                    <p-dropdown
                                        [options]="projectStatusOptions"
                                        [(ngModel)]="s.projectStatus"
                                        placeholder="Select status"
                                        styleClass="w-full"
                                        appendTo="body"
                                    />
                                </div>
                            </div>
                            <!-- Project Timeline -->
                            <h3 class="text-lg font-semibold mt-6 mb-4">Project Timeline</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm mb-1">Start Date</label>
                                    <input class="border rounded px-3 py-2 w-full opacity-70 bg-gray-50" [disabled]="true" [value]="s.createdAt | date:'mediumDate'" />
                                </div>
                                <div>
                                    <label class="block text-sm mb-1">Predicted Release (No Lab Testing)</label>
                                    <input type="date" class="border rounded px-3 py-2 w-full"
                                        [ngClass]="{'border-red-500 text-red-600': isOverdue(s.predictedReleaseNoLab)}"
                                        [ngModel]="s.predictedReleaseNoLab | date:'yyyy-MM-dd'"
                                        (ngModelChange)="s.predictedReleaseNoLab = $event" />
                                    <small *ngIf="isOverdue(s.predictedReleaseNoLab)" class="text-red-500 text-xs mt-1 block">Overdue</small>
                                </div>
                                <div>
                                    <label class="block text-sm mb-1">Predicted Release (With Lab Testing)</label>
                                    <input type="date" class="border rounded px-3 py-2 w-full"
                                        [ngClass]="{'border-red-500 text-red-600': isOverdue(s.predictedReleaseWithLab)}"
                                        [ngModel]="s.predictedReleaseWithLab | date:'yyyy-MM-dd'"
                                        (ngModelChange)="s.predictedReleaseWithLab = $event" />
                                    <small *ngIf="isOverdue(s.predictedReleaseWithLab)" class="text-red-500 text-xs mt-1 block">Overdue</small>
                                </div>
                                <div>
                                    <label class="block text-sm mb-1">Release Date</label>
                                    <input type="date" class="border rounded px-3 py-2 w-full"
                                        [ngModel]="s.releaseDate | date:'yyyy-MM-dd'"
                                        (ngModelChange)="s.releaseDate = $event" />
                                </div>
                            </div>
                            <div class="mt-4" *canAccess="'update'" canAccessSubject="'shipments'">
                                <button class="bg-lime-600 text-white px-4 py-2 rounded" (click)="save()">Save</button>
                            </div>
                        </div>

                        <!-- Assign Quality Control Officers/Auditors -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-2">Assign Quality Control Officers/Auditors</h3>
                            <div class="flex gap-3 items-center" *canAccess="'update'" canAccessSubject="'shipments'">
                                <p-multiSelect class="w-full" [options]="assigneeOptions" optionLabel="label" optionValue="value" [(ngModel)]="assignees" name="assignees" placeholder="Select users" appendTo="body" display="chip"></p-multiSelect>
                                <button class="bg-neutral-800 text-white px-3 py-2 rounded" (click)="addAssigneeMulti()">Add</button>
                            </div>
                            <div class="mt-3 flex flex-wrap gap-2" *ngIf="s.assignees?.length">
                                <div *ngFor="let a of s.assignees" class="flex items-center gap-2 px-3 py-2 border-1 border-neutral-150 rounded-full bg-neutral-50">
                                    <span class="text-sm font-medium">{{ a.email || a.userId }}</span>
                                    <span class="text-xs px-2 py-0.5 rounded-full bg-neutral-200">{{ a.role }}</span>
                                    <button class="bg-red-600 text-white text-xs px-2 py-1 rounded" (click)="removeAssignee(a.userId, a.role)" *canAccess="'update'" canAccessSubject="'shipments'">Remove</button>
                                </div>
                            </div>
                        </div>

                        <!-- Step 1: Upload COA or Receiving Report -->
                        <div class="border-1 rounded-lg overflow-hidden shadow-qc p-6"
                             [ngClass]="{
                                'border-amber-300 bg-amber-50': !hasReceivingReport(),
                                'border-green-300 bg-green-50': hasReceivingReport() && isReceivingReportValidated(),
                                'border-blue-300 bg-blue-50': hasReceivingReport() && !isReceivingReportValidated()
                             }">
                            <div class="flex items-start gap-3 mb-4">
                                <div class="text-2xl">
                                    {{ !hasReceivingReport() ? '📋' : (isReceivingReportValidated() ? '✅' : '⏳') }}
                                </div>
                                <div class="flex-1">
                                    <div class="flex items-center justify-between mb-1">
                                        <h3 class="text-lg font-semibold">
                                            Step 1: Upload COA or Receiving Report
                                            <span *ngIf="!isReceivingReportValidated()" class="text-xs px-2 py-1 rounded-full bg-red-100 text-red-700 ml-2">REQUIRED FIRST</span>
                                            <span *ngIf="isReceivingReportValidated()" class="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 ml-2">✓ COMPLETED</span>
                                        </h3>
                                        <button *ngIf="hasReceivingReport() && getReceivingReportDocId() && getReceivingReportStatus() !== 'Failed' && (getReceivingReportStatus() === 'Parsed' || getReceivingReportStatus() === 'Completed' || getReceivingReportStatus() === 'Reviewed')"
                                                class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700 transition-colors"
                                                (click)="goToReviewTab()">
                                            Review Parsed Data
                                        </button>
                                    </div>
                                    <p class="text-sm" [ngClass]="{
                                        'text-amber-800': !hasReceivingReport(),
                                        'text-green-800': hasReceivingReport() && isReceivingReportValidated(),
                                        'text-blue-800': hasReceivingReport() && !isReceivingReportValidated()
                                    }">
                                        {{ getReceivingReportStatusMessage() }}
                                    </p>
                                </div>
                            </div>

                            <!-- Upload form (only show if not uploaded yet) -->
                            <div *ngIf="!hasReceivingReport()" class="space-y-3">
                                <div class="flex gap-3 items-center">
                                    <label class="text-sm font-medium w-32">Document Type</label>
                                    <select class="border rounded px-2 py-1 flex-1" [(ngModel)]="firstDocumentType">
                                        <option value="CertificateOfAnalysis">Certificate of Analysis</option>
                                        <option value="ReceivingInspectionForm">Receiving Report</option>
                                    </select>
                                </div>
                                <div class="flex gap-3 items-center">
                                    <label class="bg-neutral-800 text-white px-3 py-2 rounded cursor-pointer text-sm">
                                        Choose File
                                        <input type="file" class="hidden" (change)="onReceivingReportFile($event)" accept=".pdf,.jpg,.jpeg,.png" />
                                    </label>
                                    <span class="text-sm text-neutral-700 flex-1">{{ receivingReportFileName || 'No file selected' }}</span>
                                    <button class="bg-lime-600 text-white px-4 py-2 rounded disabled:opacity-50 hover:bg-lime-700 transition-colors text-sm font-medium flex items-center gap-2"
                                            (click)="uploadReceivingReport()"
                                            [disabled]="!pendingReceivingReportFile || isUploadingReceivingReport"
                                            *canAccess="'update'" canAccessSubject="'shipments'">
                                        <i class="pi pi-spin pi-spinner" *ngIf="isUploadingReceivingReport"></i>
                                        {{ isUploadingReceivingReport ? 'Uploading...' : 'Upload' }}
                                    </button>
                                </div>
                                <p class="text-xs text-amber-700">
                                    ℹ️ Upload COA if available. You can upload Receiving Report later in the Documents Provided section below.
                                </p>
                            </div>

                            <!-- Show validation status if uploaded -->
                           <!-- <div *ngIf="hasReceivingReport() && !isReceivingReportValidated()" class="mt-3">
                                <qc-validation-display [shipmentId]="s.id" [documentId]="getReceivingReportDocId()"></qc-validation-display>
                            </div> -->

                            <!-- Show success message if validated -->
                            <div *ngIf="isReceivingReportValidated()" class="mt-3 p-3 bg-green-100 border border-green-300 rounded-lg">
                                <p class="text-sm text-green-800 font-medium">
                                    ✓ Document processed successfully!
                                </p>
                            </div>
                        </div>

                        <!-- Step 2: Link Product (only show after Step 1 is complete) -->
                        <div *ngIf="isReceivingReportValidated()" class="border-1 rounded-lg overflow-hidden shadow-qc p-6"
                             [ngClass]="{
                                'border-amber-300 bg-amber-50': !shipment.productId,
                                'border-green-300 bg-green-50': shipment.productId
                             }">
                            <div class="flex items-start gap-3 mb-4">
                                <div class="text-2xl">
                                    {{ !shipment.productId ? '🔗' : '✅' }}
                                </div>
                                <div class="flex-1">
                                    <h3 class="text-lg font-semibold mb-2">
                                        Step 2: Link Product
                                        <span *ngIf="!shipment.productId" class="text-xs px-2 py-1 rounded-full bg-amber-100 text-amber-700 ml-2">Required</span>
                                        <span *ngIf="shipment.productId" class="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 ml-2">✓ COMPLETED</span>
                                    </h3>
                                    <p class="text-sm mb-3" [ngClass]="shipment.productId ? 'text-green-800' : 'text-amber-800'">
                                        {{ shipment.productId ? 'Product linked successfully.' : 'Product will be automatically linked when the COA is validated.' }}
                                    </p>
                                    <div *ngIf="shipment?.product" class="p-3 bg-white border border-neutral-200 rounded-lg">
                                        <p class="text-sm font-medium">{{ shipment.product?.productName }}{{ shipment.product?.size ? ' - ' + shipment.product?.size : '' }}</p>
                                        <p class="text-xs text-neutral-600">DIN/NPN: {{ shipment.product?.din || shipment.product?.npn || 'N/A' }}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Step 3: Generate Forms (only show after product is linked) -->
                        <div *ngIf="shipment?.productId" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <div class="flex items-start gap-3 mb-4">
                                <div class="text-2xl">📝</div>
                                <div class="flex-1">
                                    <h3 class="text-lg font-semibold mb-2">Step 3: Generate Forms</h3>
                                    <p class="text-sm text-neutral-600 mb-4">Generate required forms for sample requests and test reports.</p>
                                </div>
                            </div>

                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <!-- Generate Sample Request -->
                                <div class="border-1 border-neutral-200 rounded-lg p-4 flex flex-col">
                                    <div class="flex-1 mb-3">
                                        <h4 class="font-semibold mb-1">Sample Request Form</h4>
                                        <p class="text-xs text-neutral-600">{{ sampleRequestPdfExists ? 'Download already generated PDF' : 'Generate PDF sample request for products' }}</p>
                                    </div>
                                    <p-button
                                        *ngIf="!sampleRequestPdfExists"
                                        label="Generate"
                                        icon="pi pi-file-pdf"
                                        (click)="generateSampleRequestPDF()"
                                        severity="success"
                                        [loading]="generatingSampleRequest || checkingSampleRequestPdf"
                                        styleClass="w-full"
                                    />
                                    <p-button
                                        *ngIf="sampleRequestPdfExists"
                                        label="Download"
                                        icon="pi pi-download"
                                        (click)="downloadSampleRequestPdf()"
                                        severity="success"
                                        styleClass="w-full"
                                    />
                                </div>

                                <!-- Generate Test Request -->
                                <div class="border-1 border-neutral-200 rounded-lg p-4 flex flex-col" *canAccess="'read'" canAccessSubject="'products'">
                                    <div class="flex-1 mb-3">
                                        <h4 class="font-semibold mb-1">Test Request Form</h4>
                                        <p class="text-xs text-neutral-600">{{ testRequestPdfExists ? 'Download already generated PDF' : 'Generate PDF test request for lab testing' }}</p>
                                    </div>
                                    <p-button
                                        *ngIf="!testRequestPdfExists"
                                        label="Generate"
                                        icon="pi pi-file-pdf"
                                        severity="secondary"
                                        (click)="openGenerateTestRequestDialog()"
                                        [loading]="generatingTestRequest || checkingTestRequestPdf"
                                        styleClass="w-full"
                                    />
                                    <p-button
                                        *ngIf="testRequestPdfExists"
                                        label="Download"
                                        icon="pi pi-download"
                                        (click)="downloadTestRequestPdf()"
                                        severity="secondary"
                                        [outlined]="true"
                                        styleClass="w-full"
                                    />
                                </div>

                                <!-- Generate Packaging Inspection Report -->
                                <div class="border-1 border-neutral-200 rounded-lg p-4 flex flex-col" *canAccess="'read'" canAccessSubject="'products'">
                                    <div class="flex-1 mb-3">
                                        <h4 class="font-semibold mb-1">Packaging Inspection Report</h4>
                                        <p class="text-xs text-neutral-600 mb-2">Generate PDF packaging inspection report (upload documents or enter details manually)</p>
                                    </div>
                                    <p-button
                                        *ngIf="!packagingInspectionPdfExists"
                                        label="Generate"
                                        icon="pi pi-file-pdf"
                                        severity="info"
                                        (click)="openPackagingInspectionDialog()"
                                        [loading]="generatingPackagingInspection || checkingPackagingInspectionPdf"
                                        styleClass="w-full"
                                    />
                                    <p-button
                                        *ngIf="packagingInspectionPdfExists"
                                        label="Download"
                                        icon="pi pi-download"
                                        (click)="downloadPackagingInspectionPdf()"
                                        severity="info"
                                        [loading]="generatingPackagingInspection"
                                        styleClass="w-full"
                                    />
                                </div>
                            </div>
                        </div>

                        <!-- Step 4: Fill Overview Form & Upload Documents -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <div class="flex items-start gap-3 mb-4">
                                <div class="text-2xl">📄</div>
                                <div class="flex-1">
                                    <h3 class="text-lg font-semibold mb-2">Step 4: Fill Overview Form & Upload Additional Documents</h3>
                                    <p class="text-sm text-neutral-600 mb-4">Complete the disposition details and upload any remaining required documents.</p>

                                    <!-- Export Overview PDF Button -->
                                    <div class="border-1 border-neutral-200 rounded-lg p-4 bg-neutral-25">
                                        <div class="flex items-center justify-between">
                                            <div class="flex-1">
                                                <h4 class="font-semibold mb-1">Export Overview Summary PDF</h4>
                                                <p class="text-xs text-neutral-600 mb-2">Export all overview fields and their values as a PDF document.</p>

                                                <!-- Requirements List -->
                                                <div class="space-y-1 mb-3">
                                                    <div class="flex items-center gap-2 text-xs">
                                                        <span [ngClass]="isReceivingReportValidated() ? 'text-green-600' : 'text-amber-600'">
                                                            {{ isReceivingReportValidated() ? '✓' : '○' }}
                                                        </span>
                                                        <span [ngClass]="isReceivingReportValidated() ? 'text-green-700' : 'text-amber-700'">
                                                            Step 1: First document uploaded and validated
                                                        </span>
                                                    </div>
                                                    <div class="flex items-center gap-2 text-xs">
                                                        <span [ngClass]="shipment.productId ? 'text-green-600' : 'text-amber-600'">
                                                            {{ shipment.productId ? '✓' : '○' }}
                                                        </span>
                                                        <span [ngClass]="shipment.productId ? 'text-green-700' : 'text-amber-700'">
                                                            Step 2: Product linked to shipment
                                                        </span>
                                                    </div>
                                                    <div class="flex items-center gap-2 text-xs">
                                                        <span [ngClass]="hasRequiredDocumentsProvided() ? 'text-green-600' : 'text-amber-600'">
                                                            {{ hasRequiredDocumentsProvided() ? '✓' : '○' }}
                                                        </span>
                                                        <span [ngClass]="hasRequiredDocumentsProvided() ? 'text-green-700' : 'text-amber-700'">
                                                            Required docs provided (Receiving Report, COA, Batch Certificate)
                                                        </span>
                                                    </div>
                                                    <div class="flex items-center gap-2 text-xs">
                                                        <span [ngClass]="getDispositionInconsistencies().length === 0 ? 'text-green-600' : 'text-amber-600'">
                                                            {{ getDispositionInconsistencies().length === 0 ? '✓' : '○' }}
                                                        </span>
                                                        <span [ngClass]="getDispositionInconsistencies().length === 0 ? 'text-green-700' : 'text-amber-700'">
                                                            No disposition checklist inconsistencies
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="flex gap-2">
                                                <p-button
                                                    label="Export PDF"
                                                    icon="pi pi-file-pdf"
                                                    (click)="exportOverviewPDF()"
                                                    severity="success"
                                                    [loading]="isExportingOverview"
                                                    [disabled]="!canExportOverviewPDF()"
                                                />
                                                <p-button
                                                    label="Download Files"
                                                    icon="pi pi-download"
                                                    (click)="downloadAllDocuments()"
                                                    severity="info"
                                                    [loading]="isDownloadingAll"
                                                    [disabled]="!shipment?.documents?.length"
                                                />
                                            </div>
                                        </div>
                                        <p *ngIf="!canExportOverviewPDF()" class="text-xs text-amber-700 mt-2">
                                            Complete the requirements above to enable PDF export.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>


                         <!-- Quality Control Officer Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Quality Control Officer (QCO) Review</h3>
                            <div class="space-y-3">
                                <div *ngFor="let field of qcoReviewFields" class="flex items-start py-2 border-b border-neutral-100 last:border-b-0">
                                    <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-1">{{ field.label }}:</label>
                                    <span class="text-sm text-neutral-900 flex-1">{{ getFieldValue(field) || '—' }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Documents Provided Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <div class="flex items-center justify-between mb-4">
                                <h3 class="text-lg font-semibold">Documents Provided - Available and Acceptable (Attach to Disposition)</h3>
                                <!-- Auto-save status indicator -->
                                <div class="flex items-center gap-3">
                                    <span *ngIf="provisionSaveStatus === 'saving'" class="text-xs text-blue-600 flex items-center gap-1">
                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                        Saving...
                                    </span>
                                    <span *ngIf="provisionSaveStatus === 'saved'" class="text-xs text-green-600 flex items-center gap-1">
                                        <i class="pi pi-check" style="font-size: 0.75rem;"></i>
                                        Saved
                                    </span>
                                    <span *ngIf="provisionSaveStatus === 'error'" class="text-xs text-red-600 flex items-center gap-1">
                                        <i class="pi pi-times" style="font-size: 0.75rem;"></i>
                                        Error saving
                                    </span>
                                </div>
                            </div>
                            <div class="space-y-3">
                                <div *ngFor="let field of documentsProvidedFields" class="py-2 border-b border-neutral-100 last:border-b-0"
                                     [hidden]="shouldHideDocumentField(field)">
                                    <!-- Provision Field with Dropdown and Optional Upload -->
                                    <div *ngIf="field.provisionField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-2">{{ field.label }}:</label>
                                        <div class="flex-1 flex items-center gap-3 flex-wrap">
                                            <!-- Editable dropdown for users with update permission -->
                                            <select class="border rounded px-3 py-2 text-sm"
                                                    [(ngModel)]="documentProvision[field.fieldKey]"
                                                    (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                    *canAccess="'update'" canAccessSubject="'shipments'">
                                                <option value="Yes">Yes</option>
                                                <option value="No">No</option>
                                                <option value="N/A">N/A</option>
                                            </select>
                                            <!-- Read-only display for users without update permission -->
                                            <span class="text-sm text-neutral-900" *cannotAccess="'update'" cannotAccessSubject="'shipments'">
                                                {{ documentProvision[field.fieldKey] || 'N/A' }}
                                            </span>
                                            
                                            <!-- File Upload Section (inline to the right) -->
                                            <div *ngIf="documentProvision[field.fieldKey] === 'Yes' && !field.noFileUpload && !(field.fieldKey === 'fabCoaStatus' && !hasReceivingReport())" class="flex gap-2">
                                                <!-- Show uploading status -->
                                                <ng-container *ngIf="isProvisionDocumentUploading(field.fieldKey)">
                                                    <span class="text-xs text-blue-600 flex items-center gap-1">
                                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                                        Uploading...
                                                    </span>
                                                </ng-container>

                                                <!-- Multiple document support for testing category fields -->
                                                <ng-container *ngIf="supportsMultipleDocuments(field.fieldKey)">
                                                    <div class="flex flex-col gap-2 w-full">
                                                        <!-- List all uploaded documents -->
                                                        <div *ngFor="let doc of getProvisionDocumentsByCategory(field.fieldKey)" 
                                                             class="flex items-center gap-2 p-2 bg-gray-50 rounded border border-gray-200">
                                                            <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer flex-1 truncate"
                                                               (click)="downloadDocument(doc.id)"
                                                               [title]="doc.filename">
                                                                {{ doc.filename }}
                                                            </a>
                                                            <span class="text-xs px-2 py-1.5 rounded whitespace-nowrap"
                                                                  [ngClass]="{
                                                                      'bg-blue-100 text-blue-700': doc.parseStatus === 'Processing' || doc.parseStatus === 'Parsing',
                                                                      'bg-green-100 text-green-700': doc.parseStatus === 'Completed',
                                                                      'bg-yellow-100 text-yellow-700': doc.parseStatus === 'Pending'
                                                                  }">
                                                                {{ doc.parseStatus }}
                                                            </span>
                                                            <button *ngIf="doc.parseStatus === 'Parsed'"
                                                                    class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700 whitespace-nowrap"
                                                                    (click)="goToReviewTabForDocument(doc.id)">
                                                                Check Result
                                                            </button>
                                                            <button *canAccess="'update'" canAccessSubject="'shipments'"
                                                                    class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700 whitespace-nowrap"
                                                                    (click)="removeDocumentById(doc.id)">
                                                                Remove
                                                            </button>
                                                        </div>

                                                        <!-- Always show upload button for multi-document fields -->
                                                        <div class="flex items-center gap-2 p-2" *canAccess="'update'" canAccessSubject="'shipments'">
                                                            <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700">
                                                                Choose File
                                                                <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                            </label>
                                                            <span *ngIf="pendingProvisionFiles[field.fieldKey]" class="text-xs text-neutral-600 flex-1 truncate">{{ pendingProvisionFiles[field.fieldKey]?.name }}</span>
                                                            <button *ngIf="pendingProvisionFiles[field.fieldKey]"
                                                                    class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs hover:bg-lime-700 whitespace-nowrap"
                                                                    (click)="uploadProvisionDocument(field.fieldKey)"
                                                                    [disabled]="isProvisionDocumentUploading(field.fieldKey)">
                                                                <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </ng-container>

                                                <!-- Single document support for non-testing-category fields -->
                                                <ng-container *ngIf="!supportsMultipleDocuments(field.fieldKey)">
                                                    <ng-container *ngIf="!isProvisionDocumentUploading(field.fieldKey) && getProvisionDocumentUrl(field.fieldKey); else noFileUploadedDocs">
                                                        <a class="text-xs text-blue-600 hover:text-blue-800 underline max-w-[180px] truncate cursor-pointer"
                                                           (click)="downloadProvisionDocument(field.fieldKey)">
                                                            {{ getProvisionDocumentFilename(field.fieldKey) }}
                                                        </a>
                                                        <span class="text-xs px-2 py-1.5 rounded"
                                                              [ngClass]="{
                                                                  'bg-blue-100 text-blue-700': getProvisionDocumentStatus(field.fieldKey) === 'Processing',
                                                                  'bg-green-100 text-green-700': getProvisionDocumentStatus(field.fieldKey) === 'Completed',
                                                                  'bg-yellow-100 text-yellow-700': getProvisionDocumentStatus(field.fieldKey) === 'Pending'
                                                              }">
                                                            {{ getProvisionDocumentStatus(field.fieldKey) }}
                                                        </span>
                                                        <button *ngIf="canViewProvisionDocument(field.fieldKey)"
                                                                class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700"
                                                                (click)="goToReviewTabForProvisionDoc(field.fieldKey)">
                                                            Check Result
                                                        </button>
                                                        <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700" *canAccess="'update'" canAccessSubject="'shipments'">
                                                            Replace
                                                            <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                        </label>
                                                        <button *canAccess="'update'" canAccessSubject="'shipments'"
                                                                class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700"
                                                                (click)="removeProvisionDocument(field.fieldKey)">
                                                            Remove
                                                        </button>
                                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                                            <button *ngIf="pendingProvisionFiles[field.fieldKey]"
                                                                    class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs hover:bg-lime-700"
                                                                    (click)="uploadProvisionDocument(field.fieldKey)"
                                                                    [disabled]="isProvisionDocumentUploading(field.fieldKey)">
                                                                <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                            </button>
                                                        </ng-container>
                                                    </ng-container>
                                                </ng-container>
                                                <!-- No file uploaded yet -->
                                                <ng-template #noFileUploadedDocs>
                                                    <ng-container *ngIf="!isProvisionDocumentUploading(field.fieldKey)">
                                                        <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700" *canAccess="'update'" canAccessSubject="'shipments'">
                                                            Choose File
                                                            <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                        </label>
                                                        <span class="text-xs text-neutral-600 max-w-[120px] truncate">{{ pendingProvisionFiles[field.fieldKey]?.name || 'No file' }}</span>
                                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                                            <button class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs disabled:opacity-50 hover:bg-lime-700"
                                                                    (click)="uploadProvisionDocument(field.fieldKey)"
                                                                    [disabled]="!pendingProvisionFiles[field.fieldKey] || isProvisionDocumentUploading(field.fieldKey)">
                                                                <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                            </button>
                                                        </ng-container>
                                                    </ng-container>
                                                </ng-template>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Input Field (Text or Textarea) -->
                                    <div *ngIf="field.inputField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-2">{{ field.label }}:</label>
                                        <!-- Editable inputs for users with update permission -->
                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                            <input *ngIf="field.inputType === 'text'"
                                                   type="text"
                                                   class="border rounded px-3 py-2 text-sm w-[25%]"
                                                   [(ngModel)]="documentProvision[field.fieldKey]"
                                                   (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                   placeholder="N/A" />
                                            <textarea *ngIf="field.inputType === 'textarea'"
                                                      class="border rounded px-3 py-2 text-sm w-[25%]"
                                                      rows="3"
                                                      [(ngModel)]="documentProvision[field.fieldKey]"
                                                      (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                      placeholder="N/A"></textarea>
                                        </ng-container>
                                        <!-- Read-only display for users without update permission -->
                                        <ng-container *cannotAccess="'update'" cannotAccessSubject="'shipments'">
                                            <span class="text-sm text-neutral-900 w-[25%]" [class.whitespace-pre-wrap]="field.inputType === 'textarea'">
                                                {{ documentProvision[field.fieldKey] || 'N/A' }}
                                            </span>
                                        </ng-container>
                                    </div>

                                    <!-- Regular Field (Static or Read-only) -->
                                    <div *ngIf="!field.provisionField && !field.inputField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-1">{{ field.label }}:</label>
                                        <span class="text-sm text-neutral-900 flex-1">{{ getFieldValueForSection(field) }}</span>
                                    </div>
                                </div>

                                <!-- Fabricator Deviations (Dynamic Repeatable) -->
                                <div class="py-3 border-b border-neutral-100">
                                    <div class="flex items-center justify-between mb-3">
                                        <label class="text-sm font-semibold text-neutral-800">Fabricator Deviations</label>
                                        <button class="text-xs px-3 py-1.5 rounded bg-neutral-800 text-white hover:bg-neutral-700"
                                                (click)="addDeviationEntry('fabricatorDeviations')"
                                                *canAccess="'update'" canAccessSubject="'shipments'">
                                            <i class="pi pi-plus mr-1"></i> Add Fabricator Deviation
                                        </button>
                                    </div>
                                    <div *ngIf="!documentProvision.fabricatorDeviations?.length" class="text-xs text-neutral-400 italic mb-2">
                                        No fabricator deviations added
                                    </div>
                                    <div *ngFor="let entry of documentProvision.fabricatorDeviations; let i = index; trackBy: trackDeviationEntry"
                                         class="border border-neutral-200 rounded-lg p-4 mb-3 bg-neutral-50">
                                        <div class="flex items-center justify-between mb-3">
                                            <span class="text-xs font-semibold text-neutral-600">Fabricator Deviation #{{ i + 1 }}</span>
                                            <button class="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200"
                                                    (click)="removeDeviationEntry('fabricatorDeviations', i)"
                                                    *canAccess="'update'" canAccessSubject="'shipments'">
                                                <i class="pi pi-trash mr-1"></i> Remove
                                            </button>
                                        </div>
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label class="text-xs font-medium text-neutral-600 mb-1 block">Deviation #</label>
                                                <input type="text" class="border rounded px-3 py-2 text-sm w-full bg-neutral-100 text-neutral-600"
                                                       [ngModel]="entry.number"
                                                       readonly
                                                       placeholder="Auto-populated from document" />
                                            </div>
                                            <div>
                                                <label class="text-xs font-medium text-neutral-600 mb-1 block">Assessed and Approved?</label>
                                                <select class="border rounded px-3 py-2 text-sm w-full bg-white"
                                                        [(ngModel)]="entry.approved"
                                                        (change)="onDeviationEntryChange()"
                                                        *canAccess="'update'" canAccessSubject="'shipments'">
                                                    <option value="N/A">N/A</option>
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                </select>
                                                <span class="text-sm text-neutral-900" *cannotAccess="'update'" cannotAccessSubject="'shipments'">{{ entry.approved || 'N/A' }}</span>
                                            </div>
                                        </div>
                                        <div *ngIf="entry.approved === 'No'" class="mt-3">
                                            <label class="text-xs font-medium text-neutral-600 mb-1 block">Details (Not Approved)</label>
                                            <textarea class="border rounded px-3 py-2 text-sm w-full bg-white" rows="2"
                                                      [(ngModel)]="entry.details"
                                                      (change)="onDeviationEntryChange()"
                                                      placeholder="Provide details..."
                                                      *canAccess="'update'" canAccessSubject="'shipments'"></textarea>
                                            <span class="text-sm text-neutral-900 whitespace-pre-wrap" *cannotAccess="'update'" cannotAccessSubject="'shipments'">{{ entry.details || 'N/A' }}</span>
                                        </div>
                                        <div class="mt-3">
                                            <label class="text-xs font-medium text-neutral-600 mb-1 block">Document</label>
                                            <div class="flex items-center gap-2 flex-wrap">
                                                <ng-container *ngIf="getDeviationDocument('fabricatorDeviations', i) as doc">
                                                    <a class="text-xs text-blue-600 hover:text-blue-800 underline max-w-[180px] truncate cursor-pointer"
                                                       (click)="downloadDeviationDocument('fabricatorDeviations', i)">
                                                        {{ doc.filename || 'Document' }}
                                                    </a>
                                                    <span class="text-xs px-2 py-0.5 rounded"
                                                          [ngClass]="{'bg-blue-100 text-blue-700': doc.displayStatus === 'Processing', 'bg-green-100 text-green-700': doc.displayStatus === 'Completed', 'bg-yellow-100 text-yellow-700': doc.displayStatus === 'Pending'}">
                                                        {{ doc.displayStatus || 'Uploaded' }}
                                                    </span>
                                                    <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700"
                                                           *canAccess="'update'" canAccessSubject="'shipments'">
                                                        Replace
                                                        <input type="file" class="hidden" (change)="onDeviationFileSelected($event, 'fabricatorDeviations', i)" accept=".pdf,.jpg,.jpeg,.png" />
                                                    </label>
                                                    <button class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700"
                                                            (click)="removeDeviationDocument('fabricatorDeviations', i)"
                                                            *canAccess="'update'" canAccessSubject="'shipments'">Remove</button>
                                                </ng-container>
                                                <ng-container *ngIf="isDeviationDocUploading('fabricatorDeviations', i)">
                                                    <span class="text-xs text-blue-600 flex items-center gap-1">
                                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i> Uploading...
                                                    </span>
                                                </ng-container>
                                                <ng-container *ngIf="!getDeviationDocument('fabricatorDeviations', i) && !isDeviationDocUploading('fabricatorDeviations', i)">
                                                    <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700"
                                                           *canAccess="'update'" canAccessSubject="'shipments'">
                                                        Choose File
                                                        <input type="file" class="hidden" (change)="onDeviationFileSelected($event, 'fabricatorDeviations', i)" accept=".pdf,.jpg,.jpeg,.png" />
                                                    </label>
                                                    <span class="text-xs text-neutral-400">No file</span>
                                                </ng-container>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Fabricator Reworks (Dynamic Repeatable) -->
                                <div class="py-3 border-b border-neutral-100">
                                    <div class="flex items-center justify-between mb-3">
                                        <label class="text-sm font-semibold text-neutral-800">Fabricator Reworks</label>
                                        <button class="text-xs px-3 py-1.5 rounded bg-neutral-800 text-white hover:bg-neutral-700"
                                                (click)="addDeviationEntry('fabricatorReworks')"
                                                *canAccess="'update'" canAccessSubject="'shipments'">
                                            <i class="pi pi-plus mr-1"></i> Add Fabricator Rework
                                        </button>
                                    </div>
                                    <div *ngIf="!documentProvision.fabricatorReworks?.length" class="text-xs text-neutral-400 italic mb-2">
                                        No fabricator reworks added
                                    </div>
                                    <div *ngFor="let entry of documentProvision.fabricatorReworks; let i = index; trackBy: trackDeviationEntry"
                                         class="border border-neutral-200 rounded-lg p-4 mb-3 bg-neutral-50">
                                        <div class="flex items-center justify-between mb-3">
                                            <span class="text-xs font-semibold text-neutral-600">Fabricator Rework #{{ i + 1 }}</span>
                                            <button class="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200"
                                                    (click)="removeDeviationEntry('fabricatorReworks', i)"
                                                    *canAccess="'update'" canAccessSubject="'shipments'">
                                                <i class="pi pi-trash mr-1"></i> Remove
                                            </button>
                                        </div>
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <label class="text-xs font-medium text-neutral-600 mb-1 block">Rework #</label>
                                                <input type="text" class="border rounded px-3 py-2 text-sm w-full bg-neutral-100 text-neutral-600"
                                                       [ngModel]="entry.number"
                                                       readonly
                                                       placeholder="Auto-populated from document" />
                                            </div>
                                            <div>
                                                <label class="text-xs font-medium text-neutral-600 mb-1 block">Assessed and Approved?</label>
                                                <select class="border rounded px-3 py-2 text-sm w-full bg-white"
                                                        [(ngModel)]="entry.approved"
                                                        (change)="onDeviationEntryChange()"
                                                        *canAccess="'update'" canAccessSubject="'shipments'">
                                                    <option value="N/A">N/A</option>
                                                    <option value="Yes">Yes</option>
                                                    <option value="No">No</option>
                                                </select>
                                                <span class="text-sm text-neutral-900" *cannotAccess="'update'" cannotAccessSubject="'shipments'">{{ entry.approved || 'N/A' }}</span>
                                            </div>
                                        </div>
                                        <div *ngIf="entry.approved === 'No'" class="mt-3">
                                            <label class="text-xs font-medium text-neutral-600 mb-1 block">Details (Not Approved)</label>
                                            <textarea class="border rounded px-3 py-2 text-sm w-full bg-white" rows="2"
                                                      [(ngModel)]="entry.details"
                                                      (change)="onDeviationEntryChange()"
                                                      placeholder="Provide details..."
                                                      *canAccess="'update'" canAccessSubject="'shipments'"></textarea>
                                            <span class="text-sm text-neutral-900 whitespace-pre-wrap" *cannotAccess="'update'" cannotAccessSubject="'shipments'">{{ entry.details || 'N/A' }}</span>
                                        </div>
                                        <div class="mt-3">
                                            <label class="text-xs font-medium text-neutral-600 mb-1 block">Document</label>
                                            <div class="flex items-center gap-2 flex-wrap">
                                                <ng-container *ngIf="getDeviationDocument('fabricatorReworks', i) as doc">
                                                    <a class="text-xs text-blue-600 hover:text-blue-800 underline max-w-[180px] truncate cursor-pointer"
                                                       (click)="downloadDeviationDocument('fabricatorReworks', i)">
                                                        {{ doc.filename || 'Document' }}
                                                    </a>
                                                    <span class="text-xs px-2 py-0.5 rounded"
                                                          [ngClass]="{'bg-blue-100 text-blue-700': doc.displayStatus === 'Processing', 'bg-green-100 text-green-700': doc.displayStatus === 'Completed', 'bg-yellow-100 text-yellow-700': doc.displayStatus === 'Pending'}">
                                                        {{ doc.displayStatus || 'Uploaded' }}
                                                    </span>
                                                    <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700"
                                                           *canAccess="'update'" canAccessSubject="'shipments'">
                                                        Replace
                                                        <input type="file" class="hidden" (change)="onDeviationFileSelected($event, 'fabricatorReworks', i)" accept=".pdf,.jpg,.jpeg,.png" />
                                                    </label>
                                                    <button class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700"
                                                            (click)="removeDeviationDocument('fabricatorReworks', i)"
                                                            *canAccess="'update'" canAccessSubject="'shipments'">Remove</button>
                                                </ng-container>
                                                <ng-container *ngIf="isDeviationDocUploading('fabricatorReworks', i)">
                                                    <span class="text-xs text-blue-600 flex items-center gap-1">
                                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i> Uploading...
                                                    </span>
                                                </ng-container>
                                                <ng-container *ngIf="!getDeviationDocument('fabricatorReworks', i) && !isDeviationDocUploading('fabricatorReworks', i)">
                                                    <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700"
                                                           *canAccess="'update'" canAccessSubject="'shipments'">
                                                        Choose File
                                                        <input type="file" class="hidden" (change)="onDeviationFileSelected($event, 'fabricatorReworks', i)" accept=".pdf,.jpg,.jpeg,.png" />
                                                    </label>
                                                    <span class="text-xs text-neutral-400">No file</span>
                                                </ng-container>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Testing Requirements Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Testing Requirements</h3>
                            <div class="space-y-3">
                                <div *ngFor="let field of testingRequirementsFields" class="py-2 border-b border-neutral-100 last:border-b-0">
                                    <!-- Provision Field with Dropdown and Optional Upload -->
                                    <div *ngIf="field.provisionField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-2">{{ field.label }}:</label>
                                        <div class="flex-1 flex gap-3 flex-wrap" [class.items-center]="!field.multipleImages" [class.items-start]="field.multipleImages">
                                            <!-- Editable dropdown for users with update permission -->
                                            <select class="border rounded px-3 py-2 text-sm"
                                                    [(ngModel)]="documentProvision[field.fieldKey]"
                                                    (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                    *canAccess="'update'" canAccessSubject="'shipments'">
                                                <option value="Yes">Yes</option>
                                                <option value="No">No</option>
                                                <option value="N/A">N/A</option>
                                            </select>
                                            <!-- Read-only display for users without update permission -->
                                            <span class="text-sm text-neutral-900" *cannotAccess="'update'" cannotAccessSubject="'shipments'">
                                                {{ documentProvision[field.fieldKey] || 'N/A' }}
                                            </span>

                                            <!-- File Upload Section (inline to the right) -->
                                            <div *ngIf="documentProvision[field.fieldKey] === 'Yes' && !field.noFileUpload" 
                                                 [class]="field.multipleImages ? 'flex-1' : 'flex items-center gap-2'">
                                                <!-- Multi-Image Upload for Packaging Inspection -->
                                                <ng-container *ngIf="field.multipleImages">
                                                    <!-- Upload Button -->
                                                    <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700 inline-block mb-2" *canAccess="'update'" canAccessSubject="'shipments'">
                                                        <i class="pi pi-upload mr-1"></i>
                                                        Select Images
                                                        <input type="file" 
                                                               class="hidden" 
                                                               multiple
                                                               (change)="onMultipleImagesSelected($event, field.fieldKey)" 
                                                               [accept]="field.acceptedFileTypes || 'image/png,image/jpeg,image/jpg'" />
                                                    </label>

                                                    <!-- Unified Images List (Uploading + Uploaded) -->
                                                    <div class="space-y-2">
                                                        <div *ngFor="let image of getAllPackagingInspectionImages(field.fieldKey)" 
                                                             class="flex items-center gap-3 py-2 px-3 bg-neutral-50 rounded border border-neutral-200">
                                                            <!-- Image Name (clickable if completed) -->
                                                            <div class="flex-1 min-w-0">
                                                                <a *ngIf="image.isClickable" 
                                                                   [href]="image.url" 
                                                                   target="_blank"
                                                                   class="text-xs text-blue-600 hover:text-blue-800 underline truncate block">
                                                                    <i class="pi pi-image mr-1"></i>
                                                                    {{ image.name }}
                                                                </a>
                                                                <span *ngIf="!image.isClickable" 
                                                                      class="text-xs text-neutral-700 truncate block">
                                                                    <i class="pi pi-image mr-1"></i>
                                                                    {{ image.name }}
                                                                </span>
                                                            </div>
                                                            
                                                            <!-- Status Badge -->
                                                            <div class="flex items-center gap-2">
                                                                <span class="text-xs px-2 py-1 rounded"
                                                                      [ngClass]="{
                                                                          'bg-gray-100 text-gray-600': image.status === 'Pending',
                                                                          'bg-blue-100 text-blue-700': image.status === 'Uploading' || image.status === 'Processing',
                                                                          'bg-green-100 text-green-700': image.status === 'Complete' || image.status === 'Completed',
                                                                          'bg-red-100 text-red-700': image.status === 'Failed'
                                                                      }">
                                                                    {{ image.status }}
                                                                </span>
                                                            </div>
                                                            
                                                            <!-- Error Message -->
                                                            <span *ngIf="image.error" class="text-xs text-red-600">{{ image.error }}</span>
                                                            
                                                            <!-- Replace Button (only for completed or failed) -->
                                                            <ng-container *ngIf="image.showReplaceButton">
                                                                <button *canAccess="'update'"
                                                                        canAccessSubject="'shipments'"
                                                                        class="text-xs px-3 py-1 rounded bg-neutral-700 text-white hover:bg-neutral-800 transition-colors"
                                                                        (click)="removePackagingInspectionImage(image.id)">
                                                                    Replace
                                                                </button>
                                                            </ng-container>
                                                        </div>
                                                    </div>

                                                    <button *ngIf="field.fieldKey === 'packagingInspectionStatus' && canViewProvisionDocument(field.fieldKey)"
                                                            class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700 transition-colors mt-2"
                                                            (click)="goToReviewTabForProvisionDoc(field.fieldKey)">
                                                        Check Result
                                                    </button>
                                                </ng-container>

                                                <!-- Single File Upload (existing logic for other fields) -->
                                                <ng-container *ngIf="!field.multipleImages">
                                                    <!-- Show uploading status -->
                                                    <ng-container *ngIf="isProvisionDocumentUploading(field.fieldKey)">
                                                        <span class="text-xs text-blue-600 flex items-center gap-1">
                                                            <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                                            Uploading...
                                                        </span>
                                                    </ng-container>

                                                    <!-- Multiple document support for testing category fields -->
                                                    <ng-container *ngIf="supportsMultipleDocuments(field.fieldKey)">
                                                        <div class="flex flex-col gap-2 w-full">
                                                            <!-- List all uploaded documents -->
                                                            <div *ngFor="let doc of getProvisionDocumentsByCategory(field.fieldKey)" 
                                                                 class="flex items-center gap-2 p-2 bg-gray-50 rounded border border-gray-200">
                                                                <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer flex-1 truncate"
                                                                   (click)="downloadDocument(doc.id)"
                                                                   [title]="doc.filename">
                                                                    {{ doc.filename }}
                                                                </a>
                                                                <span class="text-xs px-2 py-1.5 rounded whitespace-nowrap"
                                                                      [ngClass]="{
                                                                          'bg-blue-100 text-blue-700': doc.parseStatus === 'Processing' || doc.parseStatus === 'Parsing',
                                                                          'bg-green-100 text-green-700': doc.parseStatus === 'Completed',
                                                                          'bg-yellow-100 text-yellow-700': doc.parseStatus === 'Pending'
                                                                      }">
                                                                    {{ doc.parseStatus }}
                                                                </span>
                                                                <button *ngIf="doc.parseStatus === 'Parsed'"
                                                                        class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700 whitespace-nowrap"
                                                                        (click)="goToReviewTabForDocument(doc.id)">
                                                                    Check Result
                                                                </button>
                                                                <button *canAccess="'update'" canAccessSubject="'shipments'"
                                                                        class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700 whitespace-nowrap"
                                                                        (click)="removeDocumentById(doc.id)">
                                                                    Remove
                                                                </button>
                                                            </div>

                                                            <!-- Always show upload button for multi-document fields -->
                                                            <div class="flex items-center gap-2 p-2" *canAccess="'update'" canAccessSubject="'shipments'">
                                                                <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700">
                                                                    Choose File
                                                                    <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                                </label>
                                                                <span *ngIf="pendingProvisionFiles[field.fieldKey]" class="text-xs text-neutral-600 flex-1 truncate">{{ pendingProvisionFiles[field.fieldKey]?.name }}</span>
                                                                <button *ngIf="pendingProvisionFiles[field.fieldKey]"
                                                                        class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs hover:bg-lime-700 whitespace-nowrap"
                                                                        (click)="uploadProvisionDocument(field.fieldKey)"
                                                                        [disabled]="isProvisionDocumentUploading(field.fieldKey)">
                                                                    <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                    {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </ng-container>

                                                    <!-- Single document support for non-testing-category fields -->
                                                    <ng-container *ngIf="!supportsMultipleDocuments(field.fieldKey)">
                                                        <ng-container *ngIf="!isProvisionDocumentUploading(field.fieldKey) && getProvisionDocumentUrl(field.fieldKey); else noFileUploadedTesting">
                                                        <a [href]="getProvisionDocumentUrl(field.fieldKey)"
                                                           target="_blank"
                                                           class="text-xs text-blue-600 hover:text-blue-800 underline max-w-[180px] truncate">
                                                            {{ getProvisionDocumentFilename(field.fieldKey) }}
                                                        </a>

                                                        <!-- Show document status badge -->
                                                        <span class="text-xs px-2 py-1.5 rounded"
                                                              [ngClass]="{
                                                                  'bg-blue-100 text-blue-700': getProvisionDocumentStatus(field.fieldKey) === 'Processing',
                                                                  'bg-green-100 text-green-700': getProvisionDocumentStatus(field.fieldKey) === 'Completed',
                                                                  'bg-yellow-100 text-yellow-700': getProvisionDocumentStatus(field.fieldKey) === 'Pending'
                                                              }">
                                                            {{ getProvisionDocumentStatus(field.fieldKey) }}
                                                        </span>

                                                        <button *ngIf="field.fieldKey === 'physicalInspectionChecklistStatus' && canViewProvisionDocument(field.fieldKey)"
                                                                class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700 transition-colors"
                                                                (click)="goToReviewTabForProvisionDoc(field.fieldKey)">
                                                            Check Result
                                                        </button>

                                                        <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700" *canAccess="'update'" canAccessSubject="'shipments'">
                                                            Replace
                                                            <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                        </label>
                                                        
                                                        <button *canAccess="'update'" canAccessSubject="'shipments'"
                                                                class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700"
                                                                (click)="removeProvisionDocument(field.fieldKey)"
                                                                [disabled]="isRemovingProvisionDocument(field.fieldKey)">
                                                            <i class="pi pi-spin pi-spinner" *ngIf="isRemovingProvisionDocument(field.fieldKey)"></i>
                                                            {{ isRemovingProvisionDocument(field.fieldKey) ? 'Removing...' : 'Remove' }}
                                                        </button>
                                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                                            <button *ngIf="pendingProvisionFiles[field.fieldKey]"
                                                                    class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs hover:bg-lime-700"
                                                                    (click)="uploadProvisionDocument(field.fieldKey)"
                                                                    [disabled]="isProvisionDocumentUploading(field.fieldKey)">
                                                                <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                            </button>
                                                        </ng-container>
                                                    </ng-container>

                                                    <!-- No file uploaded yet -->
                                                    <ng-template #noFileUploadedTesting>
                                                        <ng-container *ngIf="!isProvisionDocumentUploading(field.fieldKey)">
                                                            <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700" *canAccess="'update'" canAccessSubject="'shipments'">
                                                                Choose File
                                                                <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                            </label>
                                                            <span class="text-xs text-neutral-600 max-w-[120px] truncate">{{ pendingProvisionFiles[field.fieldKey]?.name || 'No file' }}</span>
                                                            <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                                                <button class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs disabled:opacity-50 hover:bg-lime-700"
                                                                        (click)="uploadProvisionDocument(field.fieldKey)"
                                                                        [disabled]="!pendingProvisionFiles[field.fieldKey] || isProvisionDocumentUploading(field.fieldKey)">
                                                                    <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                    {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                                </button>
                                                            </ng-container>
                                                        </ng-container>
                                                    </ng-template>
                                                    </ng-container>
                                                </ng-container>
                                            </div>
                                        </div>
                                    </div>
                                    <!-- Input Field -->
                                    <div *ngIf="field.inputField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-2">{{ field.label }}:</label>
                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                            <input *ngIf="field.inputType === 'text'"
                                                   type="text"
                                                   class="border rounded px-3 py-2 text-sm w-[25%]"
                                                   [(ngModel)]="documentProvision[field.fieldKey]"
                                                   (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                   placeholder="N/A" />
                                            <textarea *ngIf="field.inputType === 'textarea'"
                                                      class="border rounded px-3 py-2 text-sm w-[25%]"
                                                      rows="3"
                                                      [(ngModel)]="documentProvision[field.fieldKey]"
                                                      (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                      placeholder="N/A"></textarea>
                                        </ng-container>
                                        <span class="text-sm text-neutral-900 w-[25%]" *cannotAccess="'update'" cannotAccessSubject="'shipments'">
                                            {{ documentProvision[field.fieldKey] || 'N/A' }}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Expiry Date Verification Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Expiry Date Verification</h3>
                            <div class="space-y-3">
                                <div *ngFor="let field of expiryDateFields" class="flex items-start py-2 border-b border-neutral-100 last:border-b-0">
                                    <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-1">{{ field.label }}:</label>
                                    <div class="flex items-center gap-2 flex-1">
                                        <span class="text-sm px-2 py-1 rounded" [ngClass]="getExpiryDateFieldColor(field)">{{ getFieldValueForSection(field) }}</span>
                                        <i *ngIf="getExpiryDateValidationIcon(field)" 
                                           [class]="getExpiryDateValidationIcon(field) + ' ' + getExpiryDateFieldColor(field)"
                                           [pTooltip]="getExpiryDateValidationMessage(field)"
                                           tooltipPosition="top"></i>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Disposition Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Disposition</h3>
                            <!-- Lab Deviations (Dynamic Repeatable) -->
                            <div class="mb-4">
                                <div class="flex items-center justify-between mb-3">
                                    <label class="text-sm font-semibold text-neutral-800">Testing Lab Deviations (OOS)</label>
                                    <button class="text-xs px-3 py-1.5 rounded bg-neutral-800 text-white hover:bg-neutral-700"
                                            (click)="addDeviationEntry('labDeviations')"
                                            *canAccess="'update'" canAccessSubject="'shipments'">
                                        <i class="pi pi-plus mr-1"></i> Add Lab Deviation
                                    </button>
                                </div>
                                <div *ngIf="!documentProvision.labDeviations?.length" class="text-xs text-neutral-400 italic mb-2">
                                    No lab deviations added
                                </div>
                                <div *ngFor="let entry of documentProvision.labDeviations; let i = index; trackBy: trackDeviationEntry"
                                     class="border border-neutral-200 rounded-lg p-4 mb-3 bg-neutral-50">
                                    <div class="flex items-center justify-between mb-3">
                                        <span class="text-xs font-semibold text-neutral-600">Lab Deviation #{{ i + 1 }}</span>
                                        <button class="text-xs px-2 py-1 rounded bg-red-100 text-red-700 hover:bg-red-200"
                                                (click)="removeDeviationEntry('labDeviations', i)"
                                                *canAccess="'update'" canAccessSubject="'shipments'">
                                            <i class="pi pi-trash mr-1"></i> Remove
                                        </button>
                                    </div>
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <label class="text-xs font-medium text-neutral-600 mb-1 block">Deviation #</label>
                                            <input type="text" class="border rounded px-3 py-2 text-sm w-full bg-neutral-100 text-neutral-600"
                                                   [ngModel]="entry.number"
                                                   readonly
                                                   placeholder="Auto-populated from document" />
                                        </div>
                                        <div>
                                            <label class="text-xs font-medium text-neutral-600 mb-1 block">Available and Acceptable?</label>
                                            <select class="border rounded px-3 py-2 text-sm w-full bg-white"
                                                    [(ngModel)]="entry.approved"
                                                    (change)="onDeviationEntryChange()"
                                                    *canAccess="'update'" canAccessSubject="'shipments'">
                                                <option value="N/A">N/A</option>
                                                <option value="Yes">Yes</option>
                                                <option value="No">No</option>
                                            </select>
                                            <span class="text-sm text-neutral-900" *cannotAccess="'update'" cannotAccessSubject="'shipments'">{{ entry.approved || 'N/A' }}</span>
                                        </div>
                                    </div>
                                    <div *ngIf="entry.approved === 'No'" class="mt-3">
                                        <label class="text-xs font-medium text-neutral-600 mb-1 block">Details (Not Acceptable)</label>
                                        <textarea class="border rounded px-3 py-2 text-sm w-full bg-white" rows="2"
                                                  [(ngModel)]="entry.details"
                                                  (change)="onDeviationEntryChange()"
                                                  placeholder="Provide details..."
                                                  *canAccess="'update'" canAccessSubject="'shipments'"></textarea>
                                        <span class="text-sm text-neutral-900 whitespace-pre-wrap" *cannotAccess="'update'" cannotAccessSubject="'shipments'">{{ entry.details || 'N/A' }}</span>
                                    </div>
                                    <div class="mt-3">
                                        <label class="text-xs font-medium text-neutral-600 mb-1 block">Document</label>
                                        <div class="flex items-center gap-2 flex-wrap">
                                            <ng-container *ngIf="getDeviationDocument('labDeviations', i) as doc">
                                                <a class="text-xs text-blue-600 hover:text-blue-800 underline max-w-[180px] truncate cursor-pointer"
                                                   (click)="downloadDeviationDocument('labDeviations', i)">
                                                    {{ doc.filename || 'Document' }}
                                                </a>
                                                <span class="text-xs px-2 py-0.5 rounded"
                                                      [ngClass]="{'bg-blue-100 text-blue-700': doc.displayStatus === 'Processing', 'bg-green-100 text-green-700': doc.displayStatus === 'Completed', 'bg-yellow-100 text-yellow-700': doc.displayStatus === 'Pending'}">
                                                    {{ doc.displayStatus || 'Uploaded' }}
                                                </span>
                                                <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700"
                                                       *canAccess="'update'" canAccessSubject="'shipments'">
                                                    Replace
                                                    <input type="file" class="hidden" (change)="onDeviationFileSelected($event, 'labDeviations', i)" accept=".pdf,.jpg,.jpeg,.png" />
                                                </label>
                                                <button class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700"
                                                        (click)="removeDeviationDocument('labDeviations', i)"
                                                        *canAccess="'update'" canAccessSubject="'shipments'">Remove</button>
                                            </ng-container>
                                            <ng-container *ngIf="isDeviationDocUploading('labDeviations', i)">
                                                <span class="text-xs text-blue-600 flex items-center gap-1">
                                                    <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i> Uploading...
                                                </span>
                                            </ng-container>
                                            <ng-container *ngIf="!getDeviationDocument('labDeviations', i) && !isDeviationDocUploading('labDeviations', i)">
                                                <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700"
                                                       *canAccess="'update'" canAccessSubject="'shipments'">
                                                    Choose File
                                                    <input type="file" class="hidden" (change)="onDeviationFileSelected($event, 'labDeviations', i)" accept=".pdf,.jpg,.jpeg,.png" />
                                                </label>
                                                <span class="text-xs text-neutral-400">No file</span>
                                            </ng-container>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Disposition Inconsistency Warnings -->
                            <div *ngIf="getDispositionInconsistencies().length > 0" class="mb-4 border-1 border-amber-300 bg-amber-50 rounded-lg p-4">
                                <div class="flex items-start gap-2">
                                    <i class="pi pi-exclamation-triangle text-amber-600 mt-0.5"></i>
                                    <div>
                                        <p class="text-sm font-semibold text-amber-800 mb-1">Inconsistencies detected:</p>
                                        <ul class="list-disc ml-4">
                                            <li *ngFor="let issue of getDispositionInconsistencies()" class="text-sm text-amber-700">{{ issue }}</li>
                                        </ul>
                                    </div>
                                </div>
                            </div>
                            <div class="space-y-3">
                                <div *ngFor="let field of dispositionFields" class="py-2 border-b border-neutral-100 last:border-b-0">
                                    <!-- Provision Field with Dropdown and Optional Upload -->
                                    <div *ngIf="field.provisionField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-2">{{ field.label }}:</label>
                                        <div class="flex-1 flex items-center gap-3 flex-wrap">
                                            <select class="border rounded px-3 py-2 text-sm"
                                                    [(ngModel)]="documentProvision[field.fieldKey]"
                                                    (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                    *canAccess="'update'" canAccessSubject="'shipments'">
                                                <option value="Yes">Yes</option>
                                                <option value="No">No</option>
                                                <option value="N/A">N/A</option>
                                            </select>
                                            <span class="text-sm text-neutral-900" *cannotAccess="'update'" cannotAccessSubject="'shipments'">
                                                {{ documentProvision[field.fieldKey] || 'N/A' }}
                                            </span>
                                            
                                            <!-- File Upload Section (inline to the right) -->
                                            <div *ngIf="documentProvision[field.fieldKey] === 'Yes' && !field.noFileUpload" class="flex items-center gap-2 ml-auto">
                                                <!-- Show uploading status -->
                                                <ng-container *ngIf="isProvisionDocumentUploading(field.fieldKey)">
                                                    <span class="text-xs text-blue-600 flex items-center gap-1">
                                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                                        Uploading...
                                                    </span>
                                                </ng-container>

                                                <ng-container *ngIf="!isProvisionDocumentUploading(field.fieldKey) && getProvisionDocumentUrl(field.fieldKey); else noFileUploadedDisposition">
                                                    <a class="text-xs text-blue-600 hover:text-blue-800 underline max-w-[180px] truncate cursor-pointer"
                                                       (click)="downloadProvisionDocument(field.fieldKey)">
                                                        {{ getProvisionDocumentFilename(field.fieldKey) }}
                                                    </a>

                                                    <!-- Show document status badge -->
                                                    <span class="text-xs px-2 py-0.5 rounded"
                                                          [ngClass]="{
                                                              'bg-blue-100 text-blue-700': getProvisionDocumentStatus(field.fieldKey) === 'Processing',
                                                              'bg-green-100 text-green-700': getProvisionDocumentStatus(field.fieldKey) === 'Completed',
                                                              'bg-yellow-100 text-yellow-700': getProvisionDocumentStatus(field.fieldKey) === 'Pending'
                                                          }">
                                                        {{ getProvisionDocumentStatus(field.fieldKey) }}
                                                    </span>

                                                    <!-- Stuck job warning -->
                                                    <span *ngIf="isProvisionDocumentStuck(field.fieldKey)"
                                                          class="text-xs px-2 py-0.5 rounded bg-orange-100 text-orange-700 flex items-center gap-1">
                                                        <i class="pi pi-exclamation-triangle"></i>
                                                        Job may be stuck - consider canceling
                                                    </span>

                                                    <!-- Cancel button (show immediately for processing documents) -->
                                                    <button *ngIf="canCancelDocument(field.fieldKey)"
                                                            class="text-xs px-3 py-1.5 rounded bg-red-600 text-white hover:bg-red-700 transition-colors disabled:opacity-50"
                                                            (click)="cancelDocument(field.fieldKey)"
                                                            [disabled]="isCancellingDocument(field.fieldKey)">
                                                        <i class="pi pi-spin pi-spinner" *ngIf="isCancellingDocument(field.fieldKey)"></i>
                                                        {{ isCancellingDocument(field.fieldKey) ? 'Cancelling...' : 'Cancel' }}
                                                    </button>

                                                    <!-- View Parsed button -->
                                                    <button *ngIf="canViewProvisionDocument(field.fieldKey)"
                                                            class="text-xs px-3 py-1.5 rounded bg-lime-600 text-white hover:bg-lime-700 transition-colors"
                                                            (click)="goToReviewTabForProvisionDoc(field.fieldKey)">
                                                        Check Result
                                                    </button>

                                                    <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700" *canAccess="'update'" canAccessSubject="'shipments'">
                                                        Replace
                                                        <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                    </label>
                                                    
                                                    <button *canAccess="'update'" canAccessSubject="'shipments'"
                                                            class="bg-red-600 text-white px-3 py-1.5 rounded text-xs hover:bg-red-700"
                                                            (click)="removeProvisionDocument(field.fieldKey)"
                                                            [disabled]="isRemovingProvisionDocument(field.fieldKey)">
                                                        <i class="pi pi-spin pi-spinner" *ngIf="isRemovingProvisionDocument(field.fieldKey)"></i>
                                                        {{ isRemovingProvisionDocument(field.fieldKey) ? 'Removing...' : 'Remove' }}
                                                    </button>
                                                    <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                                        <button *ngIf="pendingProvisionFiles[field.fieldKey]"
                                                                class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs hover:bg-lime-700"
                                                                (click)="uploadProvisionDocument(field.fieldKey)"
                                                                [disabled]="isProvisionDocumentUploading(field.fieldKey)">
                                                            <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                            {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                        </button>
                                                    </ng-container>
                                                </ng-container>
                                                <ng-template #noFileUploadedDisposition>
                                                    <ng-container *ngIf="!isProvisionDocumentUploading(field.fieldKey)">
                                                        <label class="bg-neutral-800 text-white px-3 py-1.5 rounded cursor-pointer text-xs hover:bg-neutral-700" *canAccess="'update'" canAccessSubject="'shipments'">
                                                            Choose File
                                                            <input type="file" class="hidden" (change)="onProvisionFileSelected($event, field.fieldKey)" [attr.accept]="field.acceptedFileTypes || '.pdf,.jpg,.jpeg,.png'" />
                                                        </label>
                                                        <span class="text-xs text-neutral-600 max-w-[120px] truncate">{{ pendingProvisionFiles[field.fieldKey]?.name || 'No file' }}</span>
                                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                                            <button class="bg-lime-600 text-white px-3 py-1.5 rounded text-xs disabled:opacity-50 hover:bg-lime-700"
                                                                    (click)="uploadProvisionDocument(field.fieldKey)"
                                                                    [disabled]="!pendingProvisionFiles[field.fieldKey] || isProvisionDocumentUploading(field.fieldKey)">
                                                                <i class="pi pi-spin pi-spinner" *ngIf="isProvisionDocumentUploading(field.fieldKey)"></i>
                                                                {{ isProvisionDocumentUploading(field.fieldKey) ? 'Uploading...' : 'Upload' }}
                                                            </button>
                                                        </ng-container>
                                                    </ng-container>
                                                </ng-template>
                                            </div>
                                        </div>
                                    </div>
                                    <!-- Input Field -->
                                    <div *ngIf="field.inputField" class="flex items-start gap-3">
                                        <label class="text-sm font-medium text-neutral-700 w-[35%] flex-shrink-0 pt-2">{{ field.label }}:</label>
                                        <ng-container *canAccess="'update'" canAccessSubject="'shipments'">
                                            <input *ngIf="field.inputType === 'text'"
                                                   type="text"
                                                   class="border rounded px-3 py-2 text-sm w-[25%]"
                                                   [(ngModel)]="documentProvision[field.fieldKey]"
                                                   (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                   placeholder="N/A" />
                                            <textarea *ngIf="field.inputType === 'textarea'"
                                                      class="border rounded px-3 py-2 text-sm w-[25%]"
                                                      rows="3"
                                                      [(ngModel)]="documentProvision[field.fieldKey]"
                                                      (change)="onProvisionStatusChange(field.fieldKey, documentProvision[field.fieldKey])"
                                                      placeholder="N/A"></textarea>
                                        </ng-container>
                                        <ng-container *cannotAccess="'update'" cannotAccessSubject="'shipments'">
                                            <span class="text-sm text-neutral-900 w-[25%] whitespace-pre-wrap">
                                                {{ documentProvision[field.fieldKey] || 'N/A' }}
                                            </span>
                                        </ng-container>
                                    </div>
                                </div>
                            </div>
                        </div>


                        </div>
                    </p-tabPanel>

                    <!-- Tab 2: Documents & Checklist -->
                    <!-- Commented out using *ngIf - Document uploads now handled in Overview tab -->
                    <p-tabPanel header="Documents" *ngIf="false">
                        <!-- Receiving Report Gate -->
                        <div *ngIf="!isReceivingReportValidated()" class="border-1 border-amber-300 bg-amber-50 rounded-lg overflow-hidden shadow-qc p-6 mb-4">
                            <div class="flex items-center gap-3">
                                <span class="text-3xl">🔒</span>
                                <div>
                                    <h3 class="text-lg font-semibold text-amber-900">Document Upload Locked</h3>
                                    <p class="text-sm text-amber-800">
                                        Please upload and validate either a <strong>Receiving Report</strong> or <strong>Certificate of Analysis</strong> in the Overview tab first.
                                        This establishes the lot number for cross-document validation.
                                    </p>
                                    <p class="text-xs text-amber-700 mt-2">
                                        Status: {{ getReceivingReportStatusMessage() }}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <!-- Upload Form -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6"
                             [class.opacity-50]="!isReceivingReportValidated()">
                            <h3 class="text-lg font-semibold mb-4">Upload Additional Documents</h3>
                            <div class="flex flex-col gap-3">
                                <div class="flex gap-3 items-center">
                                    <label class="text-sm font-medium w-32">Document Type</label>
                                    <select class="border rounded px-2 py-1 flex-1" [(ngModel)]="documentType">
                                        <optgroup label="Certificates (Required)">
                                            <option value="CertificateOfAnalysis">Certificate of Analysis</option>
                                            <option value="CertificateOfConformance">Certificate of Conformance</option>
                                            <option value="CertificateOfManufacture">Certificate of Manufacture</option>
                                        </optgroup>
                                        <optgroup label="Batch Records">
                                            <option value="BatchCertificate">Batch Certificate</option>
                                            <option value="ExecutedBatchRecord">Executed Batch Record (Archive)</option>
                                        </optgroup>
                                        <optgroup label="Receiving">
                                            <option value="ReceivingInspectionForm">Receiving Inspection Form</option>
                                            <option value="SampleRequestForm">Sample Request Form</option>
                                        </optgroup>
                                        <optgroup label="Testing">
                                            <option value="LabReport">Lab Report</option>
                                            <option value="LabDeviation">Lab Deviation</option>
                                        </optgroup>
                                        <optgroup label="Deviations">
                                            <option value="FabricatorDeviation">Fabricator Deviation</option>
                                        </optgroup>
                                        <optgroup label="Archive Only">
                                            <option value="DataLoggerReport">Data Logger Report (Archive)</option>
                                            <option value="CertificateOfCalibration">Certificate of Calibration (Archive)</option>
                                            <option value="PhysicalInspectionPhoto">Physical Inspection Photos (Archive)</option>
                                        </optgroup>
                                        <optgroup label="Other">
                                            <option value="HealthGroupReleaseLetter">Health Group Release Letter</option>
                                            <option value="PhysicalInspectionLabel">Physical Inspection Label</option>
                                            <option value="Other">Other</option>
                                        </optgroup>
                                    </select>
                                </div>
                                <p class="text-xs text-amber-600 flex items-center gap-1" *ngIf="isArchiveType(documentType)">
                                    <span class="font-bold">⚠️</span>
                                    <span>Archive only - will not be parsed for data extraction</span>
                                </p>
                                <div class="flex gap-3 items-center">
                                    <label class="bg-neutral-800 text-white px-3 py-2 rounded cursor-pointer text-sm">
                                        Choose File
                                        <input type="file" class="hidden" (change)="onFile($event)" />
                                    </label>
                                    <span class="text-sm text-neutral-700 flex-1">{{ selectedFileName || 'No file selected' }}</span>
                                    <button class="bg-lime-600 text-white px-4 py-2 rounded disabled:opacity-50 hover:bg-lime-700 transition-colors text-sm font-medium flex items-center gap-2"
                                            (click)="uploadDocument()"
                                            [disabled]="!pendingFile || isUploading || !isReceivingReportValidated()"
                                            [title]="!isReceivingReportValidated() ? 'Please upload and validate either a Receiving Report or Certificate of Analysis first' : ''"
                                            *canAccess="'update'" canAccessSubject="'shipments'">
                                        <i class="pi pi-spin pi-spinner" *ngIf="isUploading"></i>
                                        {{ isUploading ? 'Uploading...' : 'Upload' }}
                                    </button>
                                </div>
                            </div>
                        </div>
                        <!-- Document Checklist -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-4">
                            <h3 class="text-lg font-semibold mb-4">Document Checklist</h3>
                            <p class="text-sm text-neutral-600 mb-4">Track required and optional documents for this shipment.</p>
                            
                            <div *ngIf="hasChecklist()" class="space-y-3">
                                <!-- Required Documents -->
                                <div>
                                    <h4 class="text-sm font-semibold text-neutral-700 mb-2">Required Documents</h4>
                                    <div class="space-y-2">
                                        <div *ngFor="let item of getRequiredChecklistItems()" 
                                             class="flex items-center justify-between p-3 border rounded-lg"
                                             [ngClass]="{
                                                 'bg-green-50 border-green-200': item.status === 'Parsed' || item.status === 'Reviewed' || item.status === 'Uploaded',
                                                 'bg-neutral-50 border-neutral-200': item.status === 'Pending'
                                             }">
                                            <div class="flex items-center gap-3">
                                                <div class="w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold"
                                                     [ngClass]="{
                                                         'bg-green-500 text-white': item.status === 'Parsed' || item.status === 'Reviewed' || item.status === 'Uploaded',
                                                         'bg-neutral-200 text-neutral-500': item.status === 'Pending'
                                                     }">
                                                    {{ (item.status === 'Parsed' || item.status === 'Reviewed' || item.status === 'Uploaded') ? '✓' : '○' }}
                                                </div>
                                                <div>
                                                    <div class="font-medium text-sm">{{ item.label }}</div>
                                                    <div class="text-xs text-neutral-600" *ngIf="item.isArchiveOnly">(Archive only)</div>
                                                </div>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <span class="text-xs px-2 py-1 rounded-full font-medium"
                                                      [ngClass]="{
                                                          'bg-green-100 text-green-800': item.status === 'Reviewed',
                                                          'bg-blue-100 text-blue-800': item.status === 'Parsed',
                                                          'bg-yellow-100 text-yellow-800': item.status === 'Parsing',
                                                          'bg-lime-100 text-lime-800': item.status === 'Uploaded',
                                                          'bg-red-100 text-red-800': item.status === 'Failed',
                                                          'bg-neutral-100 text-neutral-600': item.status === 'Pending'
                                                      }">
                                                    {{ item.status }}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Optional Documents -->
                                <div *ngIf="getOptionalChecklistItems().length">
                                    <h4 class="text-sm font-semibold text-neutral-700 mb-2 mt-4">Optional Documents</h4>
                                    <div class="space-y-2">
                                        <div *ngFor="let item of getOptionalChecklistItems()"
                                             class="flex items-center justify-between p-3 border rounded-lg"
                                             [ngClass]="{
                                                 'bg-green-50 border-green-200': item.status === 'Parsed' || item.status === 'Reviewed' || item.status === 'Uploaded',
                                                 'bg-yellow-50 border-yellow-200': item.status === 'Parsing',
                                                 'bg-red-50 border-red-200': item.status === 'Failed',
                                                 'bg-neutral-50 border-neutral-200': item.status === 'Pending'
                                             }">
                                            <div class="flex items-center gap-3">
                                                <div class="w-6 h-6 rounded-full flex items-center justify-center text-sm font-bold"
                                                     [ngClass]="{
                                                         'bg-green-500 text-white': item.status === 'Parsed' || item.status === 'Reviewed' || item.status === 'Uploaded',
                                                         'bg-yellow-500 text-white': item.status === 'Parsing',
                                                         'bg-red-500 text-white': item.status === 'Failed',
                                                         'bg-neutral-200 text-neutral-500': item.status === 'Pending'
                                                     }">
                                                    {{ (item.status === 'Parsed' || item.status === 'Reviewed' || item.status === 'Uploaded') ? '✓' : (item.status === 'Parsing' ? '⟳' : (item.status === 'Failed' ? '✗' : '○')) }}
                                                </div>
                                                <div>
                                                    <div class="font-medium text-sm">{{ item.label }}</div>
                                                    <div class="text-xs text-neutral-600" *ngIf="item.isArchiveOnly">(Archive only)</div>
                                                </div>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <span class="text-xs px-2 py-1 rounded-full font-medium"
                                                      [ngClass]="{
                                                          'bg-green-100 text-green-800': item.status === 'Reviewed',
                                                          'bg-blue-100 text-blue-800': item.status === 'Parsed',
                                                          'bg-yellow-100 text-yellow-800': item.status === 'Parsing',
                                                          'bg-lime-100 text-lime-800': item.status === 'Uploaded',
                                                          'bg-red-100 text-red-800': item.status === 'Failed',
                                                          'bg-neutral-100 text-neutral-600': item.status === 'Pending'
                                                      }">
                                                    {{ item.status }}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 3: Review Parsed Data -->
                    <p-tabPanel>
                        <ng-template pTemplate="header">
                            <div class="flex items-center gap-2">
                                <span>Review Parsed Data</span>
                                <span *ngIf="getPendingReviewCount() > 0"
                                      class="inline-flex items-center justify-center min-w-[1.5rem] h-6 px-2 text-xs font-bold text-white bg-red-600 rounded-full">
                                    {{ getPendingReviewCount() }}
                                </span>
                            </div>
                        </ng-template>
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6" *ngIf="getDocumentsForReview().length">
                            <div class="flex items-center justify-between mb-4">
                                <h3 class="text-lg font-semibold">Review & Accept Parsed Fields</h3>
                                <button
                                    class="px-3 py-1.5 rounded border text-sm hover:bg-black/5 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                    (click)="revalidateAllDocuments()"
                                    [disabled]="isRevalidatingAll"
                                >
                                    <i class="pi pi-refresh text-xs" [class.animate-spin]="isRevalidatingAll"></i>
                                    {{ isRevalidatingAll ? 'Re-validating...' : 'Re-Validate All' }}
                                </button>
                            </div>
                            <p class="text-sm text-neutral-600 mb-4">Review the AI-extracted data from each document. Edit values if needed, then click "Accept All" to confirm. Once accepted, you can still edit and click "Update" to save changes.</p>

                            <div class="space-y-6">
                                <!-- COA Category Accordions -->
                                <ng-container *ngFor="let category of getCoaCategoriesPresent()">
                                    <div class="border border-slate-200 rounded-lg overflow-hidden shadow-sm" [attr.id]="'review-coa-category-' + category">
                                        <!-- Category Accordion Header -->
                                        <div class="flex items-center justify-between p-4 cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors" (click)="toggleCoaCategory(category)">
                                            <div class="flex items-center gap-3">
                                                <i [ngClass]="expandedCoaCategories[category] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" class="text-slate-600"></i>
                                                <div class="font-semibold text-base text-slate-800">{{ getCoaCategoryLabel(category) }} Testing</div>
                                            </div>
                                            <span class="text-xs px-3 py-1 rounded-full bg-slate-600 text-white font-medium">
                                                {{ getCoaDocumentsByCategory(category).length }} {{ getCoaDocumentsByCategory(category).length === 1 ? 'COA' : 'COAs' }}
                                            </span>
                                        </div>

                                        <!-- Category Documents (shown when expanded) -->
                                        <div *ngIf="expandedCoaCategories[category]" class="p-4 space-y-3 bg-slate-50/50">
                                            <ng-container *ngFor="let d of getCoaDocumentsByCategory(category); trackBy: trackByDocumentId">
                                                <div class="border border-slate-200 rounded-lg p-5 bg-white shadow-sm hover:shadow transition-shadow" [attr.id]="'review-doc-' + d.id">
                                        <div class="flex items-start justify-between mb-3 pb-3 border-b border-slate-200 cursor-pointer" (click)="toggleReviewDoc(d.id)">
                                            <div class="flex-1">
                                                <div class="flex items-center gap-2 mb-2">
                                                    <i [ngClass]="expandedReviewDocs[d.id] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'" class="text-slate-600"></i>
                                                    <a class="text-sm font-semibold text-slate-700 hover:text-slate-900 underline cursor-pointer"
                                                       (click)="$event.stopPropagation(); downloadDocument(d.id, d.filename)">
                                                        {{ d.filename }}
                                                    </a>
                                                </div>

                                                <div class="flex items-center gap-2 flex-wrap ml-6">
                                                    <span class="text-xs px-2 py-0.5 rounded-full font-semibold" *ngIf="d.confidence !== null && d.confidence !== undefined"
                                                          [ngClass]="{
                                                              'bg-green-100 text-green-800': (d.confidence * 100) >= 80,
                                                              'bg-yellow-100 text-yellow-800': (d.confidence * 100) >= 60 && (d.confidence * 100) < 80,
                                                              'bg-orange-100 text-orange-800': (d.confidence * 100) >= 40 && (d.confidence * 100) < 60,
                                                              'bg-red-100 text-red-800': (d.confidence * 100) < 40
                                                          }">
                                                        {{ (d.confidence * 100).toFixed(0) }}% confidence
                                                    </span>

                                                    <span class="text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1" *ngIf="d.isProcessing"
                                                          style="background-color: #3b82f6; color: white;">
                                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                                        Processing
                                                    </span>

                                                    <span class="text-xs px-2 py-0.5 rounded-full font-medium" *ngIf="d.displayStatus && !d.isProcessing"
                                                          [ngClass]="{
                                                              'bg-green-100 text-green-800': d.displayStatus === 'Completed',
                                                              'bg-neutral-100 text-neutral-600': d.displayStatus === 'Pending',
                                                              'bg-purple-100 text-purple-800': d.displayStatus === 'Archived',
                                                              'bg-red-100 text-red-800': d.displayStatus === 'Failed'
                                                          }">
                                                        {{ d.displayStatus }}
                                                    </span>

                                                    <span class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800 font-semibold" *ngIf="fieldsAccepted[d.id] && !fieldsChanged[d.id]">
                                                        ✓ Reviewed
                                                    </span>

                                                    <qc-validation-badge
                                                        [shipmentId]="s.id"
                                                        [documentId]="d.id"
                                                        [refreshTrigger]="validationBadgeRefreshTrigger[d.id]"
                                                    ></qc-validation-badge>

                                                    <button *ngIf="d.replacedDocuments?.length"
                                                            class="text-xs text-slate-600 hover:text-slate-800 flex items-center gap-1 font-medium"
                                                            (click)="$event.stopPropagation(); toggleReplacedDocuments(d.id)">
                                                        <i [ngClass]="expandedReplacedDocs[d.id] ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"></i>
                                                        {{ d.replacedDocuments?.length === 1 ? 'Previous Version' : d.replacedDocuments?.length + ' Previous Versions' }}
                                                    </button>

                                                    <span class="text-xs text-amber-700 font-semibold flex items-center gap-1" *ngIf="fieldsChanged[d.id] || tablesChanged[d.id]">
                                                        <i class="pi pi-exclamation-circle"></i>
                                                        Unsaved changes
                                                    </span>
                                                </div>
                                            </div>

                                            <div class="flex items-center gap-2" *canAccess="'update'" canAccessSubject="'shipments'">
                                                <button
                                                    class="px-4 py-2 rounded hover:bg-lime-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                    [ngClass]="d.displayStatus === 'Archived' ? 'bg-green-600 text-white' : 'bg-lime-600 text-white'"
                                                    (click)="$event.stopPropagation(); confirmAndAcceptDocument(d.id)"
                                                    [disabled]="d.displayStatus === 'Archived' || (!(parsedFields[d.id] || []).length && !(parsedTables[d.id] || []).length) || d.isProcessing || isRevalidatingAll || isAcceptingDocument[d.id]"
                                                >
                                                    {{ d.displayStatus === 'Archived' ? 'Archived' : isAcceptingDocument[d.id] ? 'Saving...' : (!(fieldsAccepted[d.id] || tablesAccepted[d.id]) ? 'Accept All' : 'Update & Re-validate') }}
                                                </button>
                                            </div>
                                        </div>

                                        <div *ngIf="expandedReviewDocs[d.id]">
                                        <div *ngIf="d.isProcessing && isDocumentStuck(d)" class="flex items-center gap-3 p-4 bg-red-50 border border-red-300 rounded-lg mb-4">
                                            <i class="pi pi-exclamation-triangle text-red-600 text-xl"></i>
                                            <div class="flex-1">
                                                <div class="font-medium text-red-900">Processing Failed or Stuck</div>
                                                <div class="text-sm text-red-700">
                                                    This document has been processing for {{ getProcessingTimeMinutes(d) }} minutes.
                                                    It may have failed. Please try re-uploading the document or contact support.
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="d.isProcessing && !isDocumentStuck(d)" class="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
                                            <i class="pi pi-spin pi-spinner text-blue-600 text-xl"></i>
                                            <div>
                                                <div class="font-medium text-blue-900">Processing Document</div>
                                                <div class="text-sm text-blue-700">
                                                    Our AI is extracting data from this document. This may take a few minutes.
                                                    <span *ngIf="getProcessingTimeMinutes(d) > 0">({{ getProcessingTimeMinutes(d) }} min elapsed)</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="getFieldMessages(d.id, 'test_results').length" class="p-4 bg-yellow-50 border border-yellow-200 rounded-lg mb-4">
                                            <div class="text-sm font-medium text-yellow-900 mb-1">Validation Warnings</div>
                                            <div class="text-xs space-y-1">
                                                <div *ngFor="let msg of getFieldMessages(d.id, 'test_results')" [ngClass]="getFieldMessageClass(msg.severity)">
                                                    {{ msg.message }}
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="(parsedFields[d.id] || []).length === 0 && (parsedTables[d.id] || []).length === 0 && !d.isProcessing && d.displayStatus !== 'Archived'" class="text-sm text-neutral-600 py-4">
                                            No parsed fields or tables available for this document.
                                        </div>

                                        <div *ngIf="d.replacedDocuments?.length && expandedReplacedDocs[d.id]" class="mb-4">
                                            <div *ngFor="let rd of d.replacedDocuments" class="border border-neutral-200 rounded-lg p-4 bg-neutral-50 mb-2">
                                                <div class="flex items-center justify-between mb-3">
                                                    <div>
                                                        <div class="flex items-center gap-2">
                                                            <span class="text-xs px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-600">Previous Version</span>
                                                            <span class="text-sm text-neutral-600">{{ rd.filename }}</span>
                                                        </div>
                                                        <div class="text-xs text-neutral-400 mt-1">
                                                            Uploaded {{ rd.createdAt | date:'medium' }}
                                                        </div>
                                                    </div>
                                                    <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer" (click)="downloadDocument(rd.id, rd.filename)">
                                                        Download
                                                    </a>
                                                </div>

                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-2" *ngIf="rd.fields && objectKeys(rd.fields).length">
                                                    <div *ngFor="let key of objectKeys(rd.fields)" class="flex flex-col">
                                                        <label class="text-xs font-medium text-neutral-500">{{ formatFieldKey(key) }}</label>
                                                        <span class="text-sm text-neutral-700 bg-white px-2 py-1 rounded border border-neutral-150">{{ rd.fields[key] || '-' }}</span>
                                                    </div>
                                                </div>

                                                <div *ngIf="!rd.fields || !objectKeys(rd.fields).length" class="text-xs text-neutral-500 italic">
                                                    No parsed fields available for this version.
                                                </div>
                                            </div>
                                        </div>

                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div *ngFor="let f of getFilteredParsedFields(d)" class="flex flex-col gap-1">
                                                <div>
                                                    <label class="text-sm font-medium text-neutral-700">{{ formatFieldKey(f.fieldKey, d.type) }}</label>
                                                </div>
                                                <div class="relative w-full">
                                                    <input
                                                        class="w-full border border-neutral-250 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                        [ngClass]="[
                                                            getFieldInputClass(d.id, f.fieldKey),
                                                            (f.confidence !== null && f.confidence !== undefined) ? 'pr-28' : 'pr-9'
                                                        ]"
                                                        [(ngModel)]="f._edit"
                                                        (ngModelChange)="onFieldChange(d.id)"
                                                        [ngModelOptions]="{ standalone: true }"
                                                        placeholder="Enter value..."
                                                    />

                                                    <span
                                                        *ngIf="f.confidence !== null && f.confidence !== undefined"
                                                        class="absolute right-7 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                                                        [ngClass]="getConfidenceBadgeClass(f.confidence)"
                                                    >
                                                        {{ formatConfidencePercent(f.confidence) }}
                                                    </span>

                                                    <i
                                                        class="absolute right-2 top-1/2 -translate-y-1/2 text-sm pointer-events-none"
                                                        [ngClass]="getFieldStatusIconClass(d.id, f.fieldKey)"
                                                    ></i>
                                                </div>

                                                <div *ngIf="getFieldMessages(d.id, f.fieldKey).length" class="text-xs space-y-1 mt-1">
                                                    <div *ngFor="let msg of getFieldMessages(d.id, f.fieldKey)" [ngClass]="getFieldMessageClass(msg.severity)">
                                                        {{ msg.message }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="(parsedTables[d.id] || []).length > 0" class="mt-6">
                                            <div *ngFor="let table of parsedTables[d.id]" class="mb-6">
                                                <div class="flex items-center gap-2 mb-3">
                                                    <h5 class="text-sm font-semibold text-neutral-700 capitalize">{{ formatColumnName(table.tableName) }}</h5>
                                                    <span class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800" *ngIf="table.isAccepted">✓ Accepted</span>
                                                </div>

                                                <div *ngIf="isTableDataArrayOfObjects(table._editRows)" class="overflow-x-auto border border-neutral-200 rounded-lg">
                                                    <table class="min-w-full divide-y divide-neutral-200">
                                                        <thead class="bg-neutral-50">
                                                            <tr>
                                                                <th *ngFor="let col of getTableColumns(d?.type, table._editRows)"
                                                                    class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider border-r border-neutral-200 last:border-r-0">
                                                                    {{ formatColumnName(col) }}
                                                                </th>
                                                                <th class="px-2 py-3 text-right text-xs font-medium text-neutral-700 uppercase tracking-wider"></th>
                                                            </tr>
                                                        </thead>
                                                        <tbody class="bg-white divide-y divide-neutral-200">
                                                            <ng-container *ngFor="let row of table._editRows; let rowIdx = index; trackBy: trackByTableIndex">
                                                                <tr class="hover:bg-neutral-25 transition-colors" [ngClass]="getTableRowClass(d.id, table.tableName, rowIdx)">
                                                                    <td *ngFor="let col of getTableColumns(d?.type, table._editRows)" class="px-4 py-2 border-r border-neutral-200 last:border-r-0">
                                                                        <div class="relative">
                                                                            <input
                                                                                class="w-full border border-neutral-250 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                                                [ngClass]="[
                                                                                    getTableCellInputClass(d.id, table.tableName, rowIdx, col),
                                                                                    (getConfidenceCellConfidence(row[col]) !== null) ? 'pr-16' : 'pr-3'
                                                                                ]"
                                                                                [ngModel]="getConfidenceCellValue(row[col])"
                                                                                (ngModelChange)="setConfidenceCellValue(row, col, $event); onTableCellChange(d.id)"
                                                                                [ngModelOptions]="{ standalone: true }"
                                                                                placeholder="Enter value..." />

                                                                            <span *ngIf="getConfidenceCellConfidence(row[col]) !== null"
                                                                                  class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                                                                                  [ngClass]="getConfidenceBadgeClass(getConfidenceCellConfidence(row[col]))">
                                                                                {{ formatConfidencePercent(getConfidenceCellConfidence(row[col])) }}
                                                                            </span>
                                                                        </div>
                                                                    </td>
                                                                    <td class="px-2 py-2 text-right align-middle">
                                                                        <i class="text-sm" [ngClass]="getTableRowStatusIconClass(d.id, table.tableName, rowIdx)"></i>
                                                                    </td>
                                                                </tr>

                                                                <tr *ngIf="getTableRowMessages(d.id, table.tableName, rowIdx).length">
                                                                    <td class="px-4 pb-3" [attr.colspan]="getTableColumns(d?.type, table._editRows).length + 1">
                                                                        <div class="text-xs space-y-1 mt-1">
                                                                            <div *ngFor="let msg of getTableRowMessages(d.id, table.tableName, rowIdx)" [ngClass]="getFieldMessageClass(msg.severity)">
                                                                                {{ msg.message }}
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            </ng-container>
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div *ngIf="isTableDataArrayOfStrings(table._editRows)" class="border border-neutral-200 rounded-lg bg-white">
                                                    <ul class="divide-y divide-neutral-200">
                                                        <li *ngFor="let item of table._editRows; let itemIdx = index; trackBy: trackByItemIndex" class="px-4 py-3 hover:bg-neutral-25 transition-colors flex items-center gap-2">
                                                            <div class="relative flex-1 w-full">
                                                                <input
                                                                    class="w-full border border-neutral-250 rounded px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                                    [ngClass]="getTableCellInputClass(d.id, table.tableName, itemIdx, 'value')"
                                                                    [ngModel]="getConfidenceCellValue(table._editRows[itemIdx])"
                                                                    (ngModelChange)="setConfidenceListItemValue(table._editRows, itemIdx, $event); onTableCellChange(d.id)"
                                                                    [ngModelOptions]="{ standalone: true }"
                                                                    placeholder="Enter value..." />

                                                                <span *ngIf="getConfidenceCellConfidence(table._editRows[itemIdx]) !== null"
                                                                      class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                                                                      [ngClass]="getConfidenceBadgeClass(getConfidenceCellConfidence(table._editRows[itemIdx]))">
                                                                    {{ formatConfidencePercent(getConfidenceCellConfidence(table._editRows[itemIdx])) }}
                                                                </span>
                                                            </div>
                                                            <i class="text-sm" [ngClass]="getTableRowStatusIconClass(d.id, table.tableName, itemIdx)"></i>
                                                        </li>
                                                    </ul>
                                                </div>
                                            </div>
                                        </div>
                                        </div>
                                                </div>
                                            </ng-container>
                                        </div>
                                    </div>
                                </ng-container>

                                <!-- Non-COA Documents -->
                                <ng-container *ngFor="let d of getNonCoaDocuments(); trackBy: trackByDocumentId">
                                    <div class="border-1 border-neutral-150 rounded-lg p-6 bg-neutral-25" [attr.id]="'review-doc-' + d.id">
                                        <div class="flex items-start justify-between mb-4 pb-3 border-b border-neutral-150 cursor-pointer" (click)="toggleReviewDoc(d.id)">
                                            <div>
                                                <div class="flex items-center gap-2">
                                                    <i class="pi" [ngClass]="expandedReviewDocs[d.id] ? 'pi-chevron-down' : 'pi-chevron-right'" style="font-size: 0.8rem;"></i>
                                                    <div class="font-semibold text-base">{{ d.type }}</div>

                                                    <span class="text-xs px-2 py-0.5 rounded-full font-bold" *ngIf="d.confidence !== null && d.confidence !== undefined"
                                                          [ngClass]="{
                                                              'bg-green-100 text-green-800': (d.confidence * 100) >= 80,
                                                              'bg-yellow-100 text-yellow-800': (d.confidence * 100) >= 60 && (d.confidence * 100) < 80,
                                                              'bg-orange-100 text-orange-800': (d.confidence * 100) >= 40 && (d.confidence * 100) < 60,
                                                              'bg-red-100 text-red-800': (d.confidence * 100) < 40
                                                          }">
                                                        {{ (d.confidence * 100).toFixed(0) }}% confidence
                                                    </span>

                                                    <span class="text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1" *ngIf="d.isProcessing"
                                                          style="background-color: #3b82f6; color: white;">
                                                        <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                                        Processing
                                                    </span>

                                                    <span class="text-xs px-2 py-0.5 rounded-full" *ngIf="d.displayStatus && !d.isProcessing"
                                                          [ngClass]="{
                                                              'bg-green-100 text-green-800': d.displayStatus === 'Completed',
                                                              'bg-neutral-100 text-neutral-600': d.displayStatus === 'Pending',
                                                              'bg-purple-100 text-purple-800': d.displayStatus === 'Archived',
                                                              'bg-red-100 text-red-800': d.displayStatus === 'Failed'
                                                          }">
                                                        {{ d.displayStatus }}
                                                    </span>

                                                    <span class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800" *ngIf="fieldsAccepted[d.id] && !fieldsChanged[d.id]">
                                                        ✓ Reviewed
                                                    </span>

                                                    <qc-validation-badge
                                                        [shipmentId]="s.id"
                                                        [documentId]="d.id"
                                                        [refreshTrigger]="validationBadgeRefreshTrigger[d.id]"
                                                    ></qc-validation-badge>
                                                </div>

                                                <div class="flex items-center gap-2">
                                                    <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer"
                                                       (click)="$event.stopPropagation(); downloadDocument(d.id, d.filename)">
                                                        {{ d.filename }}
                                                    </a>

                                                    <button *ngIf="d.replacedDocuments?.length"
                                                            class="text-xs text-neutral-500 hover:text-neutral-700 flex items-center gap-1 ml-2"
                                                            (click)="$event.stopPropagation(); toggleReplacedDocuments(d.id)">
                                                        <i class="pi" [ngClass]="expandedReplacedDocs[d.id] ? 'pi-chevron-up' : 'pi-chevron-down'" style="font-size: 0.7rem;"></i>
                                                        {{ d.replacedDocuments?.length === 1 ? 'View Previous Version' : 'View ' + d.replacedDocuments?.length + ' Previous Versions' }}
                                                    </button>
                                                </div>

                                                <div class="text-xs text-amber-600 mt-1" *ngIf="fieldsChanged[d.id] || tablesChanged[d.id]">
                                                    ● Unsaved changes
                                                </div>
                                            </div>

                                            <div class="flex items-center gap-2" *canAccess="'update'" canAccessSubject="'shipments'">
                                                <button
                                                    class="px-4 py-2 rounded hover:bg-lime-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                    [ngClass]="d.displayStatus === 'Archived' ? 'bg-green-600 text-white' : 'bg-lime-600 text-white'"
                                                    (click)="$event.stopPropagation(); confirmAndAcceptDocument(d.id)"
                                                    [disabled]="d.displayStatus === 'Archived' || (!(parsedFields[d.id] || []).length && !(parsedTables[d.id] || []).length) || d.isProcessing || isRevalidatingAll || isAcceptingDocument[d.id]"
                                                >
                                                    {{ d.displayStatus === 'Archived' ? 'Archived' : isAcceptingDocument[d.id] ? 'Saving...' : (!(fieldsAccepted[d.id] || tablesAccepted[d.id]) ? 'Accept All' : 'Update & Re-validate') }}
                                                </button>
                                            </div>
                                        </div>

                                        <!-- Expanded document content -->
                                        <div *ngIf="expandedReviewDocs[d.id]">
                                        <div *ngIf="d.isProcessing && isDocumentStuck(d)" class="flex items-center gap-3 p-4 bg-red-50 border border-red-300 rounded-lg mb-4">
                                            <i class="pi pi-exclamation-triangle text-red-600 text-xl"></i>
                                            <div class="flex-1">
                                                <div class="font-medium text-red-900">Processing Failed or Stuck</div>
                                                <div class="text-sm text-red-700">
                                                    This document has been processing for {{ getProcessingTimeMinutes(d) }} minutes.
                                                    It may have failed. Please try re-uploading the document or contact support.
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="d.isProcessing && !isDocumentStuck(d)" class="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
                                            <i class="pi pi-spin pi-spinner text-blue-600 text-xl"></i>
                                            <div>
                                                <div class="font-medium text-blue-900">Processing Document</div>
                                                <div class="text-sm text-blue-700">
                                                    Our AI is extracting data from this document. This may take a few minutes.
                                                    <span *ngIf="getProcessingTimeMinutes(d) > 0">({{ getProcessingTimeMinutes(d) }} min elapsed)</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="getFieldMessages(d.id, 'test_results').length" class="p-4 bg-yellow-50 border border-yellow-200 rounded-lg mb-4">
                                            <div class="text-sm font-medium text-yellow-900 mb-1">Validation Warnings</div>
                                            <div class="text-xs space-y-1">
                                                <div *ngFor="let msg of getFieldMessages(d.id, 'test_results')" [ngClass]="getFieldMessageClass(msg.severity)">
                                                    {{ msg.message }}
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="(parsedFields[d.id] || []).length === 0 && (parsedTables[d.id] || []).length === 0 && !d.isProcessing && d.displayStatus !== 'Archived'" class="text-sm text-neutral-600 py-4">
                                            No parsed fields or tables available for this document.
                                        </div>

                                        <div *ngIf="d.replacedDocuments?.length && expandedReplacedDocs[d.id]" class="mb-4">
                                            <div *ngFor="let rd of d.replacedDocuments" class="border border-neutral-200 rounded-lg p-4 bg-neutral-50 mb-2">
                                                <div class="flex items-center justify-between mb-3">
                                                    <div>
                                                        <div class="flex items-center gap-2">
                                                            <span class="text-xs px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-600">Previous Version</span>
                                                            <span class="text-sm text-neutral-600">{{ rd.filename }}</span>
                                                        </div>
                                                        <div class="text-xs text-neutral-400 mt-1">
                                                            Uploaded {{ rd.createdAt | date:'medium' }}
                                                        </div>
                                                    </div>
                                                    <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer" (click)="downloadDocument(rd.id, rd.filename)">
                                                        Download
                                                    </a>
                                                </div>

                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-2" *ngIf="rd.fields && objectKeys(rd.fields).length">
                                                    <div *ngFor="let key of objectKeys(rd.fields)" class="flex flex-col">
                                                        <label class="text-xs font-medium text-neutral-500">{{ formatFieldKey(key) }}</label>
                                                        <span class="text-sm text-neutral-700 bg-white px-2 py-1 rounded border border-neutral-150">{{ rd.fields[key] || '-' }}</span>
                                                    </div>
                                                </div>

                                                <div *ngIf="!rd.fields || !objectKeys(rd.fields).length" class="text-xs text-neutral-500 italic">
                                                    No parsed fields available for this version.
                                                </div>
                                            </div>
                                        </div>

                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div *ngFor="let f of getFilteredParsedFields(d)" class="flex flex-col gap-1">
                                                <div>
                                                    <label class="text-sm font-medium text-neutral-700">{{ formatFieldKey(f.fieldKey, d.type) }}</label>
                                                </div>
                                                <div class="relative w-full">
                                                    <input
                                                        class="w-full border border-neutral-250 rounded px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                        [ngClass]="getFieldInputClass(d.id, f.fieldKey)"
                                                        [(ngModel)]="f._edit"
                                                        (ngModelChange)="onFieldChange(d.id)"
                                                        [ngModelOptions]="{ standalone: true }"
                                                        placeholder="Enter value..."
                                                    />

                                                    <span
                                                        *ngIf="f.confidence !== null && f.confidence !== undefined"
                                                        class="absolute right-7 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                                                        [ngClass]="getConfidenceBadgeClass(f.confidence)"
                                                    >
                                                        {{ formatConfidencePercent(f.confidence) }}
                                                    </span>

                                                    <i
                                                        class="absolute right-2 top-1/2 -translate-y-1/2 text-sm pointer-events-none"
                                                        [ngClass]="getFieldStatusIconClass(d.id, f.fieldKey)"
                                                    ></i>
                                                </div>

                                                <div *ngIf="getFieldMessages(d.id, f.fieldKey).length" class="text-xs space-y-1 mt-1">
                                                    <div *ngFor="let msg of getFieldMessages(d.id, f.fieldKey)" [ngClass]="getFieldMessageClass(msg.severity)">
                                                        {{ msg.message }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div *ngIf="(parsedTables[d.id] || []).length > 0" class="mt-6">
                                            <div *ngFor="let table of parsedTables[d.id]" class="mb-6">
                                                <div class="flex items-center gap-2 mb-3">
                                                    <h5 class="text-sm font-semibold text-neutral-700 capitalize">{{ formatColumnName(table.tableName) }}</h5>
                                                    <span class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800" *ngIf="table.isAccepted">✓ Accepted</span>
                                                </div>

                                                <div *ngIf="isTableDataArrayOfObjects(table._editRows)" class="overflow-x-auto border border-neutral-200 rounded-lg">
                                                    <table class="min-w-full divide-y divide-neutral-200">
                                                        <thead class="bg-neutral-50">
                                                            <tr>
                                                                <th *ngFor="let col of getTableColumns(d?.type, table._editRows)"
                                                                    class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider border-r border-neutral-200 last:border-r-0">
                                                                    {{ formatColumnName(col) }}
                                                                </th>
                                                                <th class="px-2 py-3 text-right text-xs font-medium text-neutral-700 uppercase tracking-wider"></th>
                                                            </tr>
                                                        </thead>
                                                        <tbody class="bg-white divide-y divide-neutral-200">
                                                            <ng-container *ngFor="let row of table._editRows; let rowIdx = index; trackBy: trackByTableIndex">
                                                                <tr class="hover:bg-neutral-25 transition-colors" [ngClass]="getTableRowClass(d.id, table.tableName, rowIdx)">
                                                                    <td *ngFor="let col of getTableColumns(d?.type, table._editRows)" class="px-4 py-2 border-r border-neutral-200 last:border-r-0">
                                                                        <div class="relative">
                                                                            <input
                                                                                class="w-full border border-neutral-250 rounded px-2 py-1 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                                                [ngClass]="getTableCellInputClass(d.id, table.tableName, rowIdx, col)"
                                                                                [ngModel]="getConfidenceCellValue(row[col])"
                                                                                (ngModelChange)="setConfidenceCellValue(row, col, $event); onTableCellChange(d.id)"
                                                                                [ngModelOptions]="{ standalone: true }"
                                                                                placeholder="Enter value..." />

                                                                            <span *ngIf="getConfidenceCellConfidence(row[col]) !== null"
                                                                                  class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                                                                                  [ngClass]="getConfidenceBadgeClass(getConfidenceCellConfidence(row[col]))">
                                                                                {{ formatConfidencePercent(getConfidenceCellConfidence(row[col])) }}
                                                                            </span>
                                                                        </div>
                                                                    </td>
                                                                    <td class="px-2 py-2 text-right align-middle">
                                                                        <i class="text-sm" [ngClass]="getTableRowStatusIconClass(d.id, table.tableName, rowIdx)"></i>
                                                                    </td>
                                                                </tr>

                                                                <tr *ngIf="getTableRowMessages(d.id, table.tableName, rowIdx).length">
                                                                    <td class="px-4 pb-3" [attr.colspan]="getTableColumns(d?.type, table._editRows).length + 1">
                                                                        <div class="text-xs space-y-1 mt-1">
                                                                            <div *ngFor="let msg of getTableRowMessages(d.id, table.tableName, rowIdx)" [ngClass]="getFieldMessageClass(msg.severity)">
                                                                                {{ msg.message }}
                                                                            </div>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            </ng-container>
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div *ngIf="isTableDataArrayOfStrings(table._editRows)" class="border border-neutral-200 rounded-lg bg-white">
                                                    <ul class="divide-y divide-neutral-200">
                                                        <li *ngFor="let item of table._editRows; let itemIdx = index; trackBy: trackByItemIndex" class="px-4 py-3 hover:bg-neutral-25 transition-colors flex items-center gap-2">
                                                            <div class="relative flex-1 w-full">
                                                                <input
                                                                    class="w-full border border-neutral-250 rounded px-3 py-2 pr-9 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                                    [ngClass]="getTableCellInputClass(d.id, table.tableName, itemIdx, 'value')"
                                                                    [ngModel]="getConfidenceCellValue(table._editRows[itemIdx])"
                                                                    (ngModelChange)="setConfidenceListItemValue(table._editRows, itemIdx, $event); onTableCellChange(d.id)"
                                                                    [ngModelOptions]="{ standalone: true }"
                                                                    placeholder="Enter value..." />

                                                                <span *ngIf="getConfidenceCellConfidence(table._editRows[itemIdx]) !== null"
                                                                      class="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] px-1.5 py-0.5 rounded font-semibold"
                                                                      [ngClass]="getConfidenceBadgeClass(getConfidenceCellConfidence(table._editRows[itemIdx]))">
                                                                    {{ formatConfidencePercent(getConfidenceCellConfidence(table._editRows[itemIdx])) }}
                                                                </span>
                                                            </div>
                                                            <i class="text-sm" [ngClass]="getTableRowStatusIconClass(d.id, table.tableName, itemIdx)"></i>
                                                        </li>
                                                    </ul>
                                                </div>
                                            </div>
                                        </div>
                                        </div>
                                    </div>
                                </ng-container>
                            </div>
                        </div>

                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mt-4" *ngIf="!getDocumentsForReview().length">
                            <p class="text-neutral-600 text-center">No documents uploaded yet. Upload documents in the "Documents" tab to see parsed data.</p>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 4: Activity -->
                    <p-tabPanel header="Activity">
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <div class="flex items-center justify-between mb-4">
                                <div>
                                    <h3 class="text-lg font-semibold">Activity</h3>
                                    <p class="text-sm text-neutral-600">Timeline of shipment events (uploads, parsing, reviews, generated PDFs).</p>
                                </div>
                                <button
                                    class="text-sm px-3 py-2 rounded border border-neutral-250 hover:bg-neutral-50 disabled:opacity-50"
                                    (click)="loadActivity()"
                                    [disabled]="isLoadingActivity">
                                    {{ isLoadingActivity ? 'Refreshing…' : 'Refresh' }}
                                </button>
                            </div>

                            <div *ngIf="activityError" class="mb-4 border border-red-200 bg-red-50 text-red-800 rounded p-3 text-sm">
                                {{ activityError }}
                            </div>

                            <div *ngIf="isLoadingActivity" class="text-sm text-neutral-600">
                                Loading activity…
                            </div>

                            <div *ngIf="!isLoadingActivity && (!activity || activity.length === 0)" class="text-sm text-neutral-600">
                                No activity recorded yet.
                            </div>

                            <div *ngIf="!isLoadingActivity && activity && activity.length" class="overflow-x-auto">
                                <table class="min-w-full divide-y divide-neutral-200">
                                    <thead class="bg-neutral-50">
                                        <tr>
                                            <th class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider">#</th>
                                            <th class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider">Activity</th>
                                            <th class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider">Status</th>
                                            <th class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider">Completed</th>
                                            <th class="px-4 py-3 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider">Executed By</th>
                                            <th class="px-4 py-3 text-right text-xs font-medium text-neutral-700 uppercase tracking-wider">Document</th>
                                        </tr>
                                    </thead>
                                    <tbody class="bg-white divide-y divide-neutral-200">
                                        <tr *ngFor="let a of activity; let i = index" class="hover:bg-neutral-25 transition-colors">
                                            <td class="px-4 py-3 text-sm text-neutral-700">{{ a.order ?? (i + 1) }}</td>
                                            <td class="px-4 py-3">
                                                <div class="text-sm font-medium text-neutral-900">{{ a.name || '—' }}</div>
                                            </td>
                                            <td class="px-4 py-3">
                                                <span class="text-xs px-2 py-1 rounded-full font-medium"
                                                      [ngClass]="{
                                                          'bg-green-100 text-green-800': a.status === 'COMPLETED',
                                                          'bg-red-100 text-red-800': a.status === 'FAILED',
                                                          'bg-yellow-100 text-yellow-800': a.status === 'SKIPPED',
                                                          'bg-neutral-100 text-neutral-700': a.status !== 'COMPLETED' && a.status !== 'FAILED' && a.status !== 'SKIPPED'
                                                      }">
                                                    {{ a.status || '—' }}
                                                </span>
                                            </td>
                                            <td class="px-4 py-3 text-sm text-neutral-700">
                                                {{ a.completedAt ? (a.completedAt | date: 'medium') : '—' }}
                                            </td>
                                            <td class="px-4 py-3 text-sm text-neutral-700">
                                                {{ a.executedByName || a.executedByEmail || '—' }}
                                            </td>
                                            <td class="px-4 py-3 text-right">
                                                <ng-container *ngIf="a.signedUrl; else noDoc">
                                                    <a
                                                        class="text-sm text-blue-600 hover:text-blue-800 underline"
                                                        [href]="a.signedUrl"
                                                        download>
                                                        Download
                                                    </a>
                                                </ng-container>
                                                <ng-template #noDoc>
                                                    <span class="text-sm text-neutral-400">—</span>
                                                </ng-template>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 5: Disposition Summary -->
                    <p-tabPanel header="Disposition Summary">
                        <!-- Aggregated Disposition View -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6" *ngIf="disposition">
                            <h3 class="text-lg font-semibold mb-4">Disposition Summary (Aggregated from Documents)</h3>
                            <p class="text-sm text-neutral-600 mb-4">This summary aggregates data from all uploaded and parsed documents.</p>
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                                <div class="border-1 border-neutral-150 rounded p-4">
                                    <div class="font-medium mb-2 text-lime-600">Project Details</div>
                                    <div class="text-sm"><span class="font-medium">ID:</span> {{ disposition.projectDetails?.projectId || '—' }}</div>
                                    <div class="text-sm"><span class="font-medium">Status:</span> {{ disposition.projectDetails?.projectStatus || 'Draft' }}</div>
                                    <div class="text-sm"><span class="font-medium">Assignee:</span> {{ disposition.projectDetails?.assignee?.name || '—' }}</div>
                                </div>
                                <div class="border-1 border-neutral-150 rounded p-4">
                                    <div class="font-medium mb-2 text-lime-600">Product Information</div>
                                    <div class="text-sm"><span class="font-medium">Customer:</span> {{ disposition.productInformation?.customer || '—' }}</div>
                                    <div class="text-sm"><span class="font-medium">Lot:</span> {{ disposition.productInformation?.lotNumber || '—' }}</div>
                                    <div class="text-sm"><span class="font-medium">Fabricator:</span> {{ disposition.productInformation?.fabricator || '—' }}</div>
                                </div>
                                <div class="border-1 border-neutral-150 rounded p-4">
                                    <div class="font-medium mb-2 text-lime-600">Receiving Details</div>
                                    <div class="text-sm"><span class="font-medium">Warehouse:</span> {{ disposition.receivingDetails?.warehouse || '—' }}</div>
                                    <div class="text-sm"><span class="font-medium">Receiving #:</span> {{ disposition.receivingDetails?.receivingNumber || '—' }}</div>
                                    <div class="text-sm"><span class="font-medium">Date:</span> {{ disposition.receivingDetails?.receivingDate ? (disposition.receivingDetails.receivingDate | date: 'mediumDate') : '—' }}</div>
                                </div>
                                <div class="border-1 border-neutral-150 rounded p-4">
                                    <div class="font-medium mb-2 text-lime-600">Documents</div>
                                    <div class="text-sm"><span class="font-medium">Total:</span> {{ disposition.documents?.length || 0 }}</div>
                                    <div class="text-sm text-neutral-600">{{ disposition.documents?.length ? 'Data extracted from ' + disposition.documents.length + ' document(s)' : 'No documents uploaded yet' }}</div>
                                </div>
                            </div>
                            <div *ngIf="disposition.documents?.length" class="space-y-4">
                                <div *ngFor="let d of disposition.documents; trackBy: trackByDocumentId" class="border-1 border-neutral-150 rounded p-4">
                                    <div class="flex items-center justify-between mb-2">
                                        <div class="font-medium">{{ d.type }} · {{ d.filename }}</div>
                                        <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer"
                                           (click)="downloadDocument(d.id, d.filename)">
                                            Download PDF
                                        </a>
                                    </div>
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        <div *ngFor="let kv of objectEntries(d.fields)" class="text-sm">
                                            <span class="text-neutral-600">{{ formatFieldKey(kv.key) }}:</span> {{ kv.value }}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 5: Deviations -->
                    <p-tabPanel header="Deviations">
                        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">

                            <!-- LEFT: Linked Deviation Records -->
                            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                                <div class="flex items-center justify-between mb-4">
                                    <h3 class="text-lg font-semibold">Linked Deviation Records</h3>
                                    <button
                                        class="text-xs px-3 py-1.5 rounded border border-neutral-300 hover:bg-neutral-50 flex items-center gap-1 disabled:opacity-50"
                                        (click)="loadLinkedDeviations()"
                                        [disabled]="loadingLinkedDeviations">
                                        <i class="pi pi-refresh" [ngClass]="{'pi-spin': loadingLinkedDeviations}"></i>
                                        Refresh
                                    </button>
                                </div>
                                <p class="text-xs text-neutral-500 mb-4">
                                    Quality deviations linked to this shipment, including those auto-created from parsed deviation documents.
                                </p>

                                <div *ngIf="loadingLinkedDeviations" class="text-sm text-neutral-500 flex items-center gap-2 py-4">
                                    <i class="pi pi-spin pi-spinner"></i> Loading deviations...
                                </div>

                                <div *ngIf="!loadingLinkedDeviations && linkedDeviations.length === 0" class="text-center py-6 text-neutral-500">
                                    <i class="pi pi-check-circle text-2xl mb-2 block text-emerald-300"></i>
                                    <p class="text-sm">No deviation records linked to this shipment</p>
                                </div>

                                <div *ngIf="!loadingLinkedDeviations && linkedDeviations.length > 0" class="space-y-3">
                                    <div *ngFor="let dev of linkedDeviations"
                                         class="border rounded-lg p-4 hover:bg-neutral-50 cursor-pointer transition-colors"
                                         (click)="navigateToDeviation(dev.id)">
                                        <div class="flex items-start justify-between">
                                            <div class="flex-1">
                                                <div class="flex items-center gap-3 mb-1">
                                                    <span class="font-mono font-medium text-lime-600">{{ dev.deviationNumber }}</span>
                                                    <span class="text-xs px-2 py-0.5 rounded font-medium"
                                                        [ngClass]="{
                                                            'bg-red-100 text-red-700': dev.status === 'Open',
                                                            'bg-amber-100 text-amber-700': dev.status === 'In Progress',
                                                            'bg-blue-100 text-blue-700': dev.status === 'Under Review',
                                                            'bg-green-100 text-green-700': dev.status === 'Closed',
                                                            'bg-neutral-100 text-neutral-600': dev.status === 'Cancelled'
                                                        }">
                                                        {{ dev.status }}
                                                    </span>
                                                    <span class="text-xs px-2 py-0.5 rounded font-medium"
                                                        [ngClass]="{
                                                            'bg-amber-50 text-amber-700': dev.source === 'Fabricator',
                                                            'bg-red-50 text-red-700': dev.source === 'TestLab',
                                                            'bg-blue-50 text-blue-700': dev.source === 'Internal'
                                                        }">
                                                        {{ dev.source === 'TestLab' ? 'Test Lab' : dev.source }}
                                                    </span>
                                                </div>
                                                <p *ngIf="dev.description" class="text-sm text-neutral-600 mt-1 line-clamp-2">{{ dev.description }}</p>
                                                <div class="flex gap-4 mt-2 text-xs text-neutral-500">
                                                    <span *ngIf="dev.dateOpened">Opened: {{ dev.dateOpened | date: 'mediumDate' }}</span>
                                                    <span *ngIf="dev.lotNumber">Lot: {{ dev.lotNumber }}</span>
                                                    <span *ngIf="dev.product?.productName">Product: {{ dev.product.productName }}</span>
                                                </div>
                                            </div>
                                            <i class="pi pi-chevron-right text-neutral-400 mt-1"></i>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- RIGHT: Possible Deviations or Reworks (AI Detection) -->
                            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                                <div class="flex items-center justify-between mb-4">
                                    <h3 class="text-lg font-semibold">Possible Deviations or Reworks</h3>
                                    <button
                                        class="text-xs px-3 py-1.5 rounded border border-neutral-300 hover:bg-neutral-50 flex items-center gap-1 disabled:opacity-50"
                                        (click)="regenerateDeviationDetection('mentions')"
                                        [disabled]="regeneratingDeviationMentions || loadingDeviationMentions">
                                        <i class="pi pi-refresh" [ngClass]="{'pi-spin': regeneratingDeviationMentions}"></i>
                                        Re-analyze
                                    </button>
                                </div>
                                <p class="text-xs text-neutral-500 mb-4">
                                    AI-detected deviation or rework references found within ingested documents.
                                </p>

                                <!-- Loading state -->
                                <div *ngIf="loadingDeviationMentions || regeneratingDeviationMentions" class="text-sm text-neutral-500 flex items-center gap-2 py-4">
                                    <i class="pi pi-spin pi-spinner"></i>
                                    {{ regeneratingDeviationMentions ? 'Analyzing documents...' : 'Loading results...' }}
                                </div>

                                <!-- No results / not yet analyzed -->
                                <ng-container *ngIf="!loadingDeviationMentions && !regeneratingDeviationMentions">
                                    <div *ngIf="!deviationDetectionMentions || deviationDetectionMentions.status === 'pending'"
                                         class="text-center py-6 text-neutral-500">
                                        <i class="pi pi-search text-2xl mb-2 block text-neutral-300"></i>
                                        <p class="text-sm">No analysis run yet. Click Re-analyze to scan documents.</p>
                                    </div>

                                    <div *ngIf="deviationDetectionMentions?.status === 'failed'"
                                         class="text-center py-6 text-neutral-500">
                                        <i class="pi pi-exclamation-triangle text-2xl mb-2 block text-amber-400"></i>
                                        <p class="text-sm">Analysis failed. Click Re-analyze to try again.</p>
                                    </div>

                                    <div *ngIf="deviationDetectionMentions?.status === 'completed'">
                                        <!-- AI Summary -->
                                        <div *ngIf="deviationDetectionMentions.aiSummary" class="bg-neutral-50 border rounded-lg p-3 mb-4">
                                            <p class="text-xs text-neutral-600">{{ deviationDetectionMentions.aiSummary }}</p>
                                        </div>

                                        <!-- Empty results -->
                                        <div *ngIf="!deviationDetectionMentions.deviationsFound?.length" class="text-center py-6 text-neutral-500">
                                            <i class="pi pi-check-circle text-2xl mb-2 block text-emerald-300"></i>
                                            <p class="text-sm">No deviation or rework references detected in documents.</p>
                                        </div>

                                        <!-- Results list -->
                                        <div *ngIf="deviationDetectionMentions.deviationsFound?.length" class="space-y-3">
                                            <div *ngFor="let item of deviationDetectionMentions.deviationsFound"
                                                 class="border rounded-lg p-4 transition-colors">
                                                <div class="flex items-start justify-between mb-2">
                                                    <div class="flex items-center gap-2 flex-wrap">
                                                        <span class="text-xs px-2 py-0.5 rounded font-medium"
                                                            [ngClass]="{
                                                                'bg-red-100 text-red-700': item.severity === 'critical',
                                                                'bg-orange-100 text-orange-700': item.severity === 'high',
                                                                'bg-amber-100 text-amber-700': item.severity === 'medium',
                                                                'bg-blue-100 text-blue-700': item.severity === 'low'
                                                            }">
                                                            {{ item.severity | titlecase }}
                                                        </span>
                                                        <span *ngIf="item.deviationNumber" class="font-mono text-xs text-lime-600 font-medium">
                                                            {{ item.deviationNumber }}
                                                        </span>
                                                        <span *ngIf="item.deviationStatus" class="text-xs text-neutral-500">
                                                            ({{ item.deviationStatus }})
                                                        </span>
                                                    </div>
                                                    <span class="text-xs px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-500 whitespace-nowrap ml-2">
                                                        {{ (item.confidence * 100) | number:'1.0-0' }}%
                                                    </span>
                                                </div>
                                                <p class="text-sm font-medium text-neutral-800 mb-1">{{ item.title }}</p>
                                                <p class="text-sm text-neutral-600 line-clamp-2">{{ item.description }}</p>
                                                <div *ngIf="item.documentsInvolved?.length" class="mt-2 text-xs text-neutral-500">
                                                    Documents: {{ item.documentsInvolved.join(', ') }}
                                                </div>
                                                <p *ngIf="item.recommendation" class="mt-2 text-xs text-neutral-500 italic">
                                                    {{ item.recommendation }}
                                                </p>
                                            </div>
                                        </div>

                                        <!-- Analyzed timestamp -->
                                        <p *ngIf="deviationDetectionMentions.analyzedAt" class="text-xs text-neutral-400 mt-4 text-right">
                                            Last analyzed: {{ deviationDetectionMentions.analyzedAt | date: 'medium' }}
                                        </p>
                                    </div>
                                </ng-container>
                            </div>

                        </div>
                    </p-tabPanel>

                    <!-- Tab 6: Validations -->
                    <p-tabPanel header="Validations">
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <qc-validation-display
                                [shipmentId]="s.id"
                                [showRefreshButton]="true"
                                [showHeader]="true"
                                [showIssues]="true"
                                [showSuggestions]="true"
                                [refreshTrigger]="shipmentValidationRefreshTrigger">
                            </qc-validation-display>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 7: Document Comparison -->
                    <p-tabPanel header="Document Comparison" leftIcon="pi pi-arrows-h">
                        <div class="space-y-6">
                            <!-- Document Selection -->
                            <div class="border-1 border-neutral-150 rounded-lg p-6">
                                <h3 class="text-lg font-semibold mb-4">Select Documents to Compare</h3>
                                <p class="text-sm text-gray-600 mb-4">Choose exactly 2 disposition documents to compare their parsed fields and extracted data.</p>

                                <div *ngIf="availableDocumentsForComparison.length === 0" class="text-center py-8 text-gray-500">
                                    <i class="pi pi-info-circle text-4xl mb-2"></i>
                                    <p>No parsed documents available for comparison.</p>
                                    <p class="text-sm">Documents must be successfully processed before they can be compared.</p>
                                </div>

                                <div *ngIf="availableDocumentsForComparison.length > 0" class="space-y-4">
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div *ngFor="let doc of availableDocumentsForComparison"
                                             class="border-2 rounded-lg p-4 cursor-pointer transition-all"
                                             [ngClass]="{
                                                 'border-lime-500 bg-lime-50': selectedComparisonDocs.includes(doc.id),
                                                 'border-gray-200 hover:border-gray-300': !selectedComparisonDocs.includes(doc.id)
                                             }"
                                             (click)="toggleDocumentSelection(doc.id)">
                                            <div class="flex items-start justify-between">
                                                <div class="flex-1">
                                                    <div class="flex items-center gap-2 mb-1">
                                                        <i class="pi pi-file text-lime-600"></i>
                                                        <span class="font-semibold text-sm">{{ doc.filename }}</span>
                                                    </div>
                                                    <div class="text-xs text-gray-600 space-y-1">
                                                        <div>Type: {{ doc.type }}</div>
                                                        <div>Fields: {{ doc.fieldCount }}</div>
                                                        <div *ngIf="doc.confidence">Confidence: {{ (doc.confidence * 100).toFixed(1) }}%</div>
                                                    </div>
                                                </div>
                                                <div *ngIf="selectedComparisonDocs.includes(doc.id)"
                                                     class="flex-shrink-0 w-6 h-6 bg-lime-500 rounded-full flex items-center justify-center">
                                                    <i class="pi pi-check text-white text-xs"></i>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div class="flex items-center justify-between pt-4 border-t border-gray-200">
                                        <span class="text-sm text-gray-600">{{ selectedComparisonDocs.length }} of 2 documents selected</span>
                                        <div class="flex gap-2">
                                            <p-button
                                                label="Clear Selection"
                                                icon="pi pi-times"
                                                severity="secondary"
                                                variant="outlined"
                                                (click)="selectedComparisonDocs = []"
                                                [disabled]="selectedComparisonDocs.length === 0">
                                            </p-button>
                                            <p-button
                                                label="Compare Documents"
                                                icon="pi pi-arrows-h"
                                                (click)="compareSelectedDocuments()"
                                                [disabled]="selectedComparisonDocs.length !== 2">
                                            </p-button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Comparison Results -->
                            <div *ngIf="comparisonResult" class="space-y-6">
                                <!-- Side-by-Side Documents -->
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <!-- Document 1 -->
                                    <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white">
                                        <div class="flex items-center justify-between mb-4">
                                            <h3 class="text-lg font-semibold text-gray-900">Document 1</h3>
                                            <span class="text-xs bg-blue-100 text-blue-700 px-3 py-1 rounded-full">
                                                {{ comparisonResult.document1?.type || 'Unknown' }}
                                            </span>
                                        </div>
                                        <div class="space-y-3">
                                            <div>
                                                <label class="text-xs text-gray-500 uppercase">Filename</label>
                                                <p class="text-sm font-medium text-gray-900">{{ comparisonResult.document1?.filename }}</p>
                                            </div>
                                            <div *ngIf="comparisonResult.document1?.confidence">
                                                <label class="text-xs text-gray-500 uppercase">Confidence</label>
                                                <p class="text-sm text-gray-900">{{ (comparisonResult.document1.confidence * 100).toFixed(1) }}%</p>
                                            </div>
                                            <div class="flex gap-2 pt-3">
                                                <button class="flex-1 px-3 py-2 bg-lime-600 text-white text-sm rounded hover:bg-lime-700 transition-colors"
                                                        (click)="downloadDocument(comparisonResult.document1?.id, comparisonResult.document1?.filename)"
                                                        [disabled]="!comparisonResult.document1?.id">
                                                    <i class="pi pi-download mr-2"></i> Download
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Document 2 -->
                                    <div class="border-1 border-neutral-150 rounded-lg p-6 bg-white">
                                        <div class="flex items-center justify-between mb-4">
                                            <h3 class="text-lg font-semibold text-gray-900">Document 2</h3>
                                            <span class="text-xs bg-purple-100 text-purple-700 px-3 py-1 rounded-full">
                                                {{ comparisonResult.document2?.type || 'Unknown' }}
                                            </span>
                                        </div>
                                        <div class="space-y-3">
                                            <div>
                                                <label class="text-xs text-gray-500 uppercase">Filename</label>
                                                <p class="text-sm font-medium text-gray-900">{{ comparisonResult.document2?.filename }}</p>
                                            </div>
                                            <div *ngIf="comparisonResult.document2?.confidence">
                                                <label class="text-xs text-gray-500 uppercase">Confidence</label>
                                                <p class="text-sm text-gray-900">{{ (comparisonResult.document2.confidence * 100).toFixed(1) }}%</p>
                                            </div>
                                            <div class="flex gap-2 pt-3">
                                                <button class="flex-1 px-3 py-2 bg-lime-600 text-white text-sm rounded hover:bg-lime-700 transition-colors"
                                                        (click)="downloadDocument(comparisonResult.document2?.id, comparisonResult.document2?.filename)"
                                                        [disabled]="!comparisonResult.document2?.id">
                                                    <i class="pi pi-download mr-2"></i> Download
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- AI Summary (Moved to Top) -->
                                <div class="border-1 border-neutral-150 rounded-lg p-6 bg-gradient-to-r from-lime-50 to-white shadow-sm">
                                    <div class="flex items-start gap-4">
                                        <div class="flex-shrink-0 w-12 h-12 bg-lime-500 rounded-full flex items-center justify-center">
                                            <i class="pi pi-sparkles text-white text-xl"></i>
                                        </div>
                                        <div class="flex-1">
                                            <h3 class="text-lg font-semibold text-gray-900 mb-2">
                                                AI-Powered Analysis
                                            </h3>
                                            <p class="text-gray-700 leading-relaxed">{{ comparisonResult.aiSummary }}</p>

                                            <div *ngIf="comparisonResult.keyDifferences && comparisonResult.keyDifferences.length > 0" class="mt-4">
                                                <h4 class="text-sm font-semibold text-gray-800 mb-2">Key Differences:</h4>
                                                <ul class="space-y-1">
                                                    <li *ngFor="let diff of comparisonResult.keyDifferences" class="text-sm text-gray-700 flex items-start gap-2">
                                                        <span class="text-red-500 flex-shrink-0 mt-1">•</span>
                                                        <span>{{ diff }}</span>
                                                    </li>
                                                </ul>
                                            </div>

                                            <div *ngIf="comparisonResult.recommendations && comparisonResult.recommendations.length > 0" class="mt-4">
                                                <h4 class="text-sm font-semibold text-gray-800 mb-2">Recommendations:</h4>
                                                <ul class="space-y-1">
                                                    <li *ngFor="let rec of comparisonResult.recommendations" class="text-sm text-gray-700 flex items-start gap-2">
                                                        <span class="text-lime-600 flex-shrink-0 mt-1">✓</span>
                                                        <span>{{ rec }}</span>
                                                    </li>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Field-by-Field Comparison (Only if fields exist) -->
                                <div *ngIf="comparisonResult.fieldComparisons && comparisonResult.fieldComparisons.length > 0"
                                     class="border-1 border-neutral-150 rounded-lg p-6">
                                    <h3 class="text-lg font-semibold mb-4">Field-by-Field Comparison</h3>
                                    <div class="space-y-2 max-h-[600px] overflow-y-auto">
                                        <div *ngFor="let comparison of comparisonResult.fieldComparisons"
                                             class="border-1 rounded-lg p-4"
                                             [ngClass]="{
                                                 'border-gray-200 bg-white': comparison.status === 'identical',
                                                 'border-amber-200 bg-amber-50': comparison.status === 'different',
                                                 'border-red-200 bg-red-50': comparison.status === 'missing_in_doc1' || comparison.status === 'missing_in_doc2'
                                             }">
                                            <div class="flex items-start justify-between">
                                                <div class="flex-1">
                                                    <div class="flex items-center gap-2 mb-2">
                                                        <span class="font-semibold text-gray-900">{{ comparison.field }}</span>
                                                        <span *ngIf="comparison.status === 'identical'" class="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
                                                            <i class="pi pi-check"></i> Identical
                                                        </span>
                                                        <span *ngIf="comparison.status === 'different'" class="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
                                                            <i class="pi pi-exclamation-triangle"></i> Different
                                                        </span>
                                                        <span *ngIf="comparison.status === 'missing_in_doc1'" class="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                                                            <i class="pi pi-times"></i> Missing in Doc 1
                                                        </span>
                                                        <span *ngIf="comparison.status === 'missing_in_doc2'" class="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">
                                                            <i class="pi pi-times"></i> Missing in Doc 2
                                                        </span>
                                                    </div>

                                                    <div class="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label class="text-xs text-gray-500 uppercase">Document 1</label>
                                                            <div class="text-sm text-gray-900 mt-1">
                                                                {{ formatComparisonValue(comparison.doc1Value) }}
                                                                <span *ngIf="comparison.doc1Confidence" class="text-xs text-gray-500 ml-2">
                                                                    ({{ (comparison.doc1Confidence * 100).toFixed(1) }}%)
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label class="text-xs text-gray-500 uppercase">Document 2</label>
                                                            <div class="text-sm text-gray-900 mt-1">
                                                                {{ formatComparisonValue(comparison.doc2Value) }}
                                                                <span *ngIf="comparison.doc2Confidence" class="text-xs text-gray-500 ml-2">
                                                                    ({{ (comparison.doc2Confidence * 100).toFixed(1) }}%)
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div *ngIf="comparison.difference" class="mt-2 text-sm text-amber-700 bg-amber-100 p-2 rounded">
                                                        <i class="pi pi-info-circle"></i> {{ comparison.difference }}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div *ngIf="loadingComparison" class="flex justify-center py-8">
                                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-600"></div>
                            </div>
                        </div>
                    </p-tabPanel>
                </p-tabView>
            </ng-container>
        </div>
    `,
})
export class ReleaseDetailComponent implements OnInit, OnDestroy {
    private readonly http = inject(HttpClient);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly dialogService = inject(DialogService);
    private readonly validationService = inject(ValidationService);
    private readonly primeDialogService = inject(PrimeDialogService);
    private readonly mlJobStatusService = inject(MLJobStatusService);
    private readonly messageService = inject(MessageService);
    private readonly ngZone = inject(NgZone);

    @ViewChildren(ValidationDisplayComponent) validationDisplays!: QueryList<ValidationDisplayComponent>;

    id = '';
    shipment: ShipmentDetail | null = null;
    projectStatusOptions = [
        { label: 'Draft', value: 'Draft' },
        { label: 'In Progress', value: 'In Progress' },
        { label: 'Pending Review', value: 'Pending Review' },
        { label: 'Completed', value: 'Completed' },
        { label: 'On Hold', value: 'On Hold' },
    ];
    private pollingInterval: any = null;
    mockParsed: any = null;
    documentType = 'Other';
    validationMessages: string[] = [];
    parsedSnapshots: Array<{ type: string; filename?: string; preview?: string }> = [];
    assigneeUserId = '';
    assigneeRole = UserRole.QC_OFFICER;
    assigneeOptions: { label: string; value: string; role: string }[] = [];
    assignees: string[] = [];
    pendingFile: File | null = null;
    selectedFileName = '';
    isUploading = false;  // Track upload state
    parsedFields: Record<string, Array<{ fieldKey: string; _edit: any; _original: any; isAccepted: boolean; confidence?: number }>> = {};
    fieldsChanged: Record<string, boolean> = {};  // Track if document fields have been modified
    fieldsAccepted: Record<string, boolean> = {};  // Track if document fields have been accepted
    cancellingDocuments = new Set<string>();  // Track documents being cancelled
    parsedTables: Record<string, Array<{ tableName: string; rows: any[]; _editRows: any[]; _originalRows: any[]; isAccepted: boolean }>> = {};

    documentValidationSummaries: Record<string, ValidationSummary> = {};
    private validationIssuesByFieldKey: Record<string, Record<string, ValidationIssue[]>> = {};

    isRevalidatingAll = false;
    isAcceptingDocument: Record<string, boolean> = {};
    validationBadgeRefreshTrigger: Record<string, number> = {};
    shipmentValidationRefreshTrigger = 0;
    tablesChanged: Record<string, boolean> = {};  // Track if document tables have been modified
    tablesAccepted: Record<string, boolean> = {};  // Track if document tables have been accepted
    expandedReplacedDocs: Record<string, boolean> = {};  // Track which documents have their previous versions expanded
    expandedReviewDocs: Record<string, boolean> = {};
    expandedCoaCategories: Record<string, boolean> = {};  // Track which COA category accordions are expanded
    disposition: any = null;
    canExport = false;

    activity: Array<{
        id: string;
        name: string;
        status: string;
        order?: number;
        completedAt?: string | Date | null;
        executedByEmail?: string | null;
        executedByName?: string | null;
        signedUrl?: string | null;
        storageUri?: string | null;
    }> = [];
    isLoadingActivity = false;
    activityError: string | null = null;

    // Receiving Report specific
    pendingReceivingReportFile: File | null = null;
    receivingReportFileName = '';
    isUploadingReceivingReport = false;
    firstDocumentType = 'ReceivingInspectionForm'; // Default to Receiving Report
    uploadedFirstDocumentType: string | null = null; // Track which document was actually uploaded first

    // Sample Request generation
    generatingSampleRequest = false;
    sampleRequestPdfExists = false;
    sampleRequestPdfUrl: string | null = null;
    checkingSampleRequestPdf = false;

    // Test Request generation
    generatingTestRequest = false;
    testRequestPdfExists = false;
    testRequestPdfUrl: string | null = null;
    checkingTestRequestPdf = false;
    // Overview PDF export
    isExportingOverview = false;
    isDownloadingAll = false;

    // Packaging Inspection generation
    generatingPackagingInspection = false;
    packagingInspectionPdfExists = false;
    packagingInspectionPdfUrl: string | null = null;
    checkingPackagingInspectionPdf = false;

    // Tab management
    activeTabIndex: number = 0;

    // Document Comparison
    availableDocumentsForComparison: any[] = [];
    selectedComparisonDocs: string[] = [];
    comparisonResult: any = null;
    loadingComparison = false;

    // Deviation Detection
    deviationDetectionMentions: any = null;
    deviationDetectionCrossDoc: any = null;
    loadingDeviationMentions = false;
    loadingDeviationCrossDoc = false;
    regeneratingDeviationMentions = false;
    regeneratingDeviationCrossDoc = false;
    activeDeviationTab: 'mentions' | 'cross_document' = 'mentions';

    // Linked Deviations
    linkedDeviations: any[] = [];
    loadingLinkedDeviations = false;

    // Document Provision Data
    documentProvision: any = {
        // Original fields with file upload
        warehouseReceivingReportStatus: 'N/A',
        warehouseReceivingReportDocumentId: null,
        fabCoaStatus: 'N/A',
        fabCoaDocumentId: null,
        fabCocStatus: 'N/A',
        fabCocDocumentId: null,
        fabComStatus: 'N/A',
        fabComDocumentId: null,
        hcGroup2Status: 'N/A',
        hcGroup2DocumentId: null,
        hcGroup3Status: 'N/A',
        hcGroup3DocumentId: null,
        hcGroup4Status: 'N/A',
        hcGroup4DocumentId: null,
        batchCertificateStatus: 'N/A',
        batchCertificateDocumentId: null,
        executedBatchRecordStatus: 'N/A',
        executedBatchRecordDocumentId: null,

        // Documents Provided - Additional fields
        previouslyReviewedStatus: 'N/A',
        previouslyReviewedRef: 'N/A',
        // Multi-deviation arrays (replaces flat fabricator deviation/rework/lab deviation fields)
        fabricatorDeviations: [] as Array<{ number: string; approved: string; details: string; documentId: string | null; isExtracted?: boolean }>,
        fabricatorReworks: [] as Array<{ number: string; approved: string; details: string; documentId: string | null; isExtracted?: boolean }>,
        warehouseReceivingApprovedStatus: 'N/A',
        warehouseReceivingDetails: 'N/A',
        temperatureDataApprovedStatus: 'N/A',
        temperatureDataDetails: 'N/A',

        // Testing Requirements fields
        exemptFromTestingStatus: 'N/A',
        fullTestingStatus: 'N/A',
        fullTestingAcceptableStatus: 'N/A',
        fullTestingAcceptableDocumentId: null,
        annualConfirmatoryStatus: 'N/A',
        annualConfirmatoryAcceptableStatus: 'N/A',
        annualConfirmatoryAcceptableDocumentId: null,
        identityTestingStatus: 'N/A',
        identityTestingAcceptableStatus: 'N/A',
        identityTestingAcceptableDocumentId: null,
        dinAcceptableStatus: 'N/A',
        packagingInspectionStatus: 'N/A',
        packagingInspectionDetails: 'N/A',
        packagingInspectionDocumentIds: [] as string[], // Changed to array for multiple images
        physicalInspectionChecklistStatus: 'N/A',
        physicalInspectionChecklistDocumentId: null,

        // Disposition fields
        labDeviations: [] as Array<{ number: string; approved: string; details: string; documentId: string | null; isExtracted?: boolean }>,
        deviationsClosedStatus: 'N/A',
        dispositionComments: 'N/A'
    };

    // Pending files for document provision uploads
    pendingProvisionFiles: Record<string, File | null> = {};
    removingProvisionDocuments: Record<string, boolean> = {};

    // Upload status tracking for provision documents
    provisionUploadStatus: Record<string, { uploading: boolean; documentId?: string; status?: string }> = {};

    // Multi-image upload tracking for packaging inspection
    multiImageUploads: Record<string, {
        files: Array<{
            file: File;
            name: string;
            status: 'pending' | 'uploading' | 'processing' | 'completed' | 'error';
            progress: number;
            documentId: string | null;
            error: string | null;
        }>;
        totalFiles: number;
        completedFiles: number;
    }> = {};

    // Document type mapping for provision fields (all with LLM processing)
    provisionDocumentTypeMapping: Record<string, string> = {
        'warehouseReceivingReportStatus': 'ReceivingInspectionForm',
        'fabCoaStatus': 'CertificateOfAnalysis',
        'fabCocStatus': 'CertificateOfConformance',
        'fabComStatus': 'CertificateOfManufacture',
        'packagingInspectionStatus': 'PhysicalInspectionPhoto',
        'physicalInspectionChecklistStatus': 'PhysicalInspectionChecklist',
        'hcGroup2Status': 'HealthGroupReleaseLetter',
        'hcGroup3Status': 'HealthGroupReleaseLetter',
        'hcGroup4Status': 'HealthGroupReleaseLetter',
        'batchCertificateStatus': 'BatchCertificate',
        'executedBatchRecordStatus': 'ExecutedBatchRecord', // Now uses LLM processing too
        // Testing category COA documents
        'fullTestingAcceptableStatus': 'CertificateOfAnalysis',
        'annualConfirmatoryAcceptableStatus': 'CertificateOfAnalysis',
        'identityTestingAcceptableStatus': 'CertificateOfAnalysis'
    };

    // Testing category mapping for CertificateOfAnalysis documents
    testingCategoryMapping: Record<string, string> = {
        'fabCoaStatus': 'RELEASE',
        'fullTestingAcceptableStatus': 'FULL',
        'annualConfirmatoryAcceptableStatus': 'CONFIRMATORY',
        'identityTestingAcceptableStatus': 'IDENTITY'
    };

    // Auto-save status indicator
    provisionSaveStatus: 'idle' | 'saving' | 'saved' | 'error' = 'idle';

    // CertificateOfAnalysis field filtering and custom labels
    coaHiddenFields: string[] = [
        'metadata.approval_date',
        'metadata.analysis_date',
        'metadata.authorized_signatory.name',
        'metadata.authorized_signatory.title',
        'metadata.reference_number',
        'metadata.issue_date',
        'metadata.comments'
    ];

    coaCustomLabels: Record<string, string> = {
        'metadata.batch_lot_number': 'Lot Number',
        'metadata.expiration_date': 'Expiry Date'
    };

    qcoReviewFields = [
        { label: 'QCI Customer', documentType: 'ReceivingInspectionForm', fieldKey: 'report_metadata.client_supplier_shipper' },
        { label: 'Receiving Date', documentType: 'ReceivingInspectionForm', fieldKey: 'report_metadata.date_of_receipt', isDate: true },
        { label: 'Receiving#', documentType: 'ReceivingInspectionForm', fieldKey: 'report_metadata.document_number' },
        { label: 'Brand, Product Name, Size', useProduct: true, productField: 'productName', documentType: 'BatchCertificate', fieldKey: 'product_information.product_name' },
        { label: 'Product Item Code', useProduct: true, productField: 'clientProductNumber', documentType: 'CertificateOfAnalysis', fieldKey: 'metadata.product_name' },
        { label: 'DIN/NPN?', useProduct: true, productField: 'dinNpn', isDINToggle: true, documentType: 'BatchCertificate', fieldKey: 'regulatory_and_customer_information.marketing_authorization_number' },
        { label: 'DIN/NPN#', useProduct: true, productField: 'dinNpn', documentType: 'BatchCertificate', fieldKey: 'regulatory_and_customer_information.marketing_authorization_number' },
        { label: 'Lot#', searchAllDocs: true, fieldKeys: ['batch_lot_number', 'manufacturer_lot_number', 'lot_batch_number', 'lot_number'] },
        { label: 'Fabricator', searchAllDocs: true, fieldKeys: ['fabricator_name', 'manufacturer_name'] },
        { label: 'Warehouse', searchAllDocs: true, fieldKeys: ['manufacturer_address', 'site_address'] }
    ];

    documentsProvidedFields: ProvisionFieldConfig[] = [
        { label: 'Warehouse Receiving Report', fieldKey: 'warehouseReceivingReportStatus', provisionField: true },
        { label: "Fabricator's/Manufacturer's C of A", fieldKey: 'fabCoaStatus', provisionField: true },
        { label: "Fabricator's/Manufacturer's C of C", fieldKey: 'fabCocStatus', provisionField: true },
        { label: "Fabricator's/Manufacturer's C of M", fieldKey: 'fabComStatus', provisionField: true },
        { label: 'HC Group 2 Lot Release Letter', fieldKey: 'hcGroup2Status', provisionField: true },
        { label: 'HC Group 3 Lot Release Letter', fieldKey: 'hcGroup3Status', provisionField: true },
        { label: 'HC Group 4 Faxback', fieldKey: 'hcGroup4Status', provisionField: true },
        { label: 'Batch Certificate', fieldKey: 'batchCertificateStatus', provisionField: true },
        { label: 'Executed Batch Record', fieldKey: 'executedBatchRecordStatus', provisionField: true },
        { label: 'Previously Reviewed?', fieldKey: 'previouslyReviewedStatus', provisionField: true, noFileUpload: true },
        { label: 'Reference # of previously reviewed', fieldKey: 'previouslyReviewedRef', inputField: true, inputType: 'text' },
        // Fabricator Deviations and Reworks are now rendered as dynamic repeatable sections (not in this array)
        { label: 'Warehouse Receiving Report(s), Shipment Condition and Trailer Inspection Assessed and Approved', fieldKey: 'warehouseReceivingApprovedStatus', provisionField: true, noFileUpload: true },
        { label: 'If Warehouse Receiving Reports, Shipment Condition and Trailer Inspection are Not Acceptable Provide Details', fieldKey: 'warehouseReceivingDetails', inputField: true, inputType: 'textarea' },
        { label: 'Temperature Data Loggers Information Assessed and Approved?', fieldKey: 'temperatureDataApprovedStatus', provisionField: true, noFileUpload: true },
        { label: 'If Temperature Data Loggers Not Approved Provide Details', fieldKey: 'temperatureDataDetails', inputField: true, inputType: 'textarea' }
    ];

    testingRequirementsFields: ProvisionFieldConfig[] = [
        { label: 'Exempt from Identity and Confirmatory Testing?', fieldKey: 'exemptFromTestingStatus', provisionField: true, noFileUpload: true },
        { label: 'Full testing', fieldKey: 'fullTestingStatus', provisionField: true, noFileUpload: true },
        { label: 'Full testing Available and Acceptable?', fieldKey: 'fullTestingAcceptableStatus', provisionField: true },
        { label: 'Annual Confirmatory', fieldKey: 'annualConfirmatoryStatus', provisionField: true, noFileUpload: true },
        { label: 'Annual Confirmatory Available and Acceptable', fieldKey: 'annualConfirmatoryAcceptableStatus', provisionField: true },
        { label: 'Identity Testing', fieldKey: 'identityTestingStatus', provisionField: true, noFileUpload: true },
        { label: 'Identity Testing Available and Acceptable?', fieldKey: 'identityTestingAcceptableStatus', provisionField: true },
        { label: 'Unique Identifier (DIN) Available and Acceptable?', fieldKey: 'dinAcceptableStatus', provisionField: true, noFileUpload: true },
        { label: 'Packaging Inspection Available and Acceptable?', fieldKey: 'packagingInspectionStatus', provisionField: true, multipleImages: true, acceptedFileTypes: 'image/png,image/jpeg,image/jpg' },
        { label: 'Physical Inspection Checklist (QR-014) available?', fieldKey: 'physicalInspectionChecklistStatus', provisionField: true, acceptedFileTypes: 'application/pdf' },
        { label: 'If Packaging Inspection not Available and Acceptable provide details', fieldKey: 'packagingInspectionDetails', inputField: true, inputType: 'textarea' }
    ];

    expiryDateFields = [
        { label: 'Date of Manufacture', customLogic: 'getManufacturingDate', isDate: true },
        { label: 'Shelf Life (months)', customLogic: 'getShelfLifeMonths' },
        { label: 'Calculated Expiry Date', customLogic: 'getCalculatedExpiryDate', isDate: true },
        { label: 'Expiry Date on Product', customLogic: 'getExpiryDateShown', isDate: true }
    ];

    // Store calculated values for validation
    private manufacturingDate: Date | null = null;
    private shelfLifeMonths: number | null = null;
    private calculatedExpiryDate: Date | null = null;
    private expiryDateShown: Date | null = null;

    dispositionFields: ProvisionFieldConfig[] = [
        // Lab Deviations are now rendered as dynamic repeatable section (not in this array)
        { label: 'Deviations Closed?', fieldKey: 'deviationsClosedStatus', provisionField: true, noFileUpload: true },
        { label: 'Comments', fieldKey: 'dispositionComments', inputField: true, inputType: 'textarea' },
        { label: 'Quantity Dispositioned (specify units or cases)', fieldKey: 'quantityDispositioned', inputField: true, inputType: 'text' }
    ];

    ngOnInit(): void {
        this.id = this.route.snapshot.paramMap.get('id') || '';
        this.load();
        this.loadActivity();
        this.loadDocumentProvision();
        this.loadAvailableDocumentsForComparison();
        this.loadDeviationDetection('mentions');
        this.loadDeviationDetection('cross_document');
        this.loadLinkedDeviations();
        this.startPolling();

        // Check for existing PDFs
        this.checkExistingSampleRequestPdf();
        this.checkExistingTestRequestPdf();
        this.checkExistingPackagingInspectionPdf();

    }

    getCoaCategoryLabel(category: string): string {
        switch (category) {
            case 'RELEASE': return 'Release';
            case 'FULL': return 'Full';
            case 'CONFIRMATORY': return 'Annual Confirmatory';
            case 'IDENTITY': return 'Identity';
            case 'UNCATEGORIZED': return 'Uncategorized';
            default: return category;
        }
    }

    getCoaCategoriesPresent(): string[] {
        const docs = this.getDocumentsForReview();
        const coaDocs = docs.filter(d => d.type === 'CertificateOfAnalysis');
        const categories = new Set<string>();

        coaDocs.forEach(doc => {
            const category = this.getCoaCategoryKey(doc) || 'RELEASE';
            categories.add(category);
        });

        const order = ['RELEASE', 'FULL', 'CONFIRMATORY', 'IDENTITY', 'UNCATEGORIZED'];
        return order.filter(cat => categories.has(cat));
    }

    getCoaDocumentsByCategory(category: string): DocumentDetail[] {
        const docs = this.getDocumentsForReview();
        return docs.filter(d => {
            if (d.type !== 'CertificateOfAnalysis') return false;
            const docCategory = this.getCoaCategoryKey(d) || 'RELEASE';
            return docCategory === category;
        }).sort((a: any, b: any) => {
            const aDate = new Date(a?.createdAt || a?.uploadedAt || 0).getTime();
            const bDate = new Date(b?.createdAt || b?.uploadedAt || 0).getTime();
            return aDate - bDate;
        });
    }

    getNonCoaDocuments(): DocumentDetail[] {
        const docs = this.getDocumentsForReview();
        return docs.filter(d => d.type !== 'CertificateOfAnalysis')
            .sort((a: any, b: any) => {
                const aDate = new Date(a?.createdAt || a?.uploadedAt || 0).getTime();
                const bDate = new Date(b?.createdAt || b?.uploadedAt || 0).getTime();
                return aDate - bDate;
            });
    }

    getCoaCategoryKey(doc: any): string | null {
        if (!doc || doc.type !== 'CertificateOfAnalysis') {
            return null;
        }

        return doc.testingCategory || 'RELEASE';
    }

    getDocumentsForReviewSortedByCoaCategory(): DocumentDetail[] {
        const docs = this.getDocumentsForReview();

        const order = ['RELEASE', 'FULL', 'CONFIRMATORY', 'IDENTITY', 'UNCATEGORIZED'];
        const orderIndex = new Map(order.map((k, idx) => [k, idx] as const));

        const isCoa = (d: any) => d?.type === 'CertificateOfAnalysis';
        const catKey = (d: any) => this.getCoaCategoryKey(d) || 'UNCATEGORIZED';

        return [...docs].sort((a: any, b: any) => {
            const aIsCoa = isCoa(a);
            const bIsCoa = isCoa(b);

            if (aIsCoa && !bIsCoa) return -1;
            if (!aIsCoa && bIsCoa) return 1;

            if (aIsCoa && bIsCoa) {
                const ai = orderIndex.get(catKey(a)) ?? 999;
                const bi = orderIndex.get(catKey(b)) ?? 999;
                if (ai !== bi) return ai - bi;
            }

            const aDate = new Date((a as any)?.createdAt || (a as any)?.uploadedAt || 0).getTime();
            const bDate = new Date((b as any)?.createdAt || (b as any)?.uploadedAt || 0).getTime();
            return aDate - bDate;
        });
    }

    shouldShowCoaCategoryHeader(doc: any, index: number): boolean {
        const category = this.getCoaCategoryKey(doc);
        if (!category) return false;

        if (index === 0) return true;

        const docs = this.getDocumentsForReviewSortedByCoaCategory();
        const prev = docs[index - 1] as any;
        const prevCategory = this.getCoaCategoryKey(prev);
        return prevCategory !== category;
    }

    async revalidateAllDocuments(): Promise<void> {
        if (!this.shipment || !Array.isArray(this.shipment.documents)) return;
        if (this.isRevalidatingAll) return;

        this.isRevalidatingAll = true;
        try {
            await firstValueFrom(this.validationService.validateShipment(this.shipment.id));

            const docs = this.getDocumentsForReview();
            for (const d of docs) {
                if (!d?.id) continue;
                if (d.displayStatus === 'Archived' || d.isProcessing) continue;

                this.validationService.clearDocumentCache(this.shipment.id, d.id);
                this.loadDocumentValidationSummary(d.id);
                this.reloadValidationForDocument(d.id);
                this.validationBadgeRefreshTrigger[d.id] = Date.now();
            }

            this.validationService.clearShipmentCache(this.shipment.id);
            this.reloadValidationForDocument(''); // reloads shipment-level display
        } catch (err) {
            console.error('Failed to revalidate shipment documents:', err);
        } finally {
            this.isRevalidatingAll = false;
        }
    }

    private loadDocumentValidationSummary(documentId: string): void {
        if (!this.id || !documentId) {
            return;
        }

        this.validationService.getDocumentValidationSummary(this.id, documentId).subscribe({
            next: (summary) => {
                this.documentValidationSummaries[documentId] = summary;
                this.validationIssuesByFieldKey[documentId] = this.buildIssuesByFieldKey(summary);
            },
            error: (err) => {
                console.error('Failed to load validation summary for document:', documentId, err);
            },
        });
    }

    private buildIssuesByFieldKey(summary: ValidationSummary): Record<string, ValidationIssue[]> {
        const map: Record<string, ValidationIssue[]> = {};
        for (const result of summary.results || []) {
            for (const issue of result.issues || []) {
                const key = String(issue.field || '').trim();
                if (!key) continue;
                map[key] = map[key] || [];
                map[key].push(issue);
            }
        }
        return map;
    }

    getFieldMessages(documentId: string, fieldKey: string): ValidationIssue[] {
        const msgs = this.validationIssuesByFieldKey?.[documentId]?.[fieldKey] || [];

        // Only show actionable messages inline
        const filtered = msgs.filter(m => m.severity === 'error' || m.severity === 'warning');

        // De-dupe repeated messages (can happen for row/table validations)
        const seen = new Set<string>();
        const unique: ValidationIssue[] = [];
        for (const m of filtered) {
            const k = `${m.severity}::${(m.message || '').trim()}`;
            if (!k.trim() || seen.has(k)) continue;
            seen.add(k);
            unique.push(m);
        }
        return unique;
    }

    getFieldInputClass(documentId: string, fieldKey: string): string {
        const msgs = this.getFieldMessages(documentId, fieldKey);
        const hasError = msgs.some((m) => m.severity === 'error');
        const hasWarning = msgs.some((m) => m.severity === 'warning');

        if (hasError) return 'bg-red-50';
        if (hasWarning) return 'bg-yellow-50';
        return '';
    }

    formatConfidencePercent(confidence: number | null | undefined): string {
        if (confidence === null || confidence === undefined) return '';
        const c = Number(confidence);
        if (Number.isNaN(c)) return '';
        return `${Math.round(c * 100)}%`;
    }

    getConfidenceBadgeClass(confidence: number | null | undefined): string {
        if (confidence === null || confidence === undefined) return 'bg-neutral-100 text-neutral-700';
        const pct = Number(confidence) * 100;
        if (pct >= 80) return 'bg-green-100 text-green-800';
        if (pct >= 60) return 'bg-yellow-100 text-yellow-800';
        if (pct >= 40) return 'bg-orange-100 text-orange-800';
        return 'bg-red-100 text-red-800';
    }

    private isConfidenceMetadataCell(value: any): boolean {
        return (
            value !== null &&
            value !== undefined &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            Object.prototype.hasOwnProperty.call(value, 'value') &&
            Object.prototype.hasOwnProperty.call(value, 'confidence')
        );
    }

    getConfidenceCellValue(cell: any): any {
        if (this.isConfidenceMetadataCell(cell)) return (cell as any).value;
        return cell;
    }

    getConfidenceCellConfidence(cell: any): number | null {
        if (!this.isConfidenceMetadataCell(cell)) return null;
        const c = (cell as any).confidence;
        if (c === null || c === undefined) return null;
        const n = Number(c);
        return Number.isNaN(n) ? null : n;
    }

    setConfidenceCellValue(row: any, col: string, newValue: any): void {
        const current = row?.[col];
        if (this.isConfidenceMetadataCell(current)) {
            current.value = newValue;
            row[col] = current;
            return;
        }
        row[col] = newValue;
    }

    setConfidenceListItemValue(list: any[], idx: number, newValue: any): void {
        const current = list?.[idx];
        if (this.isConfidenceMetadataCell(current)) {
            current.value = newValue;
            list[idx] = current;
            return;
        }
        list[idx] = newValue;
    }

    getFieldStatusIconClass(documentId: string, fieldKey: string): string {
        const msgs = this.getFieldMessages(documentId, fieldKey);
        const hasError = msgs.some((m) => m.severity === 'error');
        const hasWarning = msgs.some((m) => m.severity === 'warning');

        if (hasError) return 'pi pi-times-circle text-red-600';
        if (hasWarning) return 'pi pi-exclamation-triangle text-yellow-600';
        return 'pi pi-check-circle text-green-600';
    }

    getFieldMessageClass(severity: string): string {
        switch (severity) {
            case 'error':
                return 'text-red-700';
            case 'warning':
                return 'text-yellow-700';
            default:
                return 'text-neutral-600';
        }
    }

    private getTableRowFieldKey(tableName: string, rowIdx: number): string {
        return `${tableName}[${rowIdx}]`;
    }

    private getTableCellFieldKey(tableName: string, rowIdx: number, col: string): string {
        // NOTE: backend currently validates table rows as a whole using `${table.name}[${i}]`.
        // We still attempt a cell key fallback if we ever start validating per-cell in the future.
        return `${tableName}[${rowIdx}].${col}`;
    }

    getTableRowClass(documentId: string, tableName: string, rowIdx: number): string {
        const rowKey = this.getTableRowFieldKey(tableName, rowIdx);
        const msgs = this.getFieldMessages(documentId, rowKey);
        if (msgs.some((m) => m.severity === 'error')) return 'bg-red-50';
        if (msgs.some((m) => m.severity === 'warning')) return 'bg-yellow-50';
        return '';
    }

    getTableRowMessages(documentId: string, tableName: string, rowIdx: number): ValidationIssue[] {
        const rowKey = this.getTableRowFieldKey(tableName, rowIdx);
        return this.getFieldMessages(documentId, rowKey);
    }

    getTableRowStatusIconClass(documentId: string, tableName: string, rowIdx: number): string {
        const msgs = this.getTableRowMessages(documentId, tableName, rowIdx);
        const hasError = msgs.some((m) => m.severity === 'error');
        const hasWarning = msgs.some((m) => m.severity === 'warning');

        if (hasError) return 'pi pi-times-circle text-red-600';
        if (hasWarning) return 'pi pi-exclamation-triangle text-yellow-600';
        return 'pi pi-check-circle text-green-600';
    }

    getTableCellMessages(documentId: string, tableName: string, rowIdx: number, col: string): ValidationIssue[] {
        const rowKey = this.getTableRowFieldKey(tableName, rowIdx);
        const cellKey = this.getTableCellFieldKey(tableName, rowIdx, col);
        return this.getFieldMessages(documentId, cellKey).length
            ? this.getFieldMessages(documentId, cellKey)
            : this.getFieldMessages(documentId, rowKey);
    }

    getTableCellInputClass(documentId: string, tableName: string, rowIdx: number, col: string): string {
        // Highlight the whole row's cells based on row-level severity
        const msgs = this.getTableRowMessages(documentId, tableName, rowIdx);
        const hasError = msgs.some((m) => m.severity === 'error');
        const hasWarning = msgs.some((m) => m.severity === 'warning');

        if (hasError) return 'bg-red-50';
        if (hasWarning) return 'bg-yellow-50';
        return '';
    }

    ngOnDestroy(): void {
        this.stopPolling();
    }


    trackByDocumentId(index: number, document: DocumentDetail): string {
        return document.id;
    }

    reloadValidationForDocument(documentId: string): void {
        if (!this.validationDisplays) return;

        for (const display of this.validationDisplays) {
            if (display.documentId === documentId && display.shipmentId === this.id) {
                display.reloadValidations();
            }
            // Also reload the shipment-level display (Validations tab) which has no documentId
            if (!display.documentId && display.shipmentId === this.id) {
                this.validationService.clearShipmentCache(this.id!);
                display.reloadValidations();
            }
        }
    }

    getDocumentsForReview(): DocumentDetail[] {
        if (!this.shipment?.documents) return [];

        return this.shipment.documents.filter((d: any) => {
            // Filter out documents that have been replaced by newer versions
            // These are kept for audit trail but not shown in Review Parsed Data
            if (d.replacedById) {
                return false;
            }
            if (d.type === 'PhysicalInspectionPhoto') {
                // Only show if it's the grouped document (mimeType = 'image/group')
                return d.mimeType === 'image/group';
            }
            // Show all other document types
            return true;
        });
    }

    load(includeDisposition = true): void {
        // Single API call now returns EVERYTHING: shipment, documents with parsedFields, checklist, and steps
        this.http.get<{ data: ShipmentDetail }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}`).subscribe((res) => {
            this.shipment = res.data;

            // Load assignee options scoped to this shipment's customer
            if (this.shipment?.customer && this.assigneeOptions.length === 0) {
                this.http.get<{ data: Array<{ id: string; email: string; role: string }> }>(
                    `${APP_CONFIG.apiUrl}/users/by-client/${this.shipment.customer}`
                ).subscribe((res) => {
                    this.assigneeOptions = (res.data || []).map((u) => ({
                        label: `${u.email} (${u.role})`,
                        value: u.id,
                        role: u.role,
                    }));
                });
            }

            // Validation messages
            this.validationMessages = [];
            if (!this.shipment?.customer) this.validationMessages.push('Customer not set');
            if (!this.shipment?.assigneeName) this.validationMessages.push('Assignee not set');

            // Parse fields are now included in each document object (no more N+1 queries!)
            (this.shipment?.documents || []).forEach((d: any) => {
                const fields = Array.isArray(d.parsedFields) ? d.parsedFields : [];

                // IMPORTANT: Preserve user edits during reload
                const existingFields = this.parsedFields[d.id] || [];
                const hasUnsavedChanges = this.fieldsChanged[d.id];

                this.parsedFields[d.id] = fields.map((x: any) => {
                    // IMPORTANT: If field is accepted, prioritize ALL accepted values first
                    // Otherwise, dates stored in valueText will override acceptedValueDate!
                    let originalValue;
                    if (x.isAccepted) {
                        // Field has been accepted - use accepted values ONLY
                        originalValue = x.acceptedValueText ?? x.acceptedValueNumber ??
                            x.acceptedValueBoolean ?? x.acceptedValueDate;
                    } else {
                        // Field not yet accepted - use original AI-extracted values
                        originalValue = x.valueText ?? x.valueNumber ??
                            x.valueBoolean ?? x.valueDate;
                    }

                    // Preserve user's edit if there are unsaved changes
                    const existingField = existingFields.find(f => f.fieldKey === x.fieldKey);
                    const editValue = (hasUnsavedChanges && existingField) ? existingField._edit : originalValue;

                    return {
                        fieldKey: x.fieldKey,
                        confidence: x.confidence,
                        _edit: editValue,  // Use preserved edit value if available
                        _original: originalValue,  // Store original value to detect changes
                        isAccepted: x.isAccepted || false  // Track if field has been accepted
                    };
                });

                // Only reset fieldsChanged if there were no unsaved changes
                if (!hasUnsavedChanges) {
                    this.fieldsChanged[d.id] = false;
                }

                // Check if ALL fields in this document have been accepted
                this.fieldsAccepted[d.id] = fields.length > 0 && fields.every((f: any) => f.isAccepted);

                // Load tables for this document
                const tables = Array.isArray(d.tables) ? d.tables : [];
                const existingTables = this.parsedTables[d.id] || [];
                const hasUnsavedTableChanges = this.tablesChanged[d.id];

                this.parsedTables[d.id] = tables.map((table: any) => {
                    // Preserve user's edits if there are unsaved changes
                    const existingTable = existingTables.find(t => t.tableName === table.name);
                    const editRows = (hasUnsavedTableChanges && existingTable) ? existingTable._editRows : JSON.parse(JSON.stringify(table.rows || []));

                    return {
                        tableName: table.name,
                        rows: table.rows || [],
                        _editRows: editRows,
                        _originalRows: JSON.parse(JSON.stringify(table.rows || [])),
                        isAccepted: table.isAccepted || false
                    };
                });

                // Only reset tablesChanged if there were no unsaved changes
                if (!hasUnsavedTableChanges) {
                    this.tablesChanged[d.id] = false;
                }

                // Check if ALL tables in this document have been accepted
                this.tablesAccepted[d.id] = tables.length > 0 && tables.every((t: any) => t.isAccepted);

                // Refresh validation summary (skip while processing)
                if (!d.isProcessing) {
                    this.loadDocumentValidationSummary(d.id);
                }
            });

            // Enable export when progress is 100%
            this.canExport = this.getProgressPercent() === 100;
        });

        // Load disposition view only when needed (initial load or explicit request)
        // Don't reload disposition on every poll - it's heavy and rarely changes during document processing
        if (includeDisposition) {
            this.http.get<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/disposition`).subscribe((r) => (this.disposition = r?.data));
        }
    }

    loadActivity(): void {
        this.isLoadingActivity = true;
        this.activityError = null;

        this.http.get<{ data: any[] }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/activity`).subscribe({
            next: (res) => {
                const maybeArray: any = (res as any);
                this.activity = Array.isArray(maybeArray) ? maybeArray : Array.isArray((res as any)?.data) ? (res as any).data : [];
                this.isLoadingActivity = false;
            },
            error: (err: any) => {
                const msg = err?.error?.message || err?.message || 'Failed to load activity.';
                this.activityError = msg;
                this.isLoadingActivity = false;
            },
        });
    }

    save(): void {
        if (!this.shipment) return;
        const { customer, assigneeName, shipmentRef, projectStatus, predictedReleaseNoLab, predictedReleaseWithLab, releaseDate } = this.shipment;
        this.http
            .put<{ data: ShipmentDetail }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}`, { customer, assigneeName, shipmentRef, projectStatus, predictedReleaseNoLab: predictedReleaseNoLab || null, predictedReleaseWithLab: predictedReleaseWithLab || null, releaseDate: releaseDate || null })
            .subscribe({
                next: (res) => {
                    this.shipment = res.data;
                    this.messageService.add({ severity: 'success', summary: 'Saved', detail: 'Disposition updated successfully' });
                },
                error: () => {
                    this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to save changes' });
                },
            });
    }

    onFile(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;
        this.pendingFile = file;
        this.selectedFileName = file.name;
    }

    uploadDocument(): void {
        if (!this.pendingFile || this.isUploading) return;

        this.isUploading = true;
        const formData = new FormData();
        formData.append('file', this.pendingFile);
        formData.append('documentType', this.documentType);

        this.http.post<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents`, formData).subscribe({
            next: async (res) => {
                try {
                    const payload = (res as any)?.data || res;

                    // Handle async processing response
                    if (payload.status === 'processing') {
                        console.log('Document uploaded and sent to ML pipeline:', payload);
                        await this.dialogService.success(
                            `Your document has been uploaded and is being processed by our AI system.\n\nJob ID: ${payload.mlJobId || 'N/A'}\n\nYou can continue working while processing completes in the background.`,
                            'Document Uploaded'
                        );
                    } else if (payload.status === 'archived') {
                        console.log('Document archived (no parsing needed):', payload);
                        await this.dialogService.success(
                            'Document uploaded and archived successfully!',
                            'Document Archived'
                        );
                    } else {
                        // Legacy mock response
                        this.mockParsed = payload;
                        this.parsedSnapshots.unshift({
                            type: this.documentType,
                            filename: this.pendingFile?.name,
                            preview: JSON.stringify(payload?.parsed || payload)?.slice(0, 140) + '…',
                        });
                        await this.dialogService.success('Document uploaded and processed successfully!');
                    }

                    this.pendingFile = null;
                    this.selectedFileName = '';

                    // Reload shipment to get updated document status
                    this.load();
                } finally {
                    this.isUploading = false;
                }
            },
            error: async (error: any) => {
                console.error('Upload error:', error);
                this.isUploading = false;

                // Handle specific error cases
                let errorMessage = 'Failed to upload document. Please try again.';
                let errorTitle = 'Upload Failed';

                if (error.status === 401 || error.error?.Code === 'ExpiredToken') {
                    errorMessage = 'Your session has expired. Please refresh the page and log in again.';
                    errorTitle = 'Session Expired';
                } else if (error.status === 403) {
                    errorMessage = 'You do not have permission to upload documents to this shipment.';
                    errorTitle = 'Permission Denied';
                } else if (error.status === 413) {
                    errorMessage = 'The file is too large. Please upload a smaller file.';
                    errorTitle = 'File Too Large';
                } else if (error.status === 400) {
                    errorMessage = error?.error?.message || 'Invalid file or request. Please check the file and try again.';
                    errorTitle = 'Invalid Request';
                } else if (error.status === 0) {
                    errorMessage = 'Network error. Please check your internet connection and try again.';
                    errorTitle = 'Network Error';
                } else if (error?.error?.message) {
                    errorMessage = error.error.message;
                }

                await this.dialogService.error(errorMessage, errorTitle);
            }
        });
    }

    objectEntries(obj: any): Array<{ key: string; value: any }> {
        return Object.entries(obj || {}).map(([key, value]) => ({ key, value }));
    }

    exportCsv(): void {
        if (!this.canExport) return;
        this.http.get<{ data?: { csv: string }; error?: string }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/export`).subscribe((res) => {
            if ((res as any).error) return;
            const csv = (res.data as any)?.csv || '';
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `disposition-${this.id}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
        });
    }

    addAssignee(): void {
        if (!this.assigneeUserId) return;
        const user = this.assigneeOptions.find((o) => o.value === this.assigneeUserId);
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/assignees`, {
                assignees: [{ userId: this.assigneeUserId, role: user?.role || this.assigneeRole }],
            })
            .subscribe(() => {
                this.assigneeUserId = '';
                this.load();
            });
    }

    addAssigneeMulti(): void {
        const selected = Array.isArray(this.assignees) ? this.assignees : [];
        if (!selected.length) return;
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/assignees`, {
                assignees: selected.map((id) => {
                    const user = this.assigneeOptions.find((o) => o.value === id);
                    return { userId: id, role: user?.role || this.assigneeRole };
                }),
            })
            .subscribe(() => {
                this.assignees = [];
                this.load();
            });
    }

    removeAssignee(userId: string, role: string): void {
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/assignees/remove`, { userId, role })
            .subscribe(() => this.load());
    }

    isArchiveType(docType: string): boolean {
        return ['ExecutedBatchRecord', 'DataLoggerReport', 'CertificateOfCalibration'].includes(docType);
    }

    getRequiredChecklistItems(): any[] {
        const checklist = (this.shipment as any)?.checklist || [];
        return checklist.filter((item: any) => item.isRequired);
    }

    getOptionalChecklistItems(): any[] {
        const checklist = (this.shipment as any)?.checklist || [];
        return checklist.filter((item: any) => !item.isRequired);
    }

    hasChecklist(): boolean {
        const checklist = (this.shipment as any)?.checklist || [];
        return checklist.length > 0;
    }

    getProgressPercent(): number {
        return (this.shipment as any)?.progressPercent || 0;
    }

    isOverdue(date: string | Date | null | undefined): boolean {
        if (!date) return false;
        const d = new Date(date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return d < today;
    }

    onFieldChange(docId: string): void {
        // Check if any field has been modified from its original value
        const fields = this.parsedFields[docId] || [];
        this.fieldsChanged[docId] = fields.some(f => f._edit !== f._original);
    }

    onTableCellChange(docId: string): void {
        // Check if any table has been modified
        this.checkTableChanges(docId);
    }

    checkTableChanges(docId: string): void {
        const tables = this.parsedTables[docId] || [];
        this.tablesChanged[docId] = tables.some(table => {
            // Quick reference check first (most efficient)
            if (table._editRows === table._originalRows) return false;

            // Check length first (faster than deep comparison)
            if (table._editRows.length !== table._originalRows.length) return true;

            // Deep comparison only if lengths match
            return JSON.stringify(table._editRows) !== JSON.stringify(table._originalRows);
        });
    }

    trackByTableIndex(index: number): number {
        return index;
    }

    trackByItemIndex(index: number): number {
        return index;
    }

    getTableColumns(documentType: string | undefined, rows: any[]): string[] {
        if (!rows || rows.length === 0) return [];

        const keySet = new Set<string>();
        for (const row of rows) {
            if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
            Object.keys(row).forEach((k) => keySet.add(k));
        }
        const keys = Array.from(keySet);

        if (documentType === 'CertificateOfAnalysis') {
            const preferredOrder = ['method', 'parameter', 'specification', 'result'];
            const preferred = preferredOrder.filter((k) => keySet.has(k));
            const remaining = keys.filter((k) => !preferred.includes(k));
            return [...preferred, ...remaining];
        }

        return keys;
    }

    formatColumnName(columnName: string): string {
        // Replace underscores with spaces
        return columnName.replaceAll('_', ' ');
    }

    isTableDataArrayOfObjects(rows: any[]): boolean {
        // Check if the data is an array of objects (key-value pairs)
        if (!rows || rows.length === 0) return false;
        const first = rows[0];
        if (this.isConfidenceMetadataCell(first)) {
            const v = (first as any).value;
            return typeof v === 'object' && v !== null && !Array.isArray(v);
        }
        return typeof first === 'object' && first !== null && !Array.isArray(first);
    }

    isTableDataArrayOfStrings(rows: any[]): boolean {
        // Check if the data is an array of strings
        if (!rows || rows.length === 0) return false;
        const first = rows[0];
        if (this.isConfidenceMetadataCell(first)) {
            return typeof (first as any).value === 'string';
        }
        return typeof first === 'string';
    }

    getPendingReviewCount(): number {
        if (!this.shipment?.documents) return 0;

        // Count documents that have parsed fields but haven't been fully accepted
        return this.shipment.documents.filter((d: any) => {
            const hasFields = (this.parsedFields[d.id] || []).length > 0;
            const isAccepted = this.fieldsAccepted[d.id] && !this.fieldsChanged[d.id];
            const isProcessing = d.isProcessing;

            // Count if: has fields, not yet accepted, and not currently processing
            return hasFields && !isAccepted && !isProcessing;
        }).length;
    }

    /**
     * Check if a document has been stuck in processing for too long
     */
    isDocumentStuck(document: DocumentDetail): boolean {
        const now = new Date().getTime();

        if (!document.isProcessing) return false;

        const updatedAt = document.updatedAt ? new Date(document.updatedAt).getTime() : 0;
        const createdAt = document.createdAt ? new Date(document.createdAt).getTime() : 0;
        const lastChangeTime = Math.max(updatedAt, createdAt);

        if (lastChangeTime === 0) return false; // No timestamp, can't determine

        const elapsedTime = now - lastChangeTime;
        return elapsedTime > PROCESSING_TIMEOUT_MS;
    }

    /**
     * Get processing time in minutes for a document
     */
    getProcessingTimeMinutes(document: DocumentDetail): number {
        const now = new Date().getTime();
        const updatedAt = document.updatedAt ? new Date(document.updatedAt).getTime() : 0;
        const createdAt = document.createdAt ? new Date(document.createdAt).getTime() : 0;
        const lastChangeTime = Math.max(updatedAt, createdAt);

        if (lastChangeTime === 0) return 0;

        const elapsedTime = now - lastChangeTime;
        return Math.round(elapsedTime / 1000 / 60);
    }

    hasProcessingDocuments(): boolean {
        return (this.shipment?.documents || []).some((d: any) => {
            if (!d.isProcessing) return false;

            // Exclude stuck documents from active processing count
            if (this.isDocumentStuck(d)) {
                console.warn(`Document ${d.id} (${d.filename}) has been processing for ${this.getProcessingTimeMinutes(d)} minutes. Considering it failed.`);
                return false;
            }

            return true; // Still actively processing
        });
    }

    startPolling(): void {
        // Poll every 5 seconds to check for processing document updates
        this.pollingInterval = setInterval(() => {
            if (this.hasProcessingDocuments()) {
                // Only poll shipment endpoint during processing, skip heavy disposition endpoint
                this.load(false);
                this.loadActivity();
            }
        }, 5000);
    }

    stopPolling(): void {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }
    }

    formatFieldKey(fieldKey: string, documentType?: string): string {
        if (!fieldKey) return '';

        // Check for custom labels for CertificateOfAnalysis
        if (documentType === 'CertificateOfAnalysis' && this.coaCustomLabels[fieldKey]) {
            return this.coaCustomLabels[fieldKey];
        }

        // Split by dots to handle nested keys like "metadata.analysis_date"
        const parts = fieldKey.split('.');

        // Get only the last part (the actual field name)
        const lastPart = parts[parts.length - 1];

        // Format: handle both snake_case and camelCase
        // First split by underscores
        const underscoreParts = lastPart.split('_');

        // Then handle camelCase within each part
        const formattedWords = underscoreParts.flatMap(word => {
            // Split camelCase: "supplierBatchNumber" -> ["supplier", "Batch", "Number"]
            return word.replace(/([a-z])([A-Z])/g, '$1 $2').split(' ');
        });

        // Capitalize first letter of each word
        return formattedWords
            .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ');
    }

    // Filter parsed fields for CertificateOfAnalysis documents
    getFilteredParsedFields(document: DocumentDetail): any[] {
        if (!this.parsedFields[document.id]) return [];

        // If it's a CertificateOfAnalysis, filter out hidden fields
        if (document.type === 'CertificateOfAnalysis') {
            return this.parsedFields[document.id].filter(f =>
                !this.coaHiddenFields.includes(f.fieldKey)
            );
        }

        // For other document types, return all fields
        return this.parsedFields[document.id];
    }

    // Helper to get object keys in template
    objectKeys(obj: any): string[] {
        return obj ? Object.keys(obj) : [];
    }

    // Toggle visibility of replaced (old) document versions
    toggleReplacedDocuments(docId: string): void {
        this.expandedReplacedDocs[docId] = !this.expandedReplacedDocs[docId];
    }

    toggleReviewDoc(docId: string): void {
        this.expandedReviewDocs[docId] = !this.expandedReviewDocs[docId];
    }

    toggleCoaCategory(category: string): void {
        this.expandedCoaCategories[category] = !this.expandedCoaCategories[category];
    }

    async confirmAndAcceptDocument(docId: string): Promise<void> {
        if (!this.shipment) return;

        // Use already-loaded validation summary; fetch it if not yet cached (read-only, no re-run)
        try {
            let summary = this.documentValidationSummaries[docId];
            if (!summary) {
                summary = await firstValueFrom(this.validationService.getDocumentValidationSummary(this.shipment.id, docId));
            }

            const hasErrors = summary && summary.errorCount > 0;

            if (!hasErrors) {
                this.bulkAcceptDocument(docId);
                return;
            }

            const confirmed = await this.dialogService.confirm({
                title: 'Accept Parsed Data',
                message: `Validation found ${summary.errorCount} error(s). Are you sure you want to accept all parsed fields from this document? This action cannot be undone.`,
                confirmLabel: 'Ignore errors and accept',
                cancelLabel: 'Cancel',
                type: 'warning'
            });

            if (confirmed) {
                this.bulkAcceptDocument(docId);
            }
        } catch (error) {
            console.error('Error during validation:', error);
            const confirmed = await this.dialogService.confirm({
                title: 'Accept Parsed Data',
                message: 'Unable to validate document. Are you sure you want to accept all parsed fields from this document? This action cannot be undone.',
                confirmLabel: 'Ignore errors and accept',
                cancelLabel: 'Cancel',
                type: 'warning'
            });

            if (confirmed) {
                this.bulkAcceptDocument(docId);
            }
        }
    }

    bulkAcceptDocument(docId: string): void {
        if (this.isAcceptingDocument[docId]) return;
        this.isAcceptingDocument[docId] = true;

        const fields = this.parsedFields[docId] || [];
        const tables = this.parsedTables[docId] || [];

        // Prepare all fields data to send in ONE API call
        const fieldsData = fields.map((f) => {
            const field: any = { fieldKey: f.fieldKey };
            const val = f._edit;

            // Determine the type and set appropriate field
            if (typeof val === 'number') {
                field.valueNumber = val;
            } else if (typeof val === 'boolean') {
                field.valueBoolean = val;
            } else if (val instanceof Date || (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}/))) {
                field.valueDate = val;
            } else {
                field.valueText = String(val);
            }

            return field;
        });

        // Prepare tables data
        const tablesData = tables.map((t) => ({
            tableName: t.tableName,
            rows: t._editRows
        }));

        // Send all fields and tables in ONE API call
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${docId}/fields/bulk-update-and-accept`, {
                fields: fieldsData,
                tables: tablesData
            })
            .subscribe({
                next: async (response: any) => {
                    this.fieldsAccepted[docId] = true;
                    fields.forEach(f => f.isAccepted = true);
                    this.fieldsChanged[docId] = false;
                    fields.forEach(f => f._original = f._edit);

                    // Mark tables as accepted
                    this.tablesAccepted[docId] = true;
                    tables.forEach(t => {
                        t.isAccepted = true;
                        t._originalRows = JSON.parse(JSON.stringify(t._editRows));
                    });
                    // Reset table change tracking
                    this.tablesChanged[docId] = false;

                    // Re-validate the entire shipment so stale lot/cross-document warnings
                    // from other documents are also cleared and reflect the current state.
                    if (this.shipment) {
                        try {
                            await firstValueFrom(this.validationService.validateShipment(this.shipment.id));
                        } catch (validationError) {
                            console.error('Error during automatic re-validation:', validationError);
                        }
                    }

                    this.ngZone.run(() => {
                        this.isAcceptingDocument[docId] = false;
                        this.validationService.clearShipmentCache(this.id!);
                        this.validationService.clearDocumentCache(this.id!, docId);
                        this.validationBadgeRefreshTrigger = { ...this.validationBadgeRefreshTrigger, [docId]: Date.now() };
                        this.shipmentValidationRefreshTrigger = Date.now();
                        this.load();
                    });
                },
                error: async (error) => {
                    this.isAcceptingDocument[docId] = false;
                    console.error('Error accepting fields:', error);

                    if (error.status === 401) {
                        await this.dialogService.error(
                            'You do not have permission to update this shipment. Please check your login status and try again.',
                            'Authentication Error'
                        );
                    } else if (error.status === 403) {
                        await this.dialogService.error(
                            'Your role does not allow updating shipment documents.',
                            'Permission Denied'
                        );
                    } else {
                        await this.dialogService.error(
                            error.error?.message || error.message || 'Failed to save changes',
                            'Error Saving Changes'
                        );
                    }
                }
            });
    }

    downloadPackagingInspectionPdf(): void {
        if (!this.packagingInspectionPdfUrl) return;
        window.open(this.packagingInspectionPdfUrl, '_blank');
    }

    downloadDocument(docId: string, _filename?: string): void {
        this.http.get<{ data: { data: { url: string } } }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${docId}/download-url`)
            .subscribe({
                next: (response) => {
                    const url = response.data.data.url;
                    window.open(url, '_blank');
                },
                error: async (error) => {
                    console.error('Error getting download URL:', error);
                    await this.dialogService.error(
                        error.error?.message || 'Failed to generate download link for the document.',
                        'Download Failed'
                    );
                }
            });
    }

    // ==================== RECEIVING REPORT WORKFLOW ====================

    hasReceivingReport(): boolean {
        if (!this.shipment?.documents) return false;
        return this.shipment.documents.some(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );
    }

    getUploadedFirstDocuments(): DocumentDetail[] {
        if (!this.shipment?.documents) return [];
        return this.shipment.documents.filter(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );
    }

    getReceivingReportDocId(): string | undefined {
        if (!this.shipment?.documents) return undefined;
        const doc = this.shipment.documents.find(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );
        return doc?.id;
    }

    isReceivingReportValidated(): boolean {
        if (!this.shipment?.documents) return false;

        // Check if ANY first document (Receiving Report OR COA) is validated
        const firstDocs = this.shipment.documents.filter(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );

        if (firstDocs.length === 0) return false;

        // Step 1 is validated if at least one of the first documents is completed
        return firstDocs.some(doc => doc.displayStatus === 'Completed');
    }

    getReceivingReportStatus(): string {
        if (!this.hasReceivingReport()) {
            return 'Pending';
        }

        const doc = this.shipment?.documents?.find(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );
        if (!doc) return 'Pending';

        return doc.displayStatus || 'Pending';
    }

    getReceivingReportStatusMessage(): string {
        if (!this.hasReceivingReport()) {
            return 'Not uploaded yet. Please upload either a Receiving Report or Certificate of Analysis to proceed.';
        }

        const doc = this.shipment?.documents?.find(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );
        if (!doc) return 'Not found';

        if (doc.isProcessing) {
            return 'Processing... Our AI is extracting data from the document.';
        }

        if (doc.displayStatus === 'Pending') {
            return 'Uploaded, waiting for processing...';
        }

        if (doc.displayStatus === 'Completed') {
            return 'Processed and ready! You can now upload other documents.';
        }

        return doc.displayStatus || 'Unknown status';
    }

    onReceivingReportFile(event: any): void {
        const file = event.target.files[0];
        if (file) {
            this.pendingReceivingReportFile = file;
            this.receivingReportFileName = file.name;
        }
    }

    async uploadReceivingReport(): Promise<void> {
        if (!this.pendingReceivingReportFile) return;

        this.isUploadingReceivingReport = true;
        // Determine which field key to use based on document type
        const fieldKey = this.firstDocumentType === 'ReceivingInspectionForm'
            ? 'warehouseReceivingReportStatus'
            : 'fabCoaStatus';

        // Set uploading status
        this.provisionUploadStatus[fieldKey] = { uploading: true };

        // If this field already has a document, treat upload as a replacement
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const oldDocumentId: string | null = this.documentProvision?.[documentIdKey] || null;

        const formData = new FormData();
        formData.append('file', this.pendingReceivingReportFile);
        formData.append('documentType', this.firstDocumentType);
        if (this.firstDocumentType === 'CertificateOfAnalysis') {
            formData.append('testingCategory', 'RELEASE');
        }
        if (oldDocumentId && this.firstDocumentType === 'ReceivingInspectionForm') {
            formData.append('oldDocumentId', oldDocumentId);
        }

        try {
            console.log(`📤 Uploading first document with type: ${this.firstDocumentType}`);
            const res = await firstValueFrom(this.http.post<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents`, formData));

            const payload = res?.data || res;

            if (payload) {
                console.log('✅ Document uploaded:', payload);

                // Update the document ID in provision data
                const documentIdKey = fieldKey.replace('Status', 'DocumentId');
                this.documentProvision[fieldKey] = 'Yes';
                if (this.firstDocumentType === 'ReceivingInspectionForm') {
                    this.documentProvision[documentIdKey] = payload.documentId;
                    console.log(`🔗 Linked document ID ${payload.documentId} to ${documentIdKey}`);
                } else {
                    console.log(`📋 First document is COA - document linked by testingCategory RELEASE`);
                }

                // Update upload status with document info
                this.provisionUploadStatus[fieldKey] = {
                    uploading: false,
                    documentId: payload.documentId,
                    status: payload.status || 'processing'
                };

                // Clear the pending file
                this.pendingReceivingReportFile = null;
                this.receivingReportFileName = '';

                // Save the provision data with the new document ID
                await this.saveDocumentProvisionAsync();
                console.log('💾 Provision data saved');

                // Reload shipment to get updated documents list
                await this.loadShipmentAsync();
                console.log('🔄 Shipment reloaded');

                // Reload provision data
                this.loadDocumentProvision();
                console.log('📋 Provision data reloaded');

                // Show success message
                await this.dialogService.success(
                    `Your document has been uploaded and is being processed by our AI system.\n\nYou can continue working while processing completes in the background.`,
                    'Document Uploaded'
                );
            }
        } catch (error: any) {
            console.error('❌ Error uploading first document:', error);
            this.provisionUploadStatus[fieldKey] = { uploading: false };
            await this.dialogService.error(
                error?.error?.message || 'Failed to upload document',
                'Upload Failed'
            );
        } finally {
            this.isUploadingReceivingReport = false;
        }
    }

    /**
     * Get the type of the first document uploaded (ReceivingInspectionForm or CertificateOfAnalysis)
     */
    getFirstUploadedDocumentType(): string | null {
        if (!this.shipment?.documents) return null;

        const firstDoc = this.shipment.documents.find(d =>
            d.type === 'ReceivingInspectionForm' || d.type === 'CertificateOfAnalysis'
        );

        return firstDoc?.type || null;
    }

    /**
     * Determine if a document field should be hidden based on the first uploaded document type
     * - If CertificateOfAnalysis is uploaded first: hide fabCoaStatus (show warehouseReceivingReportStatus instead)
     * - If ReceivingInspectionForm is uploaded first: hide warehouseReceivingReportStatus (show fabCoaStatus instead)
     */
    shouldHideDocumentField(_field: any): boolean {
        // Don't hide any document fields - show both COA and Receiving Report always
        return false;
    }

    getFieldValueFromDocument(documentType: string, fieldKey: string, extractValue: (field: any) => any = (f) => f.valueText || f.valueDate || f.valueNumber): string | null {
        if (!this.shipment?.documents) return null;

        const doc = this.shipment.documents.find(d => d.type === documentType && d.parseStatus === 'Parsed');
        if (!doc?.parsedFields) return null;

        const field = doc.parsedFields.find((f: any) => f.fieldKey === fieldKey);
        if (!field) return null;


        return extractValue(field);
    }

    /**
     * Search for a field value across all documents using multiple possible field keys.
     * Returns the first non-empty value found.
     */
    getFieldValueFromAllDocuments(fieldKeys: string[], extractValue: (field: any) => any = (f) => f.valueText || f.valueDate || f.valueNumber): string | null {
        // Check if this is a lot number field search
        const isLotNumberField = fieldKeys.some(key =>
            key.includes('lot') || key.includes('batch')
        );

        // If searching for lot numbers, first check shipment.lotNumbers from lots table
        if (isLotNumberField && this.shipment?.lotNumbers && this.shipment.lotNumbers.length > 0) {
            return this.shipment.lotNumbers.join(', ');
        }

        if (!this.shipment?.documents) return null;

        // Iterate through all documents
        for (const doc of this.shipment.documents) {
            if (!doc?.parsedFields) continue;

            // Check each possible field key
            for (const fieldKey of fieldKeys) {
                const field = doc.parsedFields.find((f: any) => f.fieldKey.includes(fieldKey));
                if (field) {
                    const value = extractValue(field);
                    if (value) {
                        return value;
                    }
                }
            }
        }

        return null;
    }

    getFieldValue(fieldConfig: { label: string; documentType?: string; fieldKey?: string; fieldKeys?: string[]; searchAllDocs?: boolean; isDate?: boolean; isDINToggle?: boolean; isShipmentField?: boolean; useProduct?: boolean; productField?: string }): string | null {
        // Try to get value from linked product first (if configured)
        if (fieldConfig.useProduct && fieldConfig.productField && this.shipment?.product) {
            const product = this.shipment.product;
            let productValue: string | null = null;

            // Handle special case for DIN/NPN
            if (fieldConfig.productField === 'dinNpn') {
                if (product.din) {
                    productValue = product.din;
                } else if (product.npn) {
                    productValue = product.npn;
                }
            } else {
                // Get value from product entity
                productValue = (product as any)[fieldConfig.productField] || null;
            }

            // If product has the value, use it
            if (productValue) {
                if (fieldConfig.isDINToggle) {
                    return product.din ? 'DIN' : product.npn ? 'NPN' : null;
                }

                // Format product name with size if available
                if (fieldConfig.productField === 'productName' && product.productName) {
                    let formatted = product.productName;
                    if (product.size) {
                        formatted += ` ${product.size}`;
                    }
                    return formatted;
                }

                return productValue;
            }
        }

        // If searchAllDocs is true, search across all documents with multiple field keys
        if (fieldConfig.searchAllDocs && fieldConfig.fieldKeys) {
            const value = this.getFieldValueFromAllDocuments(fieldConfig.fieldKeys);


            if (value === null) return null;

            if (fieldConfig.isDate) {
                try {
                    const date = new Date(value);
                    return isNaN(date.getTime()) ? value : date.toLocaleDateString();
                } catch {
                    return value;
                }
            }

            return value;
        }

        // Fallback to document parsed data (original behavior)
        if (fieldConfig.documentType && fieldConfig.fieldKey) {
            const value = this.getFieldValueFromDocument(fieldConfig.documentType, fieldConfig.fieldKey);

            if (value === null) return null;

            if (fieldConfig.isDINToggle) {
                return value ? 'DIN' : 'NPN';
            }

            if (fieldConfig.isDate) {
                try {
                    const date = new Date(value);
                    return isNaN(date.getTime()) ? value : date.toLocaleDateString();
                } catch {
                    return value;
                }
            }

            return value;
        }

        return null;
    }
    goToReviewTab(): void {
        // Switch to Review Parsed Data tab (index 1, since Documents tab is hidden)
        this.activeTabIndex = 1;
    }

    getFieldValueForSection(fieldConfig: any): string {
        // If it's a provision field, get from documentProvision
        if (fieldConfig.provisionField && fieldConfig.fieldKey) {
            return this.getProvisionFieldValue(fieldConfig);
        }

        // If it has custom logic, execute it
        if (fieldConfig.customLogic) {
            switch (fieldConfig.customLogic) {
                case 'checkApprovalComments':
                    return this.checkApprovalComments();
                case 'calculateShelfLife':
                    return this.calculateShelfLife();
                case 'checkDINAvailable':
                    return this.checkDINAvailable();
                case 'checkPackagingInspection':
                    return this.checkPackagingInspection();
                case 'getPackagingInspectionDetails':
                    return this.getPackagingInspectionDetails();
                case 'getManufacturingDate':
                    return this.getManufacturingDate();
                case 'getShelfLifeMonths':
                    return this.getShelfLifeMonths();
                case 'getCalculatedExpiryDate':
                    return this.getCalculatedExpiryDate();
                case 'getExpiryDateShown':
                    return this.getExpiryDateShown();
                default:
                    return '—';
            }
        }

        // If it's a static value, return it
        if (fieldConfig.staticValue !== undefined) {
            return fieldConfig.staticValue;
        }

        // If it checks document existence
        if (fieldConfig.checkDocumentExists && fieldConfig.documentType) {
            const hasDoc = this.shipment?.documents?.some(d => d.type === fieldConfig.documentType);
            return hasDoc ? 'Yes' : 'No';
        }

        // If it has documentType and fieldKey, use the existing getFieldValue method
        if (fieldConfig.documentType && fieldConfig.fieldKey) {
            return this.getFieldValue(fieldConfig) || '—';
        }

        return '—';
    }

    checkApprovalComments(): string {
        const value = this.getFieldValueFromDocument('ReceivingInspectionForm', 'sign_off_and_verification.approval_comments');
        if (!value) return 'No';

        // Check if approval comments are positive
        const positiveKeywords = ['approved', 'acceptable', 'good', 'satisfactory', 'ok', 'pass', 'yes'];
        const negativeKeywords = ['not approved', 'rejected', 'unacceptable', 'failed', 'no', 'damaged'];

        const lowerValue = value.toLowerCase();

        // Check for negative keywords first (more specific)
        if (negativeKeywords.some(keyword => lowerValue.includes(keyword))) {
            return 'No';
        }

        // Then check for positive keywords
        if (positiveKeywords.some(keyword => lowerValue.includes(keyword))) {
            return 'Yes';
        }

        // If we have a value but can't determine, return the value itself
        return value;
    }

    /**
     * Get manufacturing date from multiple document sources
     * Priority: BatchCertificate > CertificateOfConformance > CertificateOfManufacture
     */
    getManufacturingDate(): string {
        // Field keys to search for manufacturing date
        const fieldKeys = [
            'product_information.manufacturing_date', // BatchCertificate
            'critical_business_fields.manufacturing_date', // CertificateOfConformance
            'manufacturing_dates.manufacturing_date' // CertificateOfManufacture
        ];

        const value = this.getFieldValueFromAllDocuments(fieldKeys);

        if (value) {
            const date = new Date(value);
            if (!isNaN(date.getTime())) {
                this.manufacturingDate = date;
                return this.formatDate(date);
            }
        }

        this.manufacturingDate = null;
        return 'N/A';
    }

    /**
     * Get shelf life from product's shelf_life_months field
     */
    getShelfLifeMonths(): string {
        if (!this.shipment?.product) {
            this.shelfLifeMonths = null;
            return 'N/A (Product not linked)';
        }

        const product = this.shipment.product as any;
        console.log("shipment product", product)
        const shelfLife = product.shelfLifeMonths || product.shelf_life_months;

        if (shelfLife && !isNaN(Number(shelfLife))) {
            this.shelfLifeMonths = Number(shelfLife);
            return `${shelfLife} months`;
        }

        this.shelfLifeMonths = null;
        return 'N/A (Not set in product)';
    }

    /**
     * Calculate expiry date = Manufacturing Date + Shelf Life
     */
    getCalculatedExpiryDate(): string {
        if (!this.manufacturingDate || !this.shelfLifeMonths) {
            this.calculatedExpiryDate = null;
            return 'N/A';
        }

        try {
            const calculated = new Date(this.manufacturingDate);
            calculated.setMonth(calculated.getMonth() + this.shelfLifeMonths);

            this.calculatedExpiryDate = calculated;
            return this.formatDate(calculated);
        } catch {
            this.calculatedExpiryDate = null;
            return 'N/A';
        }
    }

    /**
     * Get expiry_date_shown from PhysicalInspectionChecklist
     */
    getExpiryDateShown(): string {
        if (!this.shipment?.documents) {
            this.expiryDateShown = null;
            return 'N/A';
        }

        const doc = this.shipment.documents.find(
            (d: any) => d.type === 'PhysicalInspectionChecklist' && d.parseStatus === 'Parsed',
        );

        const unwrap = (v: any) => {
            if (
                v !== null &&
                v !== undefined &&
                typeof v === 'object' &&
                !Array.isArray(v) &&
                Object.prototype.hasOwnProperty.call(v, 'value')
            ) {
                return (v as any).value;
            }
            return v;
        };

        const inspectionTable = (doc?.tables || []).find(
            (t: any) => String(t?.name || '').toLowerCase() === 'inspection_details',
        );

        const rows: any[] = Array.isArray(inspectionTable?.rows) ? inspectionTable.rows : [];
        const primaryRow = rows.find((row: any) => {
            const ct = unwrap(row?.container_type ?? row?.containerType);
            return String(ct || '').trim().toLowerCase() === 'primary';
        });

        const value = unwrap(primaryRow?.expiry_date_shown ?? primaryRow?.expiryDateShown);

        if (!value) {
            this.expiryDateShown = null;
            return 'N/A (QR-014 not uploaded)';
        }

        const expectedFormats = 'YYYY-MM-DD, YYYY-MM, MM-YY, MM/YYYY';

        // Try to parse the date
        let date = new Date(value);

        // If invalid, try parsing common month-year formats
        if (isNaN(date.getTime())) {
            // Try YYYY-MM format (take last day of month)
            const yearMonthMatch = value.match(/^(\d{4})-(\d{2})$/);
            if (yearMonthMatch) {
                const year = parseInt(yearMonthMatch[1]);
                const month = parseInt(yearMonthMatch[2]);
                // Set to last day of the month
                date = new Date(year, month, 0); // Day 0 of next month = last day of current month
            } else {
                // Try MM/YYYY
                const monthYearSlashMatch = value.match(/^(\d{1,2})\/(\d{4})$/);
                // Try MM-YYYY
                const monthYearDash4Match = value.match(/^(\d{1,2})-(\d{4})$/);
                // Try MM-YY
                const monthYearDash2Match = value.match(/^(\d{1,2})-(\d{2})$/);
                // Try MM/YY
                const monthYearSlash2Match = value.match(/^(\d{1,2})\/(\d{2})$/);

                const parseMonthYear = (monthStr: string, yearStr: string, yearIsTwoDigits: boolean) => {
                    const month = parseInt(monthStr);
                    let year = parseInt(yearStr);
                    if (yearIsTwoDigits) {
                        year = year < 50 ? 2000 + year : 1900 + year;
                    }
                    if (!Number.isFinite(month) || month < 1 || month > 12 || !Number.isFinite(year)) {
                        return null;
                    }
                    return new Date(year, month, 0);
                };

                if (monthYearSlashMatch) {
                    const parsed = parseMonthYear(monthYearSlashMatch[1], monthYearSlashMatch[2], false);
                    if (parsed) date = parsed;
                } else if (monthYearDash4Match) {
                    const parsed = parseMonthYear(monthYearDash4Match[1], monthYearDash4Match[2], false);
                    if (parsed) date = parsed;
                } else if (monthYearDash2Match) {
                    const parsed = parseMonthYear(monthYearDash2Match[1], monthYearDash2Match[2], true);
                    if (parsed) date = parsed;
                } else if (monthYearSlash2Match) {
                    const parsed = parseMonthYear(monthYearSlash2Match[1], monthYearSlash2Match[2], true);
                    if (parsed) date = parsed;
                }

                this.expiryDateShown = null;
                if (isNaN(date.getTime())) {
                    return `Invalid date format in QR-014: "${value}". Expected ${expectedFormats}`;
                }
            }
        }

        if (!isNaN(date.getTime())) {
            this.expiryDateShown = date;
            return this.formatDate(date);
        }

        this.expiryDateShown = null;
        return `Invalid date format in QR-014: "${value}". Expected ${expectedFormats}`;
    }

    /**
     * Get validation color for expiry date fields
     */
    getExpiryDateFieldColor(fieldConfig: any): string {
        // Only apply colors if we have calculated expiry date and expiry date shown
        if (!this.calculatedExpiryDate || !this.expiryDateShown) {
            return '';
        }

        // Apply validation only to these fields
        if (!['Calculated Expiry Date', 'Expiry Date on Product'].includes(fieldConfig.label)) {
            return '';
        }

        // For shelf life field, show warning if not set
        if (fieldConfig.label === 'Shelf Life (months)' && !this.shelfLifeMonths) {
            return 'text-yellow-800';
        }

        // Normalize dates to midnight for comparison
        const normalizedCalculated = new Date(this.calculatedExpiryDate);
        normalizedCalculated.setHours(0, 0, 0, 0);
        const normalizedShown = new Date(this.expiryDateShown);
        normalizedShown.setHours(0, 0, 0, 0);

        const calculatedTime = normalizedCalculated.getTime();
        const shownTime = normalizedShown.getTime();

        // 1. Equal = Blue
        if (calculatedTime === shownTime) {
            return 'text-blue-800';
        }
        // 2. Calculated > Shown = Yellow (warning)
        else if (calculatedTime > shownTime) {
            return 'text-yellow-800';
        }
        // 3. Calculated < Shown = Red (error)
        else {
            return 'text-red-800';
        }
    }

    /**
     * Get validation message for expiry date fields
     */
    getExpiryDateValidationMessage(fieldConfig: any): string {
        if (!this.calculatedExpiryDate || !this.expiryDateShown) {
            return '';
        }

        if (!['Calculated Expiry Date', 'Expiry Date on Product'].includes(fieldConfig.label)) {
            return '';
        }

        // Normalize dates to midnight for comparison
        const normalizedCalculated = new Date(this.calculatedExpiryDate);
        normalizedCalculated.setHours(0, 0, 0, 0);
        const normalizedShown = new Date(this.expiryDateShown);
        normalizedShown.setHours(0, 0, 0, 0);

        const calculatedTime = normalizedCalculated.getTime();
        const shownTime = normalizedShown.getTime();

        if (calculatedTime === shownTime) {
            return 'Expiry date in QR-014 matches calculated expiry date';
        } else if (calculatedTime > shownTime) {
            return 'Expiry date in QR-014 is earlier than calculated expiry date';
        } else {
            return 'Expiry date in QR-014 is later than calculated expiry date';
        }
    }

    /**
     * Get validation icon for expiry date fields
     */
    getExpiryDateValidationIcon(fieldConfig: any): string {
        if (!this.calculatedExpiryDate || !this.expiryDateShown) {
            return '';
        }

        if (!['Calculated Expiry Date', 'Expiry Date on Product'].includes(fieldConfig.label)) {
            return '';
        }

        // Normalize dates to midnight for comparison
        const normalizedCalculated = new Date(this.calculatedExpiryDate);
        normalizedCalculated.setHours(0, 0, 0, 0);
        const normalizedShown = new Date(this.expiryDateShown);
        normalizedShown.setHours(0, 0, 0, 0);

        const calculatedTime = normalizedCalculated.getTime();
        const shownTime = normalizedShown.getTime();

        if (calculatedTime === shownTime) {
            return 'pi pi-check-circle';
        } else if (calculatedTime > shownTime) {
            return 'pi pi-exclamation-triangle';
        } else {
            return 'pi pi-times-circle';
        }
    }

    /**
     * Format date as YYYY-MM-DD
     */
    private formatDate(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    calculateShelfLife(): string {
        const mfgDate = this.getFieldValueFromDocument('BatchCertificate', 'product_information.manufacturing_date');
        const expDate = this.getFieldValueFromDocument('BatchCertificate', 'product_information.expiry_date');

        if (!mfgDate || !expDate) return 'N/A';

        try {
            const mfg = new Date(mfgDate);
            const exp = new Date(expDate);

            if (isNaN(mfg.getTime()) || isNaN(exp.getTime())) return 'N/A';

            // Calculate difference in months
            const yearsDiff = exp.getFullYear() - mfg.getFullYear();
            const monthsDiff = exp.getMonth() - mfg.getMonth();
            const totalMonths = yearsDiff * 12 + monthsDiff;

            return `${totalMonths} months`;
        } catch {
            return 'N/A';
        }
    }

    checkDINAvailable(): string {
        const dinValue = this.getFieldValueFromDocument('BatchCertificate', 'regulatory_and_customer_information.marketing_authorization_number');

        if (!dinValue) return 'No';

        // Check if it's a valid DIN (not empty, not N/A, has some numeric content)
        const hasNumeric = /\d/.test(dinValue);
        const isNotNA = !['n/a', 'na', 'not applicable', 'none'].includes(dinValue.toLowerCase().trim());

        return (hasNumeric && isNotNA) ? 'Yes' : 'No';
    }

    checkPackagingInspection(): string {
        const doc = this.shipment?.documents?.find(d => d.type === 'ReceivingInspectionForm');
        if (!doc?.parsedFields) return 'N/A';

        const inspectionFields = [
            'inspection_and_condition_checks.visual_condition_assessment',
            'inspection_and_condition_checks.temperature_monitoring',
            'inspection_and_condition_checks.temperature_excursion_results',
            'inspection_and_condition_checks.tampering_or_pest_evidence',
            'inspection_and_condition_checks.storage_location_or_requirements',
            'inspection_and_condition_checks.inspection_comments'
        ];

        // Collect all inspection field values into an array
        const inspectionValues: string[] = [];
        inspectionFields.forEach(fieldKey => {
            const field = doc.parsedFields?.find((f: any) => f.fieldKey === fieldKey);
            const value = field?.valueText || field?.valueDate || field?.valueNumber || field?.valueBoolean;
            if (value !== null && value !== undefined && value !== '') {
                inspectionValues.push(String(value));
            }
        });

        if (inspectionValues.length === 0) return 'N/A';

        // Combine all inspection field values into a single string for analysis
        const combinedComment = inspectionValues.join(' ').toLowerCase();

        // Check for negative keywords first (higher priority)
        const negativeKeywords = ['not acceptable', 'rejected', 'failed', 'no', 'damaged', 'poor', 'unacceptable'];
        if (negativeKeywords.some(keyword => combinedComment.includes(keyword))) {
            return 'No';
        }

        // Check for positive keywords
        const positiveKeywords = ['acceptable', 'good', 'satisfactory', 'ok', 'pass', 'yes', 'approved'];
        if (positiveKeywords.some(keyword => combinedComment.includes(keyword))) {
            return 'Yes';
        }

        return 'N/A';
    }

    getPackagingInspectionDetails(): string {
        const inspectionStatus = this.checkPackagingInspection();

        if (inspectionStatus === 'Yes' || inspectionStatus === 'N/A') {
            return 'N/A';
        }

        // If inspection is not acceptable, get the details
        const doc = this.shipment?.documents?.find(d => d.type === 'ReceivingInspectionForm');
        if (!doc?.parsedFields) return 'N/A';

        const details: string[] = [];

        const fieldsToCheck = [
            { key: 'inspection_and_condition_checks.visual_condition_assessment', label: 'Visual Condition' },
            { key: 'inspection_and_condition_checks.temperature_monitoring', label: 'Temperature' },
            { key: 'inspection_and_condition_checks.temperature_excursion_results', label: 'Temperature Excursion' },
            { key: 'inspection_and_condition_checks.tampering_or_pest_evidence', label: 'Tampering/Pest' },
            { key: 'inspection_and_condition_checks.inspection_comments', label: 'Comments' }
        ];

        fieldsToCheck.forEach(({ key, label }) => {
            const field = doc.parsedFields?.find((f: any) => f.fieldKey === key);
            const value = field?.valueText || field?.valueDate || field?.valueNumber;
            if (value) {
                details.push(`${label}: ${value}`);
            }
        });

        return details.length > 0 ? details.join('; ') : 'N/A';
    }

    async checkExistingSampleRequestPdf(): Promise<void> {
        if (!this.id) return;

        this.checkingSampleRequestPdf = true;
        try {
            const response = await firstValueFrom(
                this.http.get<{ data: { exists: boolean; downloadUrl?: string } }>(
                    `${APP_CONFIG.apiUrl}/shipments/${this.id}/sample-request-form/check`
                )
            );

            this.sampleRequestPdfExists = response?.data?.exists || false;
            this.sampleRequestPdfUrl = response?.data?.downloadUrl || null;
        } catch (error) {
            console.error('Error checking existing sample request PDF:', error);
            this.sampleRequestPdfExists = false;
            this.sampleRequestPdfUrl = null;
        } finally {
            this.checkingSampleRequestPdf = false;
        }
    }

    downloadSampleRequestPdf(): void {
        if (!this.sampleRequestPdfUrl) return;

        window.open(this.sampleRequestPdfUrl, '_blank');
    }

    generateSampleRequestPDF(): void {
        if (!this.shipment?.id) return;

        this.generatingSampleRequest = true;

        const dialogRef = this.primeDialogService.open(GenerateSampleRequestDialogComponent, {
            header: 'Generate Sample Request Form',
            width: '900px',
            contentStyle: { 'max-height': '85vh', overflow: 'auto' },
            modal: true,
            maskStyleClass: 'qc-dialog-overlay',
            data: {
                shipmentId: this.shipment.id,
            },
            dismissableMask: false,
            focusOnShow: false,
        });

        dialogRef.onClose.subscribe({
            next: async () => {
                this.generatingSampleRequest = false;
                await this.checkExistingSampleRequestPdf();
            },
        });
    }

    hasBatchCertificate(): boolean {
        return !!this.shipment?.documents?.find((d: any) => d.type === 'BatchCertificate');
    }

    canExportOverviewPDF(): boolean {
        // Check all requirements for exporting overview PDF
        return (
            this.isReceivingReportValidated() &&    // Step 1: Document uploaded and validated
            !!this.shipment?.productId &&           // Step 2: Product linked
            this.hasRequiredDocumentsProvided() &&  // Step 4: Documents Provided section filled
            this.getDispositionInconsistencies().length === 0  // No disposition checklist inconsistencies
        );
    }

    getDispositionInconsistencies(): string[] {
        const issues: string[] = [];

        // Check if deviations exist but "Deviations Closed" is inconsistent
        const hasAnyDeviations = (
            (this.documentProvision.fabricatorDeviations?.length || 0) +
            (this.documentProvision.fabricatorReworks?.length || 0) +
            (this.documentProvision.labDeviations?.length || 0)
        ) > 0;
        const deviationsClosed = this.documentProvision['deviationsClosedStatus'];

        if (!hasAnyDeviations && deviationsClosed === 'Yes') {
            issues.push('No deviations have been added but Deviations Closed is set to Yes.');
        }

        // Check for lab deviations with "Yes" approved but no document attached
        const labDeviations = this.documentProvision.labDeviations || [];
        for (let i = 0; i < labDeviations.length; i++) {
            const entry = labDeviations[i];
            if (entry.approved === 'Yes' && !entry.documentId) {
                issues.push(`Lab Deviation #${i + 1} is marked as Acceptable but has no document attached.`);
            }
        }

        return issues;
    }

    hasRequiredDocumentsProvided(): boolean {
        // Check if at least some documents have been provided/marked
        // Count how many documents have a status other than 'N/A' or empty
        let providedCount = 0;
        const requiredMinimum = 3; // Require at least 3 documents to be marked

        this.documentsProvidedFields.forEach(field => {
            if (field.provisionField) {
                const value = this.documentProvision[field.fieldKey];
                if (value && value !== 'N/A' && value !== '') {
                    providedCount++;
                }
            }
        });

        return providedCount >= requiredMinimum;
    }

    async checkExistingTestRequestPdf(): Promise<void> {
        if (!this.id) return;

        this.checkingTestRequestPdf = true;
        try {
            const response = await firstValueFrom(
                this.http.get<{ data: { exists: boolean; downloadUrl?: string } }>(
                    `${APP_CONFIG.apiUrl}/shipments/${this.id}/test-request-form/check`
                )
            );

            this.testRequestPdfExists = response?.data?.exists || false;
            this.testRequestPdfUrl = response?.data?.downloadUrl || null;
        } catch (error) {
            console.error('Error checking existing test request PDF:', error);
            this.testRequestPdfExists = false;
            this.testRequestPdfUrl = null;
        } finally {
            this.checkingTestRequestPdf = false;
        }
    }

    downloadTestRequestPdf(): void {
        if (!this.testRequestPdfUrl) return;

        window.open(this.testRequestPdfUrl, '_blank');
    }

    openGenerateTestRequestDialog(): void {
        if (!this.shipment?.id) {
            this.dialogService.error('No shipment found', 'Error');
            return;
        }

        // Check shipment.lotNumbers first, then fall back to parsed fields
        let batchNumber = 'N/A';
        if (this.shipment?.lotNumbers && this.shipment.lotNumbers.length > 0) {
            batchNumber = this.shipment.lotNumbers.join(', ');
        } else {
            const batchFieldKeys = ['batch_lot_number', 'manufacturer_lot_number', 'lot_batch_number', 'lot_number'];
            batchNumber = this.getFieldValueFromAllDocuments(batchFieldKeys, (field) => field.acceptedValueText || field.valueText) || 'N/A';
        }



        // Use new dynamic template-based dialog
        const dialogRef = this.primeDialogService.open(DynamicTestRequestDialogComponent, {
            header: 'Generate Test Request',
            width: '900px',
            contentStyle: { 'max-height': '80vh', overflow: 'auto' },
            data: {
                shipmentId: this.shipment.id,
                batchNumber: batchNumber
            },
            modal: true,
            dismissableMask: false,
            focusOnShow: false,
        });

        dialogRef.onClose.subscribe(async (result: boolean) => {
            if (result) {
                this.dialogService.success('Test Request PDF generated successfully', 'Success');
            }
            await this.checkExistingTestRequestPdf();
        });
    }
    exportOverviewPDF(): void {
        if (!this.shipment?.id) return;

        this.isExportingOverview = true;

        const overviewData = {
            shipmentInfo: {
                customer: this.shipment.customerName || 'N/A',
                shipmentRef: this.shipment.shipmentRef || 'N/A',
                assignees: this.shipment.assignees?.map(a => `${a.email || a.userId} (${a.role})`).join(', ') || 'N/A'
            },
            qcoReview: {} as Record<string, any>,
            documentsProvided: {} as Record<string, any>,
            testingRequirements: {} as Record<string, any>,
            disposition: {} as Record<string, any>
        };

        this.qcoReviewFields.forEach(field => {
            overviewData.qcoReview[field.label] = this.getFieldValue(field) || 'N/A';
        });

        this.documentsProvidedFields.forEach(field => {
            if (field.provisionField || field.inputField) {
                overviewData.documentsProvided[field.label] = this.documentProvision[field.fieldKey] || 'N/A';
            } else {
                overviewData.documentsProvided[field.label] = this.getFieldValueForSection(field);
            }
        });

        // Add dynamic deviation entries to overview
        (this.documentProvision.fabricatorDeviations || []).forEach((entry: any, i: number) => {
            overviewData.documentsProvided[`Fabricator Deviation #${i + 1}`] = entry.number || 'N/A';
            overviewData.documentsProvided[`Fabricator Deviation #${i + 1} Assessed and Approved`] = entry.approved || 'N/A';
            if (entry.approved === 'No') {
                overviewData.documentsProvided[`Fabricator Deviation #${i + 1} Details`] = entry.details || 'N/A';
            }
        });
        (this.documentProvision.fabricatorReworks || []).forEach((entry: any, i: number) => {
            overviewData.documentsProvided[`Fabricator Rework #${i + 1}`] = entry.number || 'N/A';
            overviewData.documentsProvided[`Fabricator Rework #${i + 1} Assessed and Approved`] = entry.approved || 'N/A';
            if (entry.approved === 'No') {
                overviewData.documentsProvided[`Fabricator Rework #${i + 1} Details`] = entry.details || 'N/A';
            }
        });

        this.testingRequirementsFields.forEach(field => {
            if (field.provisionField || field.inputField) {
                overviewData.testingRequirements[field.label] = this.documentProvision[field.fieldKey] || 'N/A';
            }
        });

        // Add dynamic lab deviation entries to disposition
        (this.documentProvision.labDeviations || []).forEach((entry: any, i: number) => {
            overviewData.disposition[`Lab Deviation #${i + 1}`] = entry.number || 'N/A';
            overviewData.disposition[`Lab Deviation #${i + 1} Available and Acceptable`] = entry.approved || 'N/A';
            if (entry.approved === 'No') {
                overviewData.disposition[`Lab Deviation #${i + 1} Details`] = entry.details || 'N/A';
            }
        });

        this.dispositionFields.forEach(field => {
            if (field.provisionField || field.inputField) {
                overviewData.disposition[field.label] = this.documentProvision[field.fieldKey] || 'N/A';
            }
        });

        this.http.post(`${APP_CONFIG.apiUrl}/shipments/${this.shipment.id}/overview-export-pdf`, overviewData, {
            responseType: 'blob'
        }).subscribe({
            next: (blob: Blob) => {
                const url = window.URL.createObjectURL(blob);
                const newWindow = window.open(url, '_blank');

                if (newWindow) {
                    setTimeout(() => {
                        window.URL.revokeObjectURL(url);
                    }, 100);

                    this.dialogService.success(
                        'Overview PDF generated successfully. It will open in a new tab.',
                        'Success'
                    );
                } else {
                    // Fallback to download if popup was blocked
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `overview-summary-${this.shipment?.id}-${new Date().toISOString().split('T')[0]}.pdf`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(url);

                    this.dialogService.success(
                        'Overview PDF generated and downloaded successfully',
                        'Success'
                    );
                }

                this.isExportingOverview = false;
            },
            error: async (error: any) => {
                console.error('Error generating overview PDF:', error);
                this.isExportingOverview = false;

                let errorMessage = 'Failed to generate overview PDF. Please try again.';
                if (error.status === 400 && error?.error?.message) {
                    errorMessage = error?.error?.message || errorMessage;
                }

                await this.dialogService.error(errorMessage, 'Generation Failed');
            }
        });
    }

    downloadAllDocuments(): void {
        if (!this.shipment?.id) return;

        this.isDownloadingAll = true;

        this.http.get(`${APP_CONFIG.apiUrl}/shipments/${this.shipment.id}/documents/download-all`, {
            responseType: 'blob',
        }).subscribe({
            next: (blob: Blob) => {
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `disposition-documents-${this.shipment!.id}-${new Date().toISOString().split('T')[0]}.zip`;
                link.click();
                window.URL.revokeObjectURL(url);
                this.isDownloadingAll = false;
            },
            error: async (error: any) => {
                console.error('Error downloading documents:', error);
                this.isDownloadingAll = false;
                await this.dialogService.error(
                    'Failed to download documents. Please try again.',
                    'Download Failed'
                );
            }
        });
    }

    async checkExistingPackagingInspectionPdf(): Promise<void> {
        if (!this.id) return;

        this.checkingPackagingInspectionPdf = true;
        try {
            const response = await firstValueFrom(
                this.http.get<{ data: { exists: boolean; downloadUrl?: string } }>(
                    `${APP_CONFIG.apiUrl}/shipments/${this.id}/packaging-inspection-form/check`
                )
            );

            this.packagingInspectionPdfExists = response?.data?.exists || false;
            this.packagingInspectionPdfUrl = response?.data?.downloadUrl || null;
        } catch (error) {
            console.error('Error checking existing packaging inspection PDF:', error);
            this.packagingInspectionPdfExists = false;
            this.packagingInspectionPdfUrl = null;
        } finally {
            this.checkingPackagingInspectionPdf = false;
        }
    }


    /**
     * Open packaging inspection dialog
     */
    openPackagingInspectionDialog(): void {
        if (!this.shipment?.id) {
            this.dialogService.error('No shipment found', 'Error');
            return;
        }

        const dialogRef = this.primeDialogService.open(PackagingInspectionDialogComponent, {
            header: 'Generate Packaging Inspection Report',
            width: '900px',
            data: {
                shipmentId: this.shipment.id,
            },
            modal: true,
            dismissableMask: false,
            focusOnShow: false,
        });

        dialogRef.onClose.subscribe(async (result: boolean) => {
            if (result) {
                this.dialogService.success('Packaging Inspection PDF saved successfully', 'Success');
            }
        });
    }

    // ==================== DOCUMENT PROVISION METHODS ====================

    loadDocumentProvision(): void {
        console.log('Loading document provision for shipment:', this.id);
        this.http.get<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/document-provision`).subscribe({
            next: (res) => {
                console.log('Raw response from backend:', res);
                // Convert snake_case from backend to camelCase for frontend
                // If res.data is null, keep the default N/A values
                const data = res.data?.data || {};
                console.log('Data to process:', data);

                this.documentProvision = {
                    // Original fields with file upload
                    warehouseReceivingReportStatus: data.warehouse_receiving_report_status ?? 'N/A',
                    warehouseReceivingReportDocumentId: data.warehouse_receiving_report_document_id ?? null,
                    fabCoaStatus: data.fab_coa_status ?? 'N/A',
                    fabCoaDocumentId: data.fab_coa_document_id ?? null,
                    fabCocStatus: data.fab_coc_status ?? 'N/A',
                    fabCocDocumentId: data.fab_coc_document_id ?? null,
                    fabComStatus: data.fab_com_status ?? 'N/A',
                    fabComDocumentId: data.fab_com_document_id ?? null,
                    hcGroup2Status: data.hc_group2_status ?? 'N/A',
                    hcGroup2DocumentId: data.hc_group2_document_id ?? null,
                    hcGroup3Status: data.hc_group3_status ?? 'N/A',
                    hcGroup3DocumentId: data.hc_group3_document_id ?? null,
                    hcGroup4Status: data.hc_group4_status ?? 'N/A',
                    hcGroup4DocumentId: data.hc_group4_document_id ?? null,
                    batchCertificateStatus: data.batch_certificate_status ?? 'N/A',
                    batchCertificateDocumentId: data.batch_certificate_document_id ?? null,
                    executedBatchRecordStatus: data.executed_batch_record_status ?? 'N/A',
                    executedBatchRecordDocumentId: data.executed_batch_record_document_id ?? null,

                    // Documents Provided - Additional fields
                    previouslyReviewedStatus: data.previously_reviewed_status ?? 'N/A',
                    previouslyReviewedRef: data.previously_reviewed_ref ?? 'N/A',
                    // Multi-deviation arrays
                    fabricatorDeviations: Array.isArray(data.fabricator_deviations) ? data.fabricator_deviations : [],
                    fabricatorReworks: Array.isArray(data.fabricator_reworks) ? data.fabricator_reworks : [],
                    warehouseReceivingApprovedStatus: data.warehouse_receiving_approved_status ?? 'N/A',
                    warehouseReceivingDetails: data.warehouse_receiving_details ?? 'N/A',
                    temperatureDataApprovedStatus: data.temperature_data_approved_status ?? 'N/A',
                    temperatureDataDetails: data.temperature_data_details ?? 'N/A',

                    // Testing Requirements fields
                    exemptFromTestingStatus: data.exempt_from_testing_status ?? 'N/A',
                    fullTestingStatus: data.full_testing_status ?? 'N/A',
                    fullTestingAcceptableStatus: data.full_testing_acceptable_status ?? 'N/A',
                    fullTestingAcceptableDocumentId: data.full_testing_acceptable_document_id ?? null,
                    annualConfirmatoryStatus: data.annual_confirmatory_status ?? 'N/A',
                    annualConfirmatoryAcceptableStatus: data.annual_confirmatory_acceptable_status ?? 'N/A',
                    annualConfirmatoryAcceptableDocumentId: data.annual_confirmatory_acceptable_document_id ?? null,
                    identityTestingStatus: data.identity_testing_status ?? 'N/A',
                    identityTestingAcceptableStatus: data.identity_testing_acceptable_status ?? 'N/A',
                    identityTestingAcceptableDocumentId: data.identity_testing_acceptable_document_id ?? null,
                    dinAcceptableStatus: data.din_acceptable_status ?? 'N/A',
                    packagingInspectionStatus: data.packaging_inspection_status ?? 'N/A',
                    packagingInspectionDocumentIds: data?.packaging_inspection_document_ids ?? [],
                    packagingInspectionDetails: data.packaging_inspection_details ?? 'N/A',
                    physicalInspectionChecklistStatus: data.physical_inspection_checklist_status ?? 'N/A',
                    physicalInspectionChecklistDocumentId: data.physical_inspection_checklist_document_id ?? null,

                    // Disposition fields
                    labDeviations: Array.isArray(data.lab_deviations) ? data.lab_deviations : [],
                    deviationsClosedStatus: data.deviations_closed_status ?? 'N/A',
                    dispositionComments: data.disposition_comments ?? 'N/A'
                };
                console.log('✅ Document provision loaded and set:', this.documentProvision);
                console.log('Example field value - fabCoaStatus:', this.documentProvision.fabCoaStatus);
            },
            error: (error) => {
                console.error('❌ Error loading document provision:', error);
            }
        });
    }

    // This method is kept for backward compatibility but is no longer used in the UI
    // Auto-save happens on each field change via onProvisionStatusChange()
    async saveDocumentProvision(): Promise<void> {
        const payload = {
            warehouse_receiving_report_status: this.documentProvision.warehouseReceivingReportStatus || 'N/A',
            warehouse_receiving_report_document_id: this.documentProvision.warehouseReceivingReportDocumentId || null,
            fab_coa_status: this.documentProvision.fabCoaStatus || 'N/A',
            fab_coa_document_id: this.documentProvision.fabCoaDocumentId,
            fab_coc_status: this.documentProvision.fabCocStatus || 'N/A',
            fab_coc_document_id: this.documentProvision.fabCocDocumentId,
            fab_com_status: this.documentProvision.fabComStatus || 'N/A',
            fab_com_document_id: this.documentProvision.fabComDocumentId,
            hc_group2_status: this.documentProvision.hcGroup2Status || 'N/A',
            hc_group2_document_id: this.documentProvision.hcGroup2DocumentId,
            hc_group3_status: this.documentProvision.hcGroup3Status || 'N/A',
            hc_group3_document_id: this.documentProvision.hcGroup3DocumentId,
            hc_group4_status: this.documentProvision.hcGroup4Status || 'N/A',
            hc_group4_document_id: this.documentProvision.hcGroup4DocumentId,
            batch_certificate_status: this.documentProvision.batchCertificateStatus || 'N/A',
            batch_certificate_document_id: this.documentProvision.batchCertificateDocumentId,
            executed_batch_record_status: this.documentProvision.executedBatchRecordStatus || 'N/A',
            executed_batch_record_document_id: this.documentProvision.executedBatchRecordDocumentId
        };

        try {
            await firstValueFrom(this.http.put(`${APP_CONFIG.apiUrl}/shipments/${this.id}/document-provision`, payload));
            await this.dialogService.success('Document provision data saved successfully!');
            this.loadDocumentProvision();
        } catch (error: any) {
            console.error('Error saving document provision:', error);
            await this.dialogService.error(
                error?.error?.message || 'Failed to save document provision data',
                'Save Failed'
            );
        }
    }

    async saveDocumentProvisionAsync(): Promise<void> {
        console.log('💾 Current documentProvision state before save:', this.documentProvision);

        // Convert camelCase to snake_case for backend
        const payload = {
            // Original fields with file upload
            warehouse_receiving_report_status: this.documentProvision.warehouseReceivingReportStatus || 'N/A',
            warehouse_receiving_report_document_id: this.documentProvision.warehouseReceivingReportDocumentId || null,
            fab_coa_status: this.documentProvision.fabCoaStatus || 'N/A',
            fab_coa_document_id: this.documentProvision.fabCoaDocumentId || null,
            fab_coc_status: this.documentProvision.fabCocStatus || 'N/A',
            fab_coc_document_id: this.documentProvision.fabCocDocumentId || null,
            fab_com_status: this.documentProvision.fabComStatus || 'N/A',
            fab_com_document_id: this.documentProvision.fabComDocumentId || null,
            hc_group2_status: this.documentProvision.hcGroup2Status || 'N/A',
            hc_group2_document_id: this.documentProvision.hcGroup2DocumentId || null,
            hc_group3_status: this.documentProvision.hcGroup3Status || 'N/A',
            hc_group3_document_id: this.documentProvision.hcGroup3DocumentId || null,
            hc_group4_status: this.documentProvision.hcGroup4Status || 'N/A',
            hc_group4_document_id: this.documentProvision.hcGroup4DocumentId || null,
            batch_certificate_status: this.documentProvision.batchCertificateStatus || 'N/A',
            batch_certificate_document_id: this.documentProvision.batchCertificateDocumentId || null,
            executed_batch_record_status: this.documentProvision.executedBatchRecordStatus || 'N/A',
            executed_batch_record_document_id: this.documentProvision.executedBatchRecordDocumentId || null,

            // Documents Provided - Additional fields
            previously_reviewed_status: this.documentProvision.previouslyReviewedStatus || 'N/A',
            previously_reviewed_ref: this.documentProvision.previouslyReviewedRef || 'N/A',
            // Multi-deviation arrays
            fabricator_deviations: this.documentProvision.fabricatorDeviations || [],
            fabricator_reworks: this.documentProvision.fabricatorReworks || [],
            warehouse_receiving_approved_status: this.documentProvision.warehouseReceivingApprovedStatus || 'N/A',
            warehouse_receiving_details: this.documentProvision.warehouseReceivingDetails || 'N/A',
            temperature_data_approved_status: this.documentProvision.temperatureDataApprovedStatus || 'N/A',
            temperature_data_details: this.documentProvision.temperatureDataDetails || 'N/A',

            // Testing Requirements fields
            exempt_from_testing_status: this.documentProvision.exemptFromTestingStatus || 'N/A',
            full_testing_status: this.documentProvision.fullTestingStatus || 'N/A',
            full_testing_acceptable_status: this.documentProvision.fullTestingAcceptableStatus || 'N/A',
            full_testing_acceptable_document_id: this.documentProvision.fullTestingAcceptableDocumentId || null,
            annual_confirmatory_status: this.documentProvision.annualConfirmatoryStatus || 'N/A',
            annual_confirmatory_acceptable_status: this.documentProvision.annualConfirmatoryAcceptableStatus || 'N/A',
            annual_confirmatory_acceptable_document_id: this.documentProvision.annualConfirmatoryAcceptableDocumentId || null,
            identity_testing_status: this.documentProvision.identityTestingStatus || 'N/A',
            identity_testing_acceptable_status: this.documentProvision.identityTestingAcceptableStatus || 'N/A',
            identity_testing_acceptable_document_id: this.documentProvision.identityTestingAcceptableDocumentId || null,
            din_acceptable_status: this.documentProvision.dinAcceptableStatus || 'N/A',
            packaging_inspection_status: this.documentProvision.packagingInspectionStatus || 'N/A',
            packaging_inspection_document_ids: this.documentProvision.packagingInspectionDocumentIds || [],
            packaging_inspection_details: this.documentProvision.packagingInspectionDetails || 'N/A',
            physical_inspection_checklist_status: this.documentProvision.physicalInspectionChecklistStatus || 'N/A',
            physical_inspection_checklist_document_id: this.documentProvision.physicalInspectionChecklistDocumentId || null,

            // Disposition fields
            lab_deviations: this.documentProvision.labDeviations || [],
            deviations_closed_status: this.documentProvision.deviationsClosedStatus || 'N/A',
            disposition_comments: this.documentProvision.dispositionComments || 'N/A'
        };

        console.log('📤 Sending payload to backend:', payload);

        try {
            const response = await firstValueFrom(this.http.put(`${APP_CONFIG.apiUrl}/shipments/${this.id}/document-provision`, payload));
            console.log('✅ Backend response:', response);
            // Don't reload here - let the caller decide when to reload
        } catch (error: any) {
            console.error('❌ Error saving document provision:', error);
            throw error;
        }
    }

    async saveDocumentProvisionToBackend(): Promise<void> {
        await this.saveDocumentProvisionAsync();
    }

    async loadShipmentAsync(): Promise<void> {
        try {
            const res = await firstValueFrom(this.http.get<{ data: ShipmentDetail }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}`));
            if (res?.data) {
                this.shipment = res.data;

                // Validation messages
                this.validationMessages = [];
                if (!this.shipment?.customer) this.validationMessages.push('Customer not set');
                if (!this.shipment?.assigneeName) this.validationMessages.push('Assignee not set');

                // Parse fields are now included in each document object (no more N+1 queries!)
                (this.shipment?.documents || []).forEach((d: any) => {
                    const fields = Array.isArray(d.parsedFields) ? d.parsedFields : [];

                    // IMPORTANT: Preserve user edits during reload
                    const existingFields = this.parsedFields[d.id] || [];
                    const hasUnsavedChanges = this.fieldsChanged[d.id];

                    this.parsedFields[d.id] = fields.map((x: any) => {
                        let originalValue;
                        if (x.isAccepted) {
                            originalValue = x.acceptedValueText ?? x.acceptedValueNumber ??
                                x.acceptedValueBoolean ?? x.acceptedValueDate;
                        } else {
                            originalValue = x.valueText ?? x.valueNumber ??
                                x.valueBoolean ?? x.valueDate;
                        }

                        // Preserve user's edit if there are unsaved changes
                        const existingField = existingFields.find(f => f.fieldKey === x.fieldKey);
                        const editValue = (hasUnsavedChanges && existingField) ? existingField._edit : originalValue;

                        return {
                            fieldKey: x.fieldKey,
                            confidence: x.confidence,
                            _edit: editValue,  // Use preserved edit value if available
                            _original: originalValue,
                            isAccepted: x.isAccepted || false
                        };
                    });

                    // Only reset fieldsChanged if there were no unsaved changes
                    if (!hasUnsavedChanges) {
                        this.fieldsChanged[d.id] = false;
                    }

                    this.fieldsAccepted[d.id] = fields.length > 0 && fields.every((f: any) => f.isAccepted);
                });
                this.canExport = this.getProgressPercent() === 100;
            }
        } catch (error: any) {
            console.error('Error loading shipment:', error);
            throw error;
        }
    }

    async onProvisionStatusChange(fieldKey: string, value: string): Promise<void> {
        this.documentProvision[fieldKey] = value;

        // Documents are preserved when changing status - only removed via explicit 'Remove' button
        console.log('Current documentProvision state:', this.documentProvision);

        // Auto-save the provision data
        this.provisionSaveStatus = 'saving';
        try {
            await this.saveDocumentProvisionAsync();
            this.provisionSaveStatus = 'saved';
            console.log('Auto-save completed successfully');
            // Reset to idle after 2 seconds
            setTimeout(() => {
                if (this.provisionSaveStatus === 'saved') {
                    this.provisionSaveStatus = 'idle';
                }
            }, 2000);
        } catch (error) {
            console.error('Error auto-saving provision status:', error);
            this.provisionSaveStatus = 'error';
            // Reset to idle after 3 seconds
            setTimeout(() => {
                if (this.provisionSaveStatus === 'error') {
                    this.provisionSaveStatus = 'idle';
                }
            }, 3000);
        }
    }

    onProvisionFileSelected(event: Event, fieldKey: string): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (file) {
            this.pendingProvisionFiles[fieldKey] = file;
        }
    }

    isRemovingProvisionDocument(fieldKey: string): boolean {
        return this.removingProvisionDocuments[fieldKey] || false;
    }

    async removeProvisionDocument(fieldKey: string): Promise<void> {
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const documentId = this.documentProvision[documentIdKey];

        if (!documentId) {
            console.warn('No document ID found for field:', fieldKey);
            return;
        }

        // Confirm removal
        const confirmed = await this.dialogService.confirm({
            title: 'Remove Document',
            message: 'Are you sure you want to remove this document? This action cannot be undone.',
            confirmLabel: 'Remove'
        });

        if (!confirmed) {
            return;
        }

        this.removingProvisionDocuments[fieldKey] = true;

        try {
            // Call backend to remove document and parsed fields
            await firstValueFrom(this.http.delete(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${documentId}`, {
                headers: { 'Content-Type': 'application/json' }
            }));


            this.documentProvision[documentIdKey] = null;

            // Clear any pending files
            this.pendingProvisionFiles[fieldKey] = null;

            // Save the updated provision data
            await this.saveDocumentProvisionAsync();

            // Refresh the document list to reflect changes
            await this.load();

            console.log('Document removed successfully');
            this.messageService.add({
                severity: 'success',
                summary: 'Document Removed',
                detail: 'Document and associated parsed fields have been removed successfully.'
            });

        } catch (error: any) {
            console.error('Error removing document:', error);
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: error.error?.message || 'Failed to remove document. Please try again.'
            });
        } finally {
            this.removingProvisionDocuments[fieldKey] = false;
        }
    }

    async uploadProvisionDocument(fieldKey: string): Promise<void> {
        const file = this.pendingProvisionFiles[fieldKey];
        if (!file) return;


        // Get the correct document type from mapping (all use LLM processing now)
        const documentType = this.provisionDocumentTypeMapping[fieldKey];
        if (!documentType) {
            console.error(`No document type mapping found for ${fieldKey}`);
            await this.dialogService.error('Invalid field configuration', 'Upload Failed');
            return;
        }

        // Set uploading status
        this.provisionUploadStatus[fieldKey] = { uploading: true };

        // Check if this is a multi-document field (testing category)
        const testingCategory = this.testingCategoryMapping[fieldKey];
        const isMultiDocument = !!testingCategory;

        // For single-document fields, treat upload as a replacement if document exists
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const oldDocumentId: string | null = !isMultiDocument ? (this.documentProvision?.[documentIdKey] || null) : null;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('documentType', documentType);

        // Add testing category for COA documents
        if (testingCategory) {
            formData.append('testingCategory', testingCategory);
            console.log(`📋 Testing category: ${testingCategory} for field: ${fieldKey}`);
        }

        // Only send oldDocumentId for single-document fields (replacement)
        if (oldDocumentId && !isMultiDocument) {
            formData.append('oldDocumentId', oldDocumentId);
        }

        try {
            console.log(`📤 Uploading document for field: ${fieldKey} with type: ${documentType}`);
            const res = await firstValueFrom(this.http.post<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents`, formData));

            const payload = res?.data || res;

            if (payload) {
                console.log('✅ Document uploaded:', payload);

                // For single-document fields, update the document ID in provision data
                // For multi-document fields, documents are linked by testingCategory, not stored in provision data
                if (!isMultiDocument) {
                    this.documentProvision[documentIdKey] = payload.documentId;
                    console.log(`🔗 Linked document ID ${payload.documentId} to ${documentIdKey}`);
                } else {
                    console.log(`📋 Multi-document upload - document linked by testingCategory: ${testingCategory}`);
                }

                // Update upload status with document info
                this.provisionUploadStatus[fieldKey] = {
                    uploading: false,
                    documentId: payload.documentId,
                    status: payload.status || 'processing'
                };

                // Clear the pending file
                this.pendingProvisionFiles[fieldKey] = null;

                // Save the provision data (only needed for single-document fields, but safe to call)
                if (!isMultiDocument) {
                    await this.saveDocumentProvisionAsync();
                    console.log('💾 Provision data saved');
                }

                // Reload shipment to get updated documents list
                await this.loadShipmentAsync();
                console.log('🔄 Shipment reloaded');

                // Reload provision data
                this.loadDocumentProvision();
                console.log('📋 Provision data reloaded');

                // Show success message
                await this.dialogService.success(
                    `Your document has been uploaded and is being processed by our AI system.\n\nYou can continue working while processing completes in the background.`,
                    'Document Uploaded'
                );
            }
        } catch (error: any) {
            console.error('❌ Error uploading provision document:', error);
            this.provisionUploadStatus[fieldKey] = { uploading: false };
            await this.dialogService.error(
                error?.error?.message || 'Failed to upload document',
                'Upload Failed'
            );
        }
    }

    getProvisionFieldValue(field: any): string {
        if (field.provisionField && field.fieldKey) {
            const status = this.documentProvision[field.fieldKey];
            return status || 'N/A';
        }
        return field.staticValue || '—';
    }

    // Get document object for a provision field
    getProvisionDocument(fieldKey: string): any {
        if (!this.shipment?.documents) {
            return null;
        }

        if (fieldKey === 'packagingInspectionStatus') {
            const preferredStatuses = new Set(['Completed', 'Parsed', 'Reviewed']);

            const groupedDocs = this.shipment.documents.filter(
                d => (d as any)?.type === 'PhysicalInspectionPhoto' && (d as any)?.mimeType === 'image/group'
            );

            const groupedPreferred = groupedDocs.find(d => {
                const status = (d as any)?.displayStatus || (d as any)?.status;
                return status && preferredStatuses.has(status);
            });
            if (groupedPreferred) {
                return groupedPreferred;
            }

            if (groupedDocs.length) {
                return groupedDocs[0];
            }

            const docIds: string[] = this.documentProvision.packagingInspectionDocumentIds || [];
            if (!docIds.length) {
                return null;
            }

            for (let i = docIds.length - 1; i >= 0; i--) {
                const doc = this.shipment.documents.find(d => d.id === docIds[i]);
                const status = (doc as any)?.displayStatus || (doc as any)?.status;
                if (doc && status && preferredStatuses.has(status)) {
                    return doc;
                }
            }

            for (let i = docIds.length - 1; i >= 0; i--) {
                const doc = this.shipment.documents.find(d => d.id === docIds[i]);
                if (doc) {
                    return doc;
                }
            }

            return null;
        }

        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const documentId = this.documentProvision[documentIdKey];

        if (!documentId) {
            return null;
        }

        return this.shipment.documents.find(d => d.id === documentId) || null;
    }

    // Check if document is being uploaded
    isProvisionDocumentUploading(fieldKey: string): boolean {
        return this.provisionUploadStatus[fieldKey]?.uploading || false;
    }

    // Check if document has been uploaded
    hasProvisionDocument(fieldKey: string): boolean {
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        return !!this.documentProvision[documentIdKey];
    }

    // Get all documents for a provision field by testing category
    getProvisionDocumentsByCategory(fieldKey: string): any[] {
        if (!this.shipment?.documents) {
            console.log(`📋 [${fieldKey}] No shipment or documents`);
            return [];
        }

        const testingCategory = this.testingCategoryMapping[fieldKey];
        if (!testingCategory) {
            // For non-COA fields, use old logic
            const doc = this.getProvisionDocument(fieldKey);
            return doc ? [doc] : [];
        }

        console.log(`📋 [${fieldKey}] Looking for testingCategory: ${testingCategory}`);
        console.log(`📋 [${fieldKey}] Total documents:`, this.shipment.documents.length);

        // Filter documents by type and testing category
        const filtered = this.shipment.documents.filter(d => {
            const isCOA = (d as any)?.type === 'CertificateOfAnalysis';
            const hasCategory = (d as any)?.testingCategory === testingCategory;

            console.log(`📋 [${fieldKey}] Doc ${d.id}: isCOA=${isCOA}, hasCategory=${hasCategory} (${(d as any)?.testingCategory})`);

            return isCOA && hasCategory;
        });

        console.log(`📋 [${fieldKey}] Filtered documents:`, filtered.length);
        return filtered;
    }

    // Check if a field supports multiple documents
    supportsMultipleDocuments(fieldKey: string): boolean {
        return !!this.testingCategoryMapping[fieldKey];
    }

    // Get all packaging inspection images (uploading + uploaded) for unified display
    getAllPackagingInspectionImages(fieldKey: string): Array<{
        id: string | null;
        name: string;
        status: string;
        isUploading: boolean;
        isClickable: boolean;
        showReplaceButton: boolean;
        url?: string;
        error?: string;
    }> {
        const images: Array<any> = [];

        // Add uploading/processing images from multiImageUploads
        const uploadData = this.multiImageUploads[fieldKey];
        if (uploadData?.files) {
            for (const fileData of uploadData.files) {
                const status = fileData.status === 'uploading' ? 'Uploading' :
                    fileData.status === 'processing' ? 'Processing' :
                        fileData.status === 'completed' ? 'Completed' :
                            fileData.status === 'error' ? 'Failed' : 'Pending';

                images.push({
                    id: fileData.documentId,
                    name: fileData.name,
                    status: status,
                    isUploading: fileData.status === 'uploading' || fileData.status === 'processing',
                    isClickable: false, // Not clickable while uploading/processing
                    showReplaceButton: fileData.status === 'error', // Only show replace on error
                    error: fileData.error
                });
            }
        }

        // Add uploaded documents from shipment
        const docIds = this.documentProvision.packagingInspectionDocumentIds || [];
        for (const docId of docIds) {
            const doc = this.shipment?.documents?.find(d => d.id === docId);

            if (!doc) continue;

            const parseStatus = (doc as any).parseStatus;
            const mlJobId = (doc as any).mlJobId;

            // Determine status based on parseStatus and mlJobId
            let status = 'Pending';
            if (parseStatus === 'Failed') {
                status = 'Failed';
            } else if (parseStatus === 'Parsed') {
                status = 'Complete';
            } else if (parseStatus === 'Processing' || parseStatus === 'Parsing') {
                status = 'Processing';
            } else if (parseStatus === 'Pending' && mlJobId) {
                status = 'Processing'; // If mlJobId exists but status is Pending, it's being processed
            } else if (parseStatus === 'Pending') {
                status = 'Uploading'; // Just uploaded, not yet sent to ML
            }

            const isCompleteOrFailed = status === 'Complete' || status === 'Failed';

            images.push({
                id: docId,
                name: this.getDocumentTitle(docId),
                status: status,
                isUploading: false,
                isClickable: status === 'Complete', // Only clickable when complete
                showReplaceButton: isCompleteOrFailed, // Show replace when complete or failed
                url: this.getDocumentUrl(docId)
            });
        }

        return images;
    }

    // Get document status (Pending, Processing, Completed, etc.)
    getProvisionDocumentStatus(fieldKey: string, docId?: string): string {
        // If docId is provided, find that specific document
        if (docId && this.shipment?.documents) {
            const doc = this.shipment.documents.find(d => d.id === docId)
            if (!doc) return 'Not uploaded';

            // Map parseStatus to display status
            const parseStatus = (doc as any).parseStatus;
            if (parseStatus === 'Pending') return 'Pending';
            if (parseStatus === 'Processing') return 'Processing';
            if (parseStatus === 'Parsed') return 'Complete';
            if (parseStatus === 'Failed') return 'Failed';

            return (doc as any).displayStatus || (doc as any).status || 'Unknown';
        }

        // Otherwise, use the original logic for single document fields
        const doc = this.getProvisionDocument(fieldKey);
        if (!doc) return 'Not uploaded';
        return doc.displayStatus || doc.status || 'Unknown';
    }

    // Check if document is parsed and can be viewed
    canViewProvisionDocument(fieldKey: string): boolean {
        const doc = this.getProvisionDocument(fieldKey);
        if (!doc) return false;

        const status = doc.displayStatus || doc.status;
        return status === 'Completed' || status === 'Parsed' || status === 'Reviewed';
    }

    // Navigate to review parsed data for provision document
    goToReviewTabForProvisionDoc(fieldKey: string): void {
        this.activeTabIndex = 1;

        const doc = this.getProvisionDocument(fieldKey);
        const docId = doc?.id;
        if (!docId) {
            return;
        }

        this.expandedReviewDocs = { ...this.expandedReviewDocs, [docId]: true };

        setTimeout(() => {
            const el = document.getElementById(`review-doc-${docId}`);
            if (!el) {
                return;
            }
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
    }

    // Navigate to review parsed data by document ID
    goToReviewTabForDocument(docId: string): void {
        this.activeTabIndex = 1;
        this.expandedReviewDocs = { ...this.expandedReviewDocs, [docId]: true };

        const doc: any = (this.shipment?.documents || []).find((d: any) => d.id === docId);
        const isCoa = doc?.type === 'CertificateOfAnalysis';
        const category = isCoa ? (doc?.testingCategory || 'RELEASE') : null;

        // Expand COA category accordion if it's a COA document
        if (category) {
            this.expandedCoaCategories = { ...this.expandedCoaCategories, [category]: true };
        }

        setTimeout(() => {
            if (category) {
                const catEl = document.getElementById(`review-coa-category-${category}`);
                if (catEl) {
                    catEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    // After scrolling to category, scroll to the document
                    setTimeout(() => {
                        const docEl = document.getElementById(`review-doc-${docId}`);
                        if (docEl) {
                            docEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                    }, 300);
                    return;
                }
            }
            // For non-COA documents, scroll directly to the document
            const el = document.getElementById(`review-doc-${docId}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 150);
    }

    // Remove document by ID
    async removeDocumentById(docId: string): Promise<void> {
        const confirmed = await this.dialogService.confirm({
            title: 'Remove Document',
            message: 'Are you sure you want to remove this document? This action cannot be undone.',
            confirmLabel: 'Remove'
        });
        if (!confirmed) return;

        try {
            await firstValueFrom(
                this.http.delete(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${docId}`)
            );

            await this.loadShipmentAsync();
            await this.dialogService.success('Document removed successfully', 'Success');
        } catch (error: any) {
            await this.dialogService.error(
                error?.error?.message || 'Failed to remove document',
                'Remove Failed'
            );
        }
    }

    getProvisionDocumentUrl(fieldKey: string): string | null {
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const documentId = this.documentProvision[documentIdKey];

        if (!documentId || !this.shipment?.documents) return null;

        const doc = this.shipment.documents.find(d => d.id === documentId);
        return doc ? documentId : null;
    }

    downloadProvisionDocument(fieldKey: string): void {
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const documentId = this.documentProvision[documentIdKey];
        const filename = this.getProvisionDocumentFilename(fieldKey);
        if (documentId && filename) {
            this.downloadDocument(documentId, filename);
        }
    }

    getProvisionDocumentFilename(fieldKey: string): string | null {
        const documentIdKey = fieldKey.replace('Status', 'DocumentId');
        const documentId = this.documentProvision[documentIdKey];

        if (!documentId || !this.shipment?.documents) return null;

        const doc = this.shipment.documents.find(d => d.id === documentId);
        return doc?.filename || null;
    }

    // ==================== CANCEL & STUCK JOB METHODS ====================

    // Check if document can be cancelled
    canCancelDocument(fieldKey: string): boolean {
        const doc = this.getProvisionDocument(fieldKey);
        if (!doc) {
            // console.log(`[Cancel Debug] No document found for fieldKey: ${fieldKey}`);
            return false;
        }

        // Check both parseStatus and mlJobStatus for cancellable states
        const parseStatus = (doc as any).parseStatus;
        const mlJobStatus = (doc as any).mlJobStatus;

        // console.log(`[Cancel Debug] fieldKey: ${fieldKey}, docId: ${doc.id}, parseStatus: ${parseStatus}, mlJobStatus: ${mlJobStatus}`);

        // Can cancel if document is Pending (waiting to start) or Processing/Parsing (in progress)
        const canCancel = parseStatus === 'Pending' || parseStatus === 'Parsing' ||
            mlJobStatus === 'PENDING' || mlJobStatus === 'RUNNING';

        // console.log(`[Cancel Debug] canCancel: ${canCancel}`);
        return canCancel;
    }

    // Check if document is currently being cancelled
    isCancellingDocument(fieldKey: string): boolean {
        const doc = this.getProvisionDocument(fieldKey);
        return doc ? this.cancellingDocuments.has(doc.id) : false;
    }

    // Check if provision document processing is stuck (> 5 minutes)
    isProvisionDocumentStuck(fieldKey: string): boolean {
        const doc = this.getProvisionDocument(fieldKey);
        if (!doc || this.getProvisionDocumentStatus(fieldKey) !== 'Processing') return false;

        const processingStartTime = (doc as any).mlProcessingStartedAt;
        if (!processingStartTime) return false;

        const elapsedMs = Date.now() - new Date(processingStartTime).getTime();
        return elapsedMs > STUCK_JOB_WARNING_MS; // 5 minutes
    }

    // Cancel document processing
    async cancelDocument(fieldKey: string): Promise<void> {
        const doc = this.getProvisionDocument(fieldKey);
        if (!doc) return;

        this.cancellingDocuments.add(doc.id);

        try {
            await firstValueFrom(this.mlJobStatusService.cancelMLJob(doc.id, 'CIR'));
            this.messageService.add({
                severity: 'success',
                summary: 'Cancelled',
                detail: 'Document processing cancelled successfully'
            });

            // Immediately update the document status locally
            if (this.shipment?.documents) {
                const docToUpdate = this.shipment.documents.find(d => d.id === doc.id);
                if (docToUpdate) {
                    (docToUpdate as any).parseStatus = 'Failed';
                    (docToUpdate as any).mlJobStatus = 'FAILED';
                    docToUpdate.isProcessing = false;
                }
            }

            // Then refresh shipment data from server
            await this.loadShipmentAsync();
        } catch (error: any) {
            console.error('Failed to cancel document:', error);
            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: error?.error?.message || 'Failed to cancel document processing'
            });
        } finally {
            this.cancellingDocuments.delete(doc.id);
        }
    }

    // ==================== MULTI-IMAGE UPLOAD METHODS ====================

    async onMultipleImagesSelected(event: Event, fieldKey: string): Promise<void> {
        const input = event.target as HTMLInputElement;
        const files: File[] = Array.from(input.files || []);

        if (files.length === 0) return;

        // Validate file types
        const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
        const invalidFiles = files.filter(f => !validTypes.includes(f.type));

        if (invalidFiles.length > 0) {
            await this.dialogService.error(
                `Invalid file type(s): ${invalidFiles.map(f => f.name).join(', ')}. Only PNG, JPEG, and JPG images are allowed.`,
                'Invalid File Type'
            );
            input.value = ''; // Reset input
            return;
        }

        // Initialize upload tracking
        this.multiImageUploads[fieldKey] = {
            files: files.map(f => ({
                file: f,
                name: f.name,
                status: 'pending',
                progress: 0,
                documentId: null,
                error: null
            })),
            totalFiles: files.length,
            completedFiles: 0
        };

        // Upload files
        await this.uploadMultipleImages(fieldKey);

        // Reset input
        input.value = '';
    }

    async uploadMultipleImages(fieldKey: string): Promise<void> {
        const uploadData = this.multiImageUploads[fieldKey];
        if (!uploadData) return;

        const documentType = this.provisionDocumentTypeMapping[fieldKey];
        if (!documentType) {
            console.error(`No document type mapping found for ${fieldKey}`);
            return;
        }

        // Upload files sequentially to avoid overwhelming the server
        // Backend will group by shipmentId + documentType (PhysicalInspectionPhoto)
        for (let i = 0; i < uploadData.files.length; i++) {
            await this.uploadSingleImage(fieldKey, i, documentType);
        }

        await this.loadShipmentAsync();

        // Clear the upload progress data to avoid showing duplicates
        // The actual documents are now loaded from shipment.documents
        delete this.multiImageUploads[fieldKey];
    }

    async uploadSingleImage(fieldKey: string, index: number, documentType: string): Promise<void> {
        const uploadData = this.multiImageUploads[fieldKey];
        if (!uploadData) return;

        const fileData = uploadData.files[index];
        fileData.status = 'uploading';

        const formData = new FormData();
        formData.append('file', fileData.file);
        formData.append('documentType', documentType);

        try {
            const res = await firstValueFrom(this.http.post<{ data: any }>(
                `${APP_CONFIG.apiUrl}/shipments/${this.id}/documents`,
                formData
            ));

            const payload = res?.data || res;

            if (payload?.documentId) {
                fileData.status = 'processing';
                fileData.documentId = payload.documentId;
                fileData.progress = 100;

                // Add to provision document IDs array
                if (!this.documentProvision.packagingInspectionDocumentIds) {
                    this.documentProvision.packagingInspectionDocumentIds = [];
                }
                this.documentProvision.packagingInspectionDocumentIds.push(payload.documentId);

                // Save provision data
                await this.saveDocumentProvisionAsync();

                uploadData.completedFiles++;
                fileData.status = 'completed';
            }
        } catch (error: any) {
            console.error(`Error uploading image ${index + 1}:`, error);
            fileData.status = 'error';
            fileData.error = error?.error?.message || 'Upload failed';
        }
    }

    getFileStatusIcon(status: string): string {
        switch (status) {
            case 'pending': return 'pi pi-clock text-gray-400';
            case 'uploading': return 'pi pi-spin pi-spinner text-blue-500';
            case 'processing': return 'pi pi-spin pi-spinner text-yellow-500';
            case 'completed': return 'pi pi-check-circle text-green-500';
            case 'error': return 'pi pi-times-circle text-red-500';
            default: return 'pi pi-question-circle text-gray-400';
        }
    }

    async removePackagingInspectionImage(documentId: string | null): Promise<void> {
        const confirmed = await this.dialogService.confirm({
            title: 'Remove Image',
            message: 'Are you sure you want to remove this image?',
            confirmLabel: 'Remove'
        });

        if (!confirmed) return;

        try {
            // Delete the document from backend
            await firstValueFrom(this.http.delete(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${documentId}`));

            // Remove from provision document IDs array
            const index = this.documentProvision.packagingInspectionDocumentIds.indexOf(documentId);
            if (index > -1) {
                this.documentProvision.packagingInspectionDocumentIds.splice(index, 1);
            }

            // Save provision data
            await this.saveDocumentProvisionAsync();

            // Reload shipment
            await this.loadShipmentAsync();
            this.loadDocumentProvision();

            await this.dialogService.success('Image removed successfully');
        } catch (error: any) {
            console.error('Error removing image:', error);
            await this.dialogService.error('Failed to remove image');
        }
    }

    getDocumentUrl(documentId: string): string | null {
        if (!this.shipment?.documents) return null;
        const doc = this.shipment.documents.find(d => d.id === documentId);
        return doc?.storageUri || null;
    }

    getDocumentTitle(documentId: string): string {
        if (!this.shipment?.documents) return 'Unknown';
        const doc = this.shipment.documents.find(d => d.id === documentId);
        return doc?.filename || doc?.type || 'Document';
    }

    // ==================== DOCUMENT COMPARISON METHODS ====================

    /**
     * Load documents available for comparison from this shipment
     */
    loadAvailableDocumentsForComparison(): void {
        if (!this.id) {
            console.log('[Document Comparison] No shipment ID available, skipping load');
            return;
        }

        console.log('[Document Comparison] Loading documents for comparison for shipment:', this.id);
        const url = `${APP_CONFIG.apiUrl}/shipments/${this.id}/documents-for-comparison`;
        console.log('[Document Comparison] API URL:', url);

        this.http
            .get<{ data: any[] }>(url)
            .subscribe({
                next: (res) => {
                    console.log('[Document Comparison] Received response:', res);
                    // Handle nested response structure: { data: { data: [...] } }
                    const documents = (res as any).data?.data || res.data || [];
                    console.log('[Document Comparison] Document count:', documents.length);
                    this.availableDocumentsForComparison = documents;
                    console.log('[Document Comparison] Available documents set to:', this.availableDocumentsForComparison);
                },
                error: (err) => {
                    console.error('[Document Comparison] Failed to load documents:', err);
                    console.error('[Document Comparison] Error status:', err.status);
                    console.error('[Document Comparison] Error message:', err.message);
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to load documents for comparison',
                    });
                },
            });
    }

    /**
     * Toggle document selection for comparison
     */
    toggleDocumentSelection(docId: string): void {
        const index = this.selectedComparisonDocs.indexOf(docId);
        if (index > -1) {
            // Deselect
            this.selectedComparisonDocs.splice(index, 1);
        } else {
            // Select (max 2)
            if (this.selectedComparisonDocs.length < 2) {
                this.selectedComparisonDocs.push(docId);
            } else {
                // Replace the first one
                this.selectedComparisonDocs[0] = docId;
                this.messageService.add({
                    severity: 'info',
                    summary: 'Selection Updated',
                    detail: 'Maximum 2 documents can be selected. First selection was replaced.',
                });
            }
        }
    }

    /**
     * Compare the selected documents
     */
    compareSelectedDocuments(): void {
        if (this.selectedComparisonDocs.length !== 2) {
            this.messageService.add({
                severity: 'warn',
                summary: 'Warning',
                detail: 'Please select exactly 2 documents to compare',
            });
            return;
        }

        // Navigate to comparison view
        this.router.navigate(['/release/compare'], {
            queryParams: {
                shipmentId: this.id,
                doc1: this.selectedComparisonDocs[0],
                doc2: this.selectedComparisonDocs[1],
            },
        });
    }

    /**
     * Format comparison value for display
     */
    formatComparisonValue(value: any): string {
        if (value === null || value === undefined) return 'Not specified';
        if (value instanceof Date) return new Date(value).toLocaleDateString();
        if (typeof value === 'boolean') return value ? 'Yes' : 'No';
        return String(value);
    }

    // ==================== MULTI-DEVIATION ENTRY MANAGEMENT ====================

    // Upload tracking for deviation entries
    deviationDocUploading: Record<string, boolean> = {};

    trackDeviationEntry(index: number): number {
        return index;
    }

    addDeviationEntry(type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations'): void {
        if (!Array.isArray(this.documentProvision[type])) {
            this.documentProvision[type] = [];
        }
        this.documentProvision[type].push({ number: '', approved: 'N/A', details: '', documentId: null, isExtracted: false });
        this.onDeviationEntryChange();
    }

    removeDeviationEntry(type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations', index: number): void {
        if (!Array.isArray(this.documentProvision[type])) return;
        this.documentProvision[type].splice(index, 1);
        this.onDeviationEntryChange();
    }

    async onDeviationEntryChange(): Promise<void> {
        this.provisionSaveStatus = 'saving';
        try {
            await this.saveDocumentProvisionAsync();
            this.provisionSaveStatus = 'saved';
            setTimeout(() => {
                if (this.provisionSaveStatus === 'saved') {
                    this.provisionSaveStatus = 'idle';
                }
            }, 2000);
        } catch (error) {
            console.error('Error auto-saving deviation entries:', error);
            this.provisionSaveStatus = 'error';
            setTimeout(() => {
                if (this.provisionSaveStatus === 'error') {
                    this.provisionSaveStatus = 'idle';
                }
            }, 3000);
        }
    }

    getDeviationDocumentType(type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations'): string {
        if (type === 'labDeviations') return 'LabDeviation';
        return 'FabricatorDeviation';
    }

    getDeviationDocument(type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations', index: number): any {
        const entries = this.documentProvision[type];
        if (!Array.isArray(entries) || !entries[index]?.documentId) return null;
        if (!this.shipment?.documents) return null;
        return this.shipment.documents.find((d: any) => d.id === entries[index].documentId) || null;
    }

    isDeviationDocUploading(type: string, index: number): boolean {
        return this.deviationDocUploading[`${type}_${index}`] || false;
    }

    async onDeviationFileSelected(event: Event, type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations', index: number): Promise<void> {
        const input = event.target as HTMLInputElement;
        const file = input?.files?.[0];
        if (!file) return;

        const key = `${type}_${index}`;
        this.deviationDocUploading[key] = true;

        const documentType = this.getDeviationDocumentType(type);
        const oldDocumentId = this.documentProvision[type]?.[index]?.documentId || null;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('documentType', documentType);
        if (oldDocumentId) {
            formData.append('oldDocumentId', oldDocumentId);
        }

        try {
            const res = await firstValueFrom(this.http.post<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents`, formData));
            const payload = res?.data || res;

            if (payload?.documentId) {
                this.documentProvision[type][index].documentId = payload.documentId;
                await this.saveDocumentProvisionAsync();
                await this.loadShipmentAsync();
                this.loadDocumentProvision();
                this.messageService.add({ severity: 'success', summary: 'Uploaded', detail: 'Document uploaded and processing' });
            }
        } catch (error: any) {
            console.error('Error uploading deviation document:', error);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: error?.error?.message || 'Failed to upload document' });
        } finally {
            this.deviationDocUploading[key] = false;
            // Reset file input
            input.value = '';
        }
    }

    downloadDeviationDocument(type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations', index: number): void {
        const doc = this.getDeviationDocument(type, index);
        if (!doc?.id) return;
        window.open(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${doc.id}/download`, '_blank');
    }

    async removeDeviationDocument(type: 'fabricatorDeviations' | 'fabricatorReworks' | 'labDeviations', index: number): Promise<void> {
        const entry = this.documentProvision[type]?.[index];
        if (!entry?.documentId) return;

        try {
            await firstValueFrom(this.http.delete(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${entry.documentId}`));
            entry.documentId = null;
            await this.saveDocumentProvisionAsync();
            await this.loadShipmentAsync();
            this.messageService.add({ severity: 'success', summary: 'Removed', detail: 'Document removed' });
        } catch (error: any) {
            console.error('Error removing deviation document:', error);
            this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to remove document' });
        }
    }

    // ==================== DEVIATION DETECTION ====================

    /**
     * Load deviation detection results for the shipment
     */
    loadLinkedDeviations(): void {
        if (!this.id) return;
        this.loadingLinkedDeviations = true;
        this.http.get<any>(`${APP_CONFIG.apiUrl}/deviations`, {
            params: { limit: '100' },
        }).subscribe({
            next: (response) => {
                const all = response.data || [];
                this.linkedDeviations = all.filter((d: any) => d.shipmentId === this.id);
                this.loadingLinkedDeviations = false;
            },
            error: () => {
                this.linkedDeviations = [];
                this.loadingLinkedDeviations = false;
            },
        });
    }

    navigateToDeviation(deviationId: string): void {
        this.router.navigate(['/reports/products/deviations', deviationId]);
    }

    loadDeviationDetection(type: 'mentions' | 'cross_document'): void {
        if (!this.id) return;

        if (type === 'mentions') {
            this.loadingDeviationMentions = true;
        } else {
            this.loadingDeviationCrossDoc = true;
        }

        this.http
            .get<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/deviation-detection?type=${type}`)
            .subscribe({
                next: (res) => {
                    // Handle nested response structure: { data: { data: {...} } }
                    const detection = (res as any).data?.data || res.data;
                    if (type === 'mentions') {
                        this.deviationDetectionMentions = detection;
                        this.loadingDeviationMentions = false;
                    } else {
                        this.deviationDetectionCrossDoc = detection;
                        this.loadingDeviationCrossDoc = false;
                    }
                },
                error: (err) => {
                    console.error(`[Deviation Detection] Failed to load ${type}:`, err);
                    if (type === 'mentions') {
                        this.loadingDeviationMentions = false;
                    } else {
                        this.loadingDeviationCrossDoc = false;
                    }
                },
            });
    }

    /**
     * Force re-analyze deviation detection
     */
    regenerateDeviationDetection(type: 'mentions' | 'cross_document'): void {
        if (!this.id) return;

        if (type === 'mentions') {
            if (this.regeneratingDeviationMentions) return;
            this.regeneratingDeviationMentions = true;
        } else {
            if (this.regeneratingDeviationCrossDoc) return;
            this.regeneratingDeviationCrossDoc = true;
        }

        this.http
            .post<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/deviation-detection/analyze?type=${type}`, {})
            .subscribe({
                next: (res) => {
                    // Handle nested response structure: { data: { data: {...} } }
                    const detection = (res as any).data?.data || res.data;
                    const label = type === 'mentions' ? 'AI Deviation Detection' : 'Cross-Document AI Analysis';
                    const count = detection?.deviationsFound?.length || 0;

                    if (type === 'mentions') {
                        this.deviationDetectionMentions = detection;
                        this.regeneratingDeviationMentions = false;
                    } else {
                        this.deviationDetectionCrossDoc = detection;
                        this.regeneratingDeviationCrossDoc = false;
                    }

                    this.messageService.add({
                        severity: 'success',
                        summary: 'Analysis Complete',
                        detail: `${label} completed. ${count} item(s) found.`,
                    });
                },
                error: (err) => {
                    console.error(`[Deviation Detection] Re-analysis failed for ${type}:`, err);
                    if (type === 'mentions') {
                        this.regeneratingDeviationMentions = false;
                    } else {
                        this.regeneratingDeviationCrossDoc = false;
                    }
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Error',
                        detail: 'Failed to re-analyze. Please try again.',
                    });
                },
            });
    }
}
