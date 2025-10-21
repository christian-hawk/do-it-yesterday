import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { APP_CONFIG } from '@environments/environment';
import { HeaderComponent } from '@/app/shared/components';
import { CanAccessDirective } from '@/app/shared/directives/can-access.directive';
import { MultiSelectModule } from 'primeng/multiselect';
import { TabViewModule } from 'primeng/tabview';
import { ProgressBarModule } from 'primeng/progressbar';
import { BadgeModule } from 'primeng/badge';
import { DialogService } from '@/app/core/services/dialog.service';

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
}

interface ShipmentDetail {
    id: string;
    customer?: string | null;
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
    imports: [CommonModule, FormsModule, HeaderComponent, CanAccessDirective, MultiSelectModule, TabViewModule, ProgressBarModule, BadgeModule],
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
                <p-tabView>
                    <!-- Tab 1: Overview -->
                    <p-tabPanel header="Overview">
                        <div class="space-y-4">
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm mb-1">Customer</label>
                                    <input class="border rounded px-3 py-2 w-full opacity-70" [disabled]="true" [ngModel]="s.customer" />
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
                        </div>
                    </p-tabPanel>

                    <!-- Tab 2: Documents & Checklist -->
                    <p-tabPanel header="Documents">
                        <!-- Upload Form -->
                        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-lg font-semibold mb-4">Upload Documents</h3>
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
                                            [disabled]="!pendingFile || isUploading"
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
                                <div *ngFor="let d of s.documents" class="border-1 border-neutral-150 rounded-lg p-6 bg-neutral-25">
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
                                                          'bg-purple-100 text-purple-800': d.displayStatus === 'Archived'
                                                      }">
                                                    {{ d.displayStatus }}
                                                </span>
                                                <!-- Document-level confidence badge -->
                                                <span class="text-xs px-2 py-0.5 rounded-full font-medium"
                                                      *ngIf="d.confidence !== null && d.confidence !== undefined && !d.isProcessing"
                                                      [ngClass]="{
                                                          'bg-red-100 text-red-800': d.confidence < 0.7,
                                                          'bg-yellow-100 text-yellow-800': d.confidence >= 0.7 && d.confidence < 0.9,
                                                          'bg-green-100 text-green-800': d.confidence >= 0.9
                                                      }"
                                                      [title]="'Average confidence across all extracted fields'">
                                                    {{ (d.confidence * 100).toFixed(0) }}% confidence
                                                </span>
                                                <!-- Reviewed badge -->
                                                <span class="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-800" *ngIf="fieldsAccepted[d.id] && !fieldsChanged[d.id]">
                                                    ✓ Reviewed
                                                </span>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <a class="text-xs text-blue-600 hover:text-blue-800 underline cursor-pointer"
                                                   (click)="downloadDocument(d.id, d.filename)">
                                                    {{ d.filename }}
                                                </a>
                                            </div>
                                            <div class="text-xs text-amber-600 mt-1" *ngIf="fieldsChanged[d.id]">
                                                ● Unsaved changes
                                            </div>
                                        </div>
                                        <button class="px-4 py-2 rounded hover:bg-lime-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                [ngClass]="d.displayStatus === 'Archived' ? 'bg-green-600 text-white' : 'bg-lime-600 text-white'"
                                                (click)="bulkAcceptDocument(d.id)"
                                                [disabled]="d.displayStatus === 'Archived' || !(parsedFields[d.id] || []).length || (fieldsAccepted[d.id] && !fieldsChanged[d.id])"
                                                *canAccess="'update'" canAccessSubject="'shipments'">
                                            {{ d.displayStatus === 'Archived' ? 'Archived' : (fieldsAccepted[d.id] ? 'Update' : 'Accept All') }}
                                        </button>
                                    </div>
                                    <!-- Processing indicator -->
                                    <div *ngIf="d.isProcessing" class="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg mb-4">
                                        <i class="pi pi-spin pi-spinner text-blue-600 text-xl"></i>
                                        <div>
                                            <div class="font-medium text-blue-900">Processing Document</div>
                                            <div class="text-sm text-blue-700">Our AI is extracting data from this document. This may take a few minutes.</div>
                                        </div>
                                    </div>
                                    <div *ngIf="(parsedFields[d.id] || []).length === 0 && !d.isProcessing && d.displayStatus !== 'Archived'" class="text-sm text-neutral-600 py-4">
                                        No parsed fields available for this document.
                                    </div>
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                                <div *ngFor="let d of disposition.documents" class="border-1 border-neutral-150 rounded p-4">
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
                            <h3 class="text-lg font-semibold mb-2">Validation Summary</h3>
                            <ul class="list-disc ms-6 text-sm">
                                <li *ngFor="let m of validationMessages">{{ m }}</li>
                                <li *ngIf="validationMessages.length === 0">No issues detected.</li>
                            </ul>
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
    disposition: any = null;
    steps: Array<{ name: string; status: string; order: number }> = [];
    canExport = false;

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

    load(): void {
        // Single API call now returns EVERYTHING: shipment, documents with parsedFields, checklist, and steps
        this.http.get<{ data: ShipmentDetail }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}`).subscribe((res) => {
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
            });

            // Steps are now included in the response
            this.steps = Array.isArray((this.shipment as any).steps) ? (this.shipment as any).steps : [];
            // Enable export when progress is 100%
            this.canExport = this.getProgressPercent() === 100;
        });

        // Load disposition view (still separate as it's a different aggregated structure)
        this.http.get<{ data: any }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/disposition`).subscribe((r) => (this.disposition = r?.data));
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

    hasProcessingDocuments(): boolean {
        return (this.shipment?.documents || []).some((d: any) => d.isProcessing);
    }

    startPolling(): void {
        // Poll every 5 seconds to check for processing document updates
        this.pollingInterval = setInterval(() => {
            if (this.hasProcessingDocuments()) {
                this.load();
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

    bulkAcceptDocument(docId: string): void {
        const fields = this.parsedFields[docId] || [];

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

        // Send all fields in ONE API call
        this.http
            .post(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${docId}/fields/bulk-update-and-accept`, {
                fields: fieldsData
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

                    // Reload to show updated status (checklist, progress, etc.)
                    this.load();
                },
                error: async (error) => {
                    console.error('Error accepting fields:', error);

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
        this.http.get<{ data: { data: { url : string} } }>(`${APP_CONFIG.apiUrl}/shipments/${this.id}/documents/${docId}/download-url`)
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
}



