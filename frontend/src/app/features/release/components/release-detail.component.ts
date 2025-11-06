import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpStatusCode } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { HeaderComponent } from '@/app/shared/components';
import { CanAccessDirective } from '@/app/shared/directives/can-access.directive';
import { MultiSelectModule } from 'primeng/multiselect';
import { TabViewModule } from 'primeng/tabview';
import { ProgressBarModule } from 'primeng/progressbar';
import { BadgeModule } from 'primeng/badge';
import { DialogService } from '@/app/core/services/dialog.service';
import { ValidationDisplayComponent } from '@/app/shared/components/validation-display/validation-display.component';
import { ValidationBadgeComponent } from '@/app/shared/components/validation-badge/validation-badge.component';
import { PROCESSING_TIMEOUT_MS } from '@/app/core/constants/app.constants';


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
    updatedAt?: string | Date; // When document was last updated
    createdAt?: string | Date; // When document was created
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
    documents?: DocumentDetail[];
    createdAt?: string | Date;
    updatedAt?: string | Date;
    assignees?: { userId: string; role: string; email?: string }[];
}

@Component({
    selector: 'qc-release-detail',
    standalone: true,
    imports: [CommonModule, FormsModule, HeaderComponent, CanAccessDirective, MultiSelectModule, TabViewModule, ProgressBarModule, BadgeModule, ValidationDisplayComponent, ValidationBadgeComponent],
    template: `
        <qc-header title="Release {{ shipment?.shipmentRef || shipment?.id?.slice(0,8) || '' }}"></qc-header>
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
                                    <label class="block text-sm mb-1">Shipment Ref</label>
                                    <input class="border rounded px-3 py-2 w-full" [(ngModel)]="s.shipmentRef" />
                                </div>
                            </div>
                            <div class="mt-4" *canAccess="'update'" canAccessSubject="'shipments'">
                                <button class="bg-lime-600 text-white px-4 py-2 rounded" (click)="save()">Save</button>
                            </div>
                        </div>

                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-2">Assign Consultants/Auditors</h3>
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

                        <!-- Quality Control Officer Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Quality Control Officer (QCO) Review</h3>
                            <div class="space-y-2">
                                <div *ngFor="let field of qcoReviewFields" class="grid grid-cols-2 gap-4 py-2 border-b border-neutral-100">
                                    <label class="text-sm font-medium text-neutral-700">{{ field.label }}:</label>
                                    <span class="text-sm text-neutral-900">{{ getFieldValue(field) || '—' }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Documents Provided Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Documents Provided - Available and Acceptable (Attach to Disposition)</h3>
                            <div class="space-y-2">
                                <div *ngFor="let field of documentsProvidedFields" class="grid grid-cols-2 gap-4 py-2 border-b border-neutral-100">
                                    <label class="text-sm font-medium text-neutral-700">{{ field.label }}:</label>
                                    <span class="text-sm text-neutral-900">{{ getFieldValueForSection(field) }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Testing Requirements Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Testing Requirements</h3>
                            <div class="space-y-2">
                                <div *ngFor="let field of testingRequirementsFields" class="grid grid-cols-2 gap-4 py-2 border-b border-neutral-100">
                                    <label class="text-sm font-medium text-neutral-700">{{ field.label }}:</label>
                                    <span class="text-sm text-neutral-900">{{ getFieldValueForSection(field) }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Expiry Date Verification Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Expiry Date Verification</h3>
                            <div class="space-y-2">
                                <div *ngFor="let field of expiryDateFields" class="grid grid-cols-2 gap-4 py-2 border-b border-neutral-100">
                                    <label class="text-sm font-medium text-neutral-700">{{ field.label }}:</label>
                                    <span class="text-sm text-neutral-900">{{ getFieldValueForSection(field) }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Disposition Section -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Disposition</h3>
                            <div class="space-y-2">
                                <div *ngFor="let field of dispositionFields" class="grid grid-cols-2 gap-4 py-2 border-b border-neutral-100">
                                    <label class="text-sm font-medium text-neutral-700">{{ field.label }}:</label>
                                    <span class="text-sm text-neutral-900" [class.whitespace-pre-wrap]="field.label === 'Comments'">{{ getFieldValueForSection(field) }}</span>
                                </div>
                            </div>
                        </div>

                        <!-- Receiving Report Upload (REQUIRED FIRST) -->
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
                                            Step 1: Upload Receiving Report
                                            <span class="text-xs px-2 py-1 rounded-full bg-red-100 text-red-700 ml-2">REQUIRED FIRST</span>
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
                                    <label class="bg-neutral-800 text-white px-3 py-2 rounded cursor-pointer text-sm">
                                        Choose Receiving Report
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
                                    ℹ️ The Receiving Report establishes the lot number for this shipment. All other documents will be validated against it.
                                </p>
                            </div>

                            <!-- Show validation status if uploaded -->
                           <!-- <div *ngIf="hasReceivingReport() && !isReceivingReportValidated()" class="mt-3">
                                <qc-validation-display [shipmentId]="s.id" [documentId]="getReceivingReportDocId()"></qc-validation-display>
                            </div> -->

                            <!-- Show success message if validated -->
                            <div *ngIf="isReceivingReportValidated()" class="mt-3 p-3 bg-green-100 border border-green-300 rounded-lg">
                                <p class="text-sm text-green-800 font-medium">
                                    ✓ Receiving Report processed successfully! You can now upload other documents.
                                </p>
                            </div>
                        </div>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 2: Documents & Checklist -->
                    <p-tabPanel header="Documents">
                        <!-- Receiving Report Gate -->
                        <div *ngIf="!isReceivingReportValidated()" class="border-1 border-amber-300 bg-amber-50 rounded-lg overflow-hidden shadow-qc p-6 mb-4">
                            <div class="flex items-center gap-3">
                                <span class="text-3xl">🔒</span>
                                <div>
                                    <h3 class="text-lg font-semibold text-amber-900">Document Upload Locked</h3>
                                    <p class="text-sm text-amber-800">
                                        Please upload and validate the <strong>Receiving Report</strong> in the Overview tab first.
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
                                            [title]="!isReceivingReportValidated() ? 'Please upload and validate Receiving Report first' : ''"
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
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6" *ngIf="s.documents?.length">
                            <h3 class="text-lg font-semibold mb-4">Review & Accept Parsed Fields</h3>
                            <p class="text-sm text-neutral-600 mb-4">Review the AI-extracted data from each document. Edit values if needed, then click "Accept All" to confirm. Once accepted, you can still edit and click "Update" to save changes.</p>
                            <div class="space-y-6">
                                <div *ngFor="let d of s.documents; trackBy: trackByDocumentId" class="border-1 border-neutral-150 rounded-lg p-6 bg-neutral-25">
                                    <div class="flex items-start justify-between mb-4 pb-3 border-b border-neutral-150">
                                        <div>
                                            <div class="flex items-center gap-2">
                                                <div class="font-semibold text-base">{{ d.type }}</div>
                                                <!-- Processing status badge -->
                                                <span class="text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1" *ngIf="d.isProcessing"
                                                      style="background-color: #3b82f6; color: white;">
                                                    <i class="pi pi-spin pi-spinner" style="font-size: 0.75rem;"></i>
                                                    Processing
                                                </span>
                                                <!-- Display status badge -->
                                                <span class="text-xs px-2 py-0.5 rounded-full" *ngIf="d.displayStatus && !d.isProcessing"
                                                      [ngClass]="{
                                                          'bg-green-100 text-green-800': d.displayStatus === 'Completed',
                                                          'bg-neutral-100 text-neutral-600': d.displayStatus === 'Pending',
                                                          'bg-purple-100 text-purple-800': d.displayStatus === 'Archived',
                                                          'bg-red-100 text-red-800': d.displayStatus === 'Failed'
                                                      }">
                                                    {{ d.displayStatus }}
                                                </span>
                                                <!-- Reviewed badge -->
                                                <span class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800" *ngIf="fieldsAccepted[d.id] && !fieldsChanged[d.id]">
                                                    ✓ Reviewed
                                                </span>
                                                <!-- Validation badge -->
                                                <qc-validation-badge [shipmentId]="s.id" [documentId]="d.id"></qc-validation-badge>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer"
                                                   (click)="downloadDocument(d.id, d.filename)">
                                                    {{ d.filename }}
                                                </a>
                                            </div>
                                            <div class="text-xs text-amber-600 mt-1" *ngIf="fieldsChanged[d.id] || tablesChanged[d.id]">
                                                ● Unsaved changes
                                            </div>
                                        </div>
                                        <button class="px-4 py-2 rounded hover:bg-lime-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                [ngClass]="d.displayStatus === 'Archived' ? 'bg-green-600 text-white' : 'bg-lime-600 text-white'"
                                                (click)="confirmAndAcceptDocument(d.id)"
                                                [disabled]="isAcceptButtonDisabled(d)"
                                                *canAccess="'update'" canAccessSubject="'shipments'">
                                            {{ d.displayStatus === 'Archived' ? 'Archived' : ((fieldsAccepted[d.id] || tablesAccepted[d.id]) ? 'Update' : 'Accept All') }}
                                        </button>
                                    </div>
                                    <!-- Processing indicator - Stuck/Failed -->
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
                                    <!-- Processing indicator - Active -->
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
                                    <div *ngIf="(parsedFields[d.id] || []).length === 0 && (parsedTables[d.id] || []).length === 0 && !d.isProcessing && d.displayStatus !== 'Archived'" class="text-sm text-neutral-600 py-4">
                                        No parsed fields or tables available for this document.
                                    </div>

                                    <!-- Validation Results -->
                                    <div class="mb-6" *ngIf="(parsedFields[d.id] || []).length > 0 && !d.isProcessing">
                                        <qc-validation-display [shipmentId]="s.id" [documentId]="d.id"></qc-validation-display>
                                    </div>

                                    <!-- Parsed Fields Section -->
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4" *ngIf="(parsedFields[d.id] || []).length > 0">
                                        <div *ngFor="let f of parsedFields[d.id]" class="flex flex-col gap-1">
                                            <div>
                                                <label class="text-sm font-medium text-neutral-700">{{ formatFieldKey(f.fieldKey) }}</label>
                                            </div>
                                            <input class="border border-neutral-250 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500 focus:border-transparent"
                                                   [(ngModel)]="f._edit"
                                                   (ngModelChange)="onFieldChange(d.id)"
                                                   [ngModelOptions]="{standalone: true}"
                                                   placeholder="Enter value..." />
                                        </div>
                                    </div>

                                    <!-- Parsed Tables Section -->
                                    <div *ngIf="(parsedTables[d.id] || []).length > 0" class="mt-6">
                                        <h4 class="text-md font-semibold mb-3 text-neutral-800">Extracted Tables</h4>
                                        <div *ngFor="let table of parsedTables[d.id]; let tableIdx = index" class="mb-6">
                                            <div class="flex items-center justify-between mb-2">
                                                <h5 class="text-sm font-medium text-neutral-700">{{ table.tableName }}</h5>
                                                <span class="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800" *ngIf="table.isAccepted">
                                                    ✓ Accepted
                                                </span>
                                            </div>
                                            <div class="overflow-x-auto border border-neutral-200 rounded-lg">
                                                <table class="min-w-full divide-y divide-neutral-200">
                                                    <thead class="bg-neutral-50">
                                                        <tr>
                                                            <th *ngFor="let col of getTableColumns(table)" 
                                                                class="px-3 py-2 text-left text-xs font-medium text-neutral-700 uppercase tracking-wider">
                                                                {{ formatFieldKey(col) }}
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody class="bg-white divide-y divide-neutral-200">
                                                        <tr *ngFor="let row of table._editRows; let rowIdx = index" 
                                                            class="hover:bg-neutral-25">
                                                            <td *ngFor="let col of getTableColumns(table)" 
                                                                class="px-3 py-2 whitespace-nowrap text-sm">
                                                                <input 
                                                                    class="w-full border border-neutral-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-lime-500 focus:border-transparent"
                                                                    [(ngModel)]="row[col]"
                                                                    (ngModelChange)="onTableCellChange(d.id, tableIdx, rowIdx, col, $event)"
                                                                    [ngModelOptions]="{standalone: true}"
                                                                    placeholder="Enter value..." />
                                                            </td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mt-4" *ngIf="!s.documents?.length">
                            <p class="text-neutral-600 text-center">No documents uploaded yet. Upload documents in the "Documents" tab to see parsed data.</p>
                        </div>
                    </p-tabPanel>

                    <!-- Tab 4: Disposition Summary -->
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

                    <!-- Tab 5: Validation & Export -->
                    <p-tabPanel header="Validation & Export">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Shipment Validation Summary</h3>
                            <qc-validation-display [shipmentId]="s.id"></qc-validation-display>
                        </div>

                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-2">Record Timestamps</h3>
                            <div class="text-sm">Created: {{ s.createdAt | date: 'medium' }}</div>
                            <div class="text-sm">Updated: {{ s.updatedAt || s.createdAt | date: 'medium' }}</div>
                        </div>

                        <!-- Steps Panel -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-2">Steps</h3>
                            <div class="space-y-2">
                                <div *ngFor="let st of steps" class="flex items-center justify-between text-sm">
                                    <div>
                                        <span class="font-medium">{{ st.order }}. {{ st.name }}</span>
                                        <span class="ms-2 px-2 py-0.5 rounded-full" [ngClass]="{
                                            'bg-green-100 text-green-800': st.status==='Completed',
                                            'bg-neutral-100 text-neutral-800': st.status==='Pending',
                                            'bg-yellow-100 text-yellow-800': st.status==='Skipped'
                                        }">{{ st.status }}</span>
                                    </div>
                                    <div class="flex gap-2" [canAccess]="'update'" [canAccessSubject]="'shipments'">
                                        <button class="text-xs px-2 py-1 rounded border" (click)="updateStep(st.name, 'Completed')">Complete</button>
                                        <button class="text-xs px-2 py-1 rounded border" (click)="updateStep(st.name, 'Skipped')">Skip</button>
                                    </div>
                                </div>
                            </div>
                            <div class="mt-4 flex items-center gap-2">
                                <button class="bg-neutral-800 text-white px-3 py-2 rounded disabled:opacity-50" (click)="exportCsv()" [disabled]="!canExport">
                                    Export CSV
                                </button>
                                <span class="text-xs text-neutral-600" *ngIf="!canExport">Complete all required documents (100% progress) to enable export</span>
                            </div>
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

    id = '';
    shipment: ShipmentDetail | null = null;
    private pollingInterval: any = null;
    mockParsed: any = null;
    documentType = 'Other';
    validationMessages: string[] = [];
    parsedSnapshots: Array<{ type: string; filename?: string; preview?: string }> = [];
    assigneeUserId = '';
    assigneeRole = 'Disposition Consultant';
    assigneeOptions: { label: string; value: string }[] = [];
    assignees: string[] = [];
    pendingFile: File | null = null;
    selectedFileName = '';
    isUploading = false;  // Track upload state
    parsedFields: Record<string, Array<{ fieldKey: string; _edit: any; _original: any; isAccepted: boolean; confidence?: number }>> = {};
    fieldsChanged: Record<string, boolean> = {};  // Track if document fields have been modified
    fieldsAccepted: Record<string, boolean> = {};  // Track if document fields have been accepted
    parsedTables: Record<string, Array<{ tableName: string; rows: Record<string, any>[]; _editRows: Record<string, any>[]; _originalRows: Record<string, any>[]; isAccepted: boolean }>> = {};
    tablesChanged: Record<string, boolean> = {};  // Track if document tables have been modified
    tablesAccepted: Record<string, boolean> = {};  // Track if document tables have been accepted
    disposition: any = null;
    steps: Array<{ name: string; status: string; order: number }> = [];
    canExport = false;

    // Receiving Report specific
    pendingReceivingReportFile: File | null = null;
    receivingReportFileName = '';
    isUploadingReceivingReport = false;

    // Tab management
    activeTabIndex: number = 0;

    qcoReviewFields = [
        { label: 'QCI Customer', documentType: 'BatchCertificate', fieldKey: 'regulatory_and_customer_information.customer_name_or_code' },
        { label: 'Receiving Date', documentType: 'ReceivingInspectionForm', fieldKey: 'report_metadata.date_of_receipt', isDate: true },
        { label: 'Receiving#', documentType: 'ReceivingInspectionForm', fieldKey: 'report_metadata.document_number' },
        { label: 'Brand, Product Name, Size', documentType: 'BatchCertificate', fieldKey: 'product_information.product_name' },
        { label: 'Product Item Code', documentType: 'CertificateOfAnalysis', fieldKey: 'metadata.product_name' },
        { label: 'DIN/NPN?', documentType: 'BatchCertificate', fieldKey: 'regulatory_and_customer_information.marketing_authorization_number', isDINToggle: true },
        { label: 'DIN/NPN#', documentType: 'BatchCertificate', fieldKey: 'regulatory_and_customer_information.marketing_authorization_number' },
        { label: 'Lot#', documentType: 'BatchCertificate', fieldKey: 'product_information.batch_lot_number' },
        { label: 'Fabricator', documentType: 'ReceivingInspectionForm', fieldKey: 'report_metadata.client_supplier_shipper' },
        { label: 'Warehouse', documentType: 'BatchCertificate', fieldKey: 'manufacturer_information.manufacturer_address' }
    ];

    documentsProvidedFields = [
        { label: "Fabricator's/Manufacturer's C of A", documentType: 'CertificateOfAnalysis', checkDocumentExists: true },
        { label: "Fabricator's/Manufacturer's C of C", documentType: 'CertificateOfConformance', checkDocumentExists: true },
        { label: "Fabricator's/Manufacturer's C of M", documentType: 'CertificateOfManufacture', checkDocumentExists: true },
        { label: 'HC Group 2 Lot Release Letter', staticValue: 'N/A' },
        { label: 'HC Group 3 Lot Release Letter', staticValue: 'N/A' },
        { label: 'HC Group 4 Faxback', staticValue: 'N/A' },
        { label: 'Batch Certificate', documentType: 'BatchCertificate', checkDocumentExists: true },
        { label: 'Executed Batch Record', staticValue: 'N/A' },
        { label: 'Previously Reviewed?', staticValue: 'No' },
        { label: 'Reference # of previously reviewed', staticValue: 'N/A' },
        { label: 'Fabricator Deviation #', staticValue: 'N/A' },
        { label: 'Fabricator Deviation Assessed and Approved?', staticValue: 'N/A' },
        { label: 'If Fabricator Deviation Not Approved Provide Details', staticValue: 'N/A' },
        { label: 'Fabricator Rework #', staticValue: 'N/A' },
        { label: 'Fabricator Rework Assessed and Approved?', staticValue: 'N/A' },
        { label: 'If Fabricator Rework Not Approved Provide Details', staticValue: 'N/A' },
        { label: 'Warehouse Receiving Report(s), Shipment Condition and Trailer Inspection Assessed and Approved', documentType: 'ReceivingInspectionForm', fieldKey: 'sign_off_and_verification.approval_comments', customLogic: 'checkApprovalComments' },
        { label: 'If Warehouse Receiving Reports, Shipment Condition and Trailer Inspection are Not Acceptable Provide Details', staticValue: 'N/A' },
        { label: 'Temperature Data Loggers Information Assessed and Approved?', staticValue: 'N/A' },
        { label: 'If Temperature Data Loggers Not Approved Provide Details', staticValue: 'N/A' }
    ];

    testingRequirementsFields = [
        { label: 'Exempt from Identity and Confirmatory Testing?', staticValue: 'Yes' },
        { label: 'Full testing', staticValue: 'N/A' },
        { label: 'Full testing Available and Acceptable?', staticValue: 'N/A' },
        { label: 'Annual Confirmatory', staticValue: 'N/A' },
        { label: 'Annual Confirmatory Available and Acceptable', staticValue: 'N/A' },
        { label: 'Identity Testing', staticValue: 'N/A' },
        { label: 'Identity Testing Available and Acceptable?', staticValue: 'N/A' },
        { label: 'Unique Identifier (DIN) Available and Acceptable?', customLogic: 'checkDINAvailable' },
        { label: 'Packaging Inspection Available and Acceptable?', customLogic: 'checkPackagingInspection' },
        { label: 'If Packaging Inspection not Available and Acceptable provide details', customLogic: 'getPackagingInspectionDetails' }
    ];

    expiryDateFields = [
        { label: 'Date of Manufacture', documentType: 'BatchCertificate', fieldKey: 'product_information.manufacturing_date', isDate: true },
        { label: 'Shelf Life (months)', customLogic: 'calculateShelfLife' },
        { label: 'Calculated Expiry Date', documentType: 'BatchCertificate', fieldKey: 'product_information.expiry_date', isDate: true },
        { label: 'Expiry Date on Product', documentType: 'BatchCertificate', fieldKey: 'product_information.expiry_date', isDate: true }
    ];

    dispositionFields = [
        { label: 'Record Deviation(s) #', staticValue: 'N/A' },
        { label: 'Deviations Closed?', staticValue: 'N/A' },
        { label: 'Testing Lab Deviation # (for OOS)', documentType: 'LabDeviation', fieldKey: 'reportIdentification.investigationNumber' },
        { label: 'Testing Lab Deviation # (for OOS) Available and Acceptable?', staticValue: 'N/A' },
        { label: 'Comments', documentType: 'LabDeviation', fieldKey: 'investigationConclusion.conclusionSummary' },
        // { label: 'Status', staticValue: 'Approved' },
        // { label: 'Quantity Dispositioned (specify units or cases)', staticValue: '2130' }
    ];

    ngOnInit(): void {
        this.id = this.route.snapshot.paramMap.get('id') || '';
        this.load();
        this.startPolling();

        // Load dropdown options like Create Release
        const http = this.http;
        http.get<{ data: Array<{ id: string; email: string }> }>(`${APP_CONFIG.apiUrl}/users?role=Disposition%20Consultant`).subscribe((res) => {
            this.assigneeOptions = [...this.assigneeOptions, ...res.data.map((u) => ({ label: `${u.email} (Consultant)`, value: u.id }))];
        });
        http.get<{ data: Array<{ id: string; email: string }> }>(`${APP_CONFIG.apiUrl}/users?role=Auditor`).subscribe((res) => {
            this.assigneeOptions = [...this.assigneeOptions, ...res.data.map((u) => ({ label: `${u.email} (Auditor)`, value: u.id }))];
        });
    }

    ngOnDestroy(): void {
        this.stopPolling();
    }

    /**
     * TrackBy function to prevent unnecessary component re-renders in *ngFor
     * This stops validation badges from re-fetching data on every change detection cycle
     */
    trackByDocumentId(index: number, document: DocumentDetail): string {
        return document.id;
    }

    load(includeDisposition = true): void {
        // Single API call now returns EVERYTHING: shipment, documents with parsedFields, checklist, and steps
        this.http.get<{ data: ShipmentDetail }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}`).subscribe({
            next: (res) => {
                this.shipment = res.data;

                // Validation messages
                this.validationMessages = [];
                if (!this.shipment?.customer) this.validationMessages.push('Customer not set');
                if (!this.shipment?.assigneeName) this.validationMessages.push('Assignee not set');

                // Parse fields are now included in each document object (no more N+1 queries!)
                (this.shipment?.documents || []).forEach((d: any) => {
                    const fields = Array.isArray(d.parsedFields) ? d.parsedFields : [];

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

                        return {
                            fieldKey: x.fieldKey,
                            confidence: x.confidence,
                            _edit: originalValue,
                            _original: originalValue,  // Store original value to detect changes
                            isAccepted: x.isAccepted || false  // Track if field has been accepted
                        };
                    });
                    this.fieldsChanged[d.id] = false;  // Initially no changes
                    // Check if ALL fields in this document have been accepted
                    this.fieldsAccepted[d.id] = fields.length > 0 && fields.every((f: any) => f.isAccepted);

                    // Handle tables
                    const tables = Array.isArray(d.tables) ? d.tables : [];
                    this.parsedTables[d.id] = tables.map((table: any) => {
                        const rows = Array.isArray(table.rows) ? table.rows : [];
                        // Deep clone rows for editing
                        const editRows = JSON.parse(JSON.stringify(rows));
                        const originalRows = JSON.parse(JSON.stringify(rows));

                        return {
                            tableName: table.tableName || table.name || 'Unnamed Table',
                            rows: rows,
                            _editRows: editRows,
                            _originalRows: originalRows,
                            isAccepted: table.isAccepted || false
                        };
                    });
                    this.tablesChanged[d.id] = false;
                    this.tablesAccepted[d.id] = tables.length > 0 && tables.every((t: any) => t.isAccepted);
                });

                // Steps are now included in the response
                this.steps = Array.isArray((this.shipment as any).steps) ? (this.shipment as any).steps : [];
                // Enable export when progress is 100%
                this.canExport = this.getProgressPercent() === 100;
            },
            error: async (error) => {
                console.error('Error loading shipment:', error);

                // Handle 403 Forbidden - user doesn't have access to this shipment
                if (error.status === HttpStatusCode.Forbidden) {
                    await this.dialogService.error(
                        'You do not have access to this shipment. You will be redirected to the releases list.',
                        'Access Denied'
                    );
                    this.router.navigate(['/release']);
                } else if (error.status === HttpStatusCode.NotFound) {
                    await this.dialogService.error(
                        'This shipment was not found. You will be redirected to the releases list.',
                        'Not Found'
                    );
                    this.router.navigate(['/release']);
                } else {
                    // Other errors - show error but don't redirect
                    await this.dialogService.error(
                        error.error?.message || 'Failed to load shipment details. Please try again.',
                        'Error Loading Shipment'
                    );
                }
            }
        });

        // Load disposition view only when needed (initial load or explicit request)
        // Don't reload disposition on every poll - it's heavy and rarely changes during document processing
        if (includeDisposition) {
            this.http.get<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/disposition`).subscribe({
                next: (r) => (this.disposition = r?.data),
                error: (error) => {
                    // Silently handle disposition errors - not critical for main view
                    if (error.status === 403 || error.status === 404) {
                        console.warn('Cannot load disposition:', error.status);
                    }
                }
            });
        }
    }

    save(): void {
        if (!this.shipment) return;
        const { customer, assigneeName, shipmentRef } = this.shipment;
        this.http
            .put<{ data: ShipmentDetail }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}`, { customer, assigneeName, shipmentRef })
            .subscribe((res) => {
                this.shipment = res.data;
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

    updateStep(name: string, status: 'Pending' | 'Skipped' | 'Completed'): void {
        this.http
            .put<{ data: any[] }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/steps/${encodeURIComponent(name)}`, { status })
            .subscribe((res) => {
                this.steps = Array.isArray(res.data) ? res.data : [];
                // Reload to update progress
                this.load();
            });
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
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/assignees`, {
                assignees: [{ userId: this.assigneeUserId, role: this.assigneeRole }],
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
                assignees: selected.map((id) => ({ userId: id, role: this.assigneeRole })),
            })
            .subscribe(() => {
                this.assignees = [];
                this.load();
            });
    }

    isAcceptButtonDisabled(d: any): boolean {
        const noParsedContent = !(this.parsedFields[d.id] || []).length && !(this.parsedTables[d.id] || []).length;
        const isAcceptedAndUnchanged = this.fieldsAccepted[d.id] && this.tablesAccepted[d.id] && !this.fieldsChanged[d.id] && !this.tablesChanged[d.id];
        return d.displayStatus === 'Archived' || noParsedContent || isAcceptedAndUnchanged;
    }

    removeAssignee(userId: string, role: string): void {
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/assignees/remove`, { userId, role })
            .subscribe(() => this.load());
    }

    isArchiveType(docType: string): boolean {
        return ['ExecutedBatchRecord', 'PhysicalInspectionPhoto', 'DataLoggerReport', 'CertificateOfCalibration'].includes(docType);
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

    onFieldChange(docId: string): void {
        // Check if any field has been modified from its original value
        const fields = this.parsedFields[docId] || [];
        this.fieldsChanged[docId] = fields.some(f => f._edit !== f._original);
    }

    onTableCellChange(docId: string, tableIndex: number, rowIndex: number, columnKey: string, value: any): void {
        const tables = this.parsedTables[docId] || [];
        if (tables[tableIndex] && tables[tableIndex]._editRows[rowIndex]) {
            tables[tableIndex]._editRows[rowIndex][columnKey] = value;
            // Check if table has been modified
            this.checkTableChanges(docId);
        }
    }

    checkTableChanges(docId: string): void {
        const tables = this.parsedTables[docId] || [];
        this.tablesChanged[docId] = tables.some(table => {
            return JSON.stringify(table._editRows) !== JSON.stringify(table._originalRows);
        });
    }

    getTableColumns(table: any): string[] {
        if (!table._editRows || table._editRows.length === 0) return [];
        return Object.keys(table._editRows[0]);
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
            }
        }, 5000);
    }

    stopPolling(): void {
        if (this.pollingInterval) {
            clearInterval(this.pollingInterval);
            this.pollingInterval = null;
        }
    }

    formatFieldKey(fieldKey: string): string {
        if (!fieldKey) return '';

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

    async confirmAndAcceptDocument(docId: string): Promise<void> {
        const confirmed = await this.dialogService.confirm({
            title: 'Accept Parsed Data',
            message: 'Are you sure you want to accept all parsed fields from this document? This action cannot be undone.',
            confirmLabel: 'Ignore errors and accept',
            cancelLabel: 'Cancel',
            type: 'warning'
        });

        if (confirmed) {
            this.bulkAcceptDocument(docId);
        }
    }

    bulkAcceptDocument(docId: string): void {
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
                next: (response: any) => {
                    // Mark fields as accepted
                    this.fieldsAccepted[docId] = true;
                    fields.forEach(f => f.isAccepted = true);
                    // Reset change tracking
                    this.fieldsChanged[docId] = false;
                    // Update original values
                    fields.forEach(f => f._original = f._edit);

                    // Mark tables as accepted
                    this.tablesAccepted[docId] = true;
                    tables.forEach(t => {
                        t.isAccepted = true;
                        t._originalRows = JSON.parse(JSON.stringify(t._editRows));
                    });
                    this.tablesChanged[docId] = false;

                    // Reload to show updated status (checklist, progress, etc.)
                    this.load();
                },
                error: async (error) => {
                    console.error('Error accepting fields and tables:', error);

                    // Show user-friendly error with dialog service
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

    downloadDocument(docId: string, filename: string): void {
        this.http.get<{ data: { data: { url: string } } }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${docId}/download-url`)
            .subscribe({
                next: (response) => {
                    console.log("response", response)
                    const url = response.data.data.url;
                    // Open in new tab or trigger download
                    console.log("url", url)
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
        return this.shipment.documents.some(d => d.type === 'ReceivingInspectionForm');
    }

    getReceivingReportDocId(): string | undefined {
        if (!this.shipment?.documents) return undefined;
        const doc = this.shipment.documents.find(d => d.type === 'ReceivingInspectionForm');
        return doc?.id;
    }

    isReceivingReportValidated(): boolean {
        const docId = this.getReceivingReportDocId();
        if (!docId) return false;

        // Check if document is parsed
        const doc = this.shipment?.documents?.find(d => d.id === docId);
        if (!doc || doc.displayStatus !== 'Completed') return false;

        // For now, consider it validated if it's parsed
        // In future, you can check validation results from the API
        return true;
    }

    getReceivingReportStatus(): string {
        if (!this.hasReceivingReport()) {
            return 'Pending';
        }

        const doc = this.shipment?.documents?.find(d => d.type === 'ReceivingInspectionForm');
        if (!doc) return 'Pending';

        return doc.displayStatus || 'Pending';
    }

    getReceivingReportStatusMessage(): string {
        if (!this.hasReceivingReport()) {
            return 'Not uploaded yet. Please upload the Receiving Report to proceed.';
        }

        const doc = this.shipment?.documents?.find(d => d.type === 'ReceivingInspectionForm');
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

    uploadReceivingReport(): void {
        if (!this.pendingReceivingReportFile) return;

        this.isUploadingReceivingReport = true;
        const formData = new FormData();
        formData.append('file', this.pendingReceivingReportFile);
        formData.append('documentType', 'ReceivingInspectionForm');

        this.http.post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents`, formData)
            .subscribe({
                next: () => {
                    this.isUploadingReceivingReport = false;
                    this.pendingReceivingReportFile = null;
                    this.receivingReportFileName = '';
                    this.load(); // Reload to show the uploaded document
                },
                error: async (error) => {
                    this.isUploadingReceivingReport = false;
                    console.error('Error uploading Receiving Report:', error);
                    await this.dialogService.error(
                        error.error?.message || 'Failed to upload Receiving Report',
                        'Upload Failed'
                    );
                }
            });
    }


    getFieldValueFromDocument(documentType: string, fieldKey: string, extractValue: (field: any) => any = (f) => f.valueText || f.valueDate || f.valueNumber): string | null {
        if (!this.shipment?.documents) return null;

        const doc = this.shipment.documents.find(d => d.type === documentType);
        if (!doc?.parsedFields) return null;

        const field = doc.parsedFields.find((f: any) => f.fieldKey === fieldKey);
        if (!field) return null;

        return extractValue(field);
    }


    getFieldValue(fieldConfig: { label: string; documentType: string; fieldKey: string; isDate?: boolean; isDINToggle?: boolean; isShipmentField?: boolean }): string | null {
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

    goToReviewTab(): void {
        // Switch to Review Parsed Data tab (index 2)
        this.activeTabIndex = 2;
    }

    getFieldValueForSection(fieldConfig: any): string {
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

        // Check if any of these fields exist and have values
        const hasInspectionData = inspectionFields.some(fieldKey => {
            const field = doc.parsedFields?.find((f: any) => f.fieldKey === fieldKey);
            const value = field?.valueText || field?.valueDate || field?.valueNumber || field?.valueBoolean;
            return value !== null && value !== undefined && value !== '';
        });

        if (!hasInspectionData) return 'N/A';

        // Check inspection_comments for positive/negative indicators
        const commentsField = doc.parsedFields?.find((f: any) => f.fieldKey === 'inspection_and_condition_checks.inspection_comments');
        const comments = commentsField?.valueText || '';

        if (comments) {
            const lowerComments = comments.toLowerCase();
            const positiveKeywords = ['acceptable', 'good', 'satisfactory', 'ok', 'pass', 'yes', 'approved'];
            const negativeKeywords = ['not acceptable', 'rejected', 'failed', 'no', 'damaged', 'poor'];

            if (negativeKeywords.some(keyword => lowerComments.includes(keyword))) {
                return 'No';
            }
            if (positiveKeywords.some(keyword => lowerComments.includes(keyword))) {
                return 'Yes';
            }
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

}



