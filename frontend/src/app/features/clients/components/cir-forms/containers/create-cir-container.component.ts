import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { HeaderComponent } from '@/app/shared/components';
import { Dialog } from '@angular/cdk/dialog';
import { Button } from 'primeng/button';
import { Toast } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Subject, fromEvent, Observable } from 'rxjs';
import { takeUntil, throttleTime, map, distinctUntilChanged } from 'rxjs/operators';
import { FormManagerService } from '../core/form-manager.service';
import { FormSection, FormSectionType, NavigationItem } from '../core/form-section.interface';
import { FormNavigationComponent } from '../form-navigation.component';
import { AddConfigurationSectionDialogComponent } from '../add-configuration-section-dialog.component';
import { BasicInformationFormComponent } from '../sections/basic-information-form.component';
import { OrganizationsFormComponent } from '../sections/organizations-form.component';
import { ProductsFormComponent } from '../sections/products-form.component';
import { ContactsFormComponent } from '../sections/contacts-form.component';
import { RecallProcessFormComponent } from '../sections/recall-process-form.component';
import { PvProcessFormComponent } from '../sections/pv-process-form.component';
import { DispositionProcessFormComponent } from '../sections/disposition-process-form.component';
import { HcLotReleaseFormComponent } from '../sections/hc-lot-release-form.component';
import { TempExcursionPostReleaseFormComponent } from '../sections/temp-excursion-post-release-form.component';
import { ReturnsProcessFormComponent } from '../sections/returns-process-form.component';
import { DestructionProcessFormComponent } from '../sections/destruction-process-form.component';
import { MedicalDeviceReleaseFormComponent } from '../sections/medical-device-release-form.component';
import { MandatoryProblemReportingFormComponent } from '../sections/mandatory-problem-reporting-form.component';
import { ShippingProcessFormComponent } from '../sections/shipping-process-form.component';
import { ComplaintsProcessFormComponent } from '../sections/complaints-process-form.component';
import { DocumentApprovalsFormComponent } from '../sections/document-approvals-form.component';
import { WarehouseDetailsFormComponent } from '../sections/warehouse-details-form.component';

import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { EntityType } from '@qc/shared';

export enum CreationMode {
    NOT_SELECTED = 'not_selected',
    AI_ASSISTED = 'ai_assisted',
    MANUAL = 'manual',
}

export interface DynamicFormSection {
    id: string;
    type: string;
    title: string;
    isExpanded: boolean;
}

interface RelationConfig {
    recordProperty: string; // np. 'products', 'organizations', 'contacts'
    sectionPrefix: string; // np. 'products', 'organizations', 'contacts'
    disassociateMethod: (clientRecordId: string, resourceId: string) => Observable<void>;
    getCurrentItems: (formData: any) => any[];
}

interface AssociationTracker {
    type: string;
    originalItems: any[];
    getCurrentItemIds: () => string[];
    disassociate: (clientRecordId: string, itemId: string) => Promise<void>;
}

@Component({
    selector: 'qc-create-cir-container',
    standalone: true,
    providers: [MessageService],
    styles: [
        `
            .section-highlight {
                animation: highlight 2s ease-in-out;
            }

            @keyframes highlight {
                0% {
                    background-color: transparent;
                }
                50% {
                    background-color: rgba(132, 204, 22, 0.1);
                }
                100% {
                    background-color: transparent;
                }
            }
        `,
    ],
    imports: [
        CommonModule,
        HeaderComponent,
        FormNavigationComponent,
        Button,
        Toast,
        BasicInformationFormComponent,
        OrganizationsFormComponent,
        ProductsFormComponent,
        ContactsFormComponent,
        RecallProcessFormComponent,
        PvProcessFormComponent,
        DispositionProcessFormComponent,
        HcLotReleaseFormComponent,
        TempExcursionPostReleaseFormComponent,
        ReturnsProcessFormComponent,
        DestructionProcessFormComponent,
        MedicalDeviceReleaseFormComponent,
        MandatoryProblemReportingFormComponent,
        ShippingProcessFormComponent,
        ComplaintsProcessFormComponent,
        DocumentApprovalsFormComponent,
        WarehouseDetailsFormComponent,
    ],
    template: `
        <qc-header
            *ngIf="creationMode() === 'manual'"
            [title]="isEditMode() ? 'Edit Client Information Record' : 'Create Client Information Record'"
            [fixed]="true"
        >
            <div class="flex gap-4">
                <p-button
                    type="button"
                    (click)="saveRecord()"
                    [disabled]="!canSave() || isSaving()"
                    [loading]="isSaving()"
                    severity="success"
                >
                    {{ isEditMode() ? 'Save Changes' : 'Create & Continue Editing' }}
                </p-button>
                <p-button type="button" variant="outlined" severity="secondary" (click)="cancel()"> Cancel </p-button>
            </div>
        </qc-header>

        <!-- Mode Selection -->
        <div *ngIf="creationMode() === 'not_selected'" class="p-10">
            <div class="max-w-4xl mx-auto mt-30">
                <div class="text-center mb-12">
                    <h1 class="text-3xl font-bold text-gray-900 mb-4">Create Client Information Record</h1>
                    <p class="text-lg opacity-50">Choose how you would like to create the client information record</p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <!-- Import from PDF Option -->
                    <div
                        class="bg-white rounded-xl border border-gray-200 shadow-qc hover:border-lime-300 hover:shadow-xl transition-all duration-300 cursor-pointer group"
                        (click)="selectCreationMode('ai_assisted')"
                    >
                        <div class="p-8 text-center">
                            <div
                                class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-200 transition-colors"
                            >
                                <svg
                                    class="w-8 h-8 text-blue-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        stroke-width="2"
                                        d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10"
                                    />
                                </svg>
                            </div>
                            <h3 class="text-xl font-semibold text-gray-800 mb-4">Import CIR from PDF</h3>
                            <p class="text-gray-600 mb-6">
                                Upload an existing Client Information Record PDF and automatically extract the data
                                using AI
                            </p>
                            <div class="bg-gray-50 rounded-lg p-4">
                                <div class=" text-gray-700">
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path
                                                fill-rule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                        <span>AI-powered data extraction</span>
                                    </div>
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path
                                                fill-rule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                        <span>Supports QR-043-5 format</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path
                                                fill-rule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                        <span>Faster setup process</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Manual Entry Option -->
                    <div
                        class="bg-white rounded-xl border border-gray-200 shadow-qc hover:border-lime-300 hover:shadow-xl transition-all duration-300 cursor-pointer group"
                        (click)="selectCreationMode('manual')"
                    >
                        <div class="p-8 text-center">
                            <div
                                class="w-16 h-16 bg-lime-100 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-lime-200 transition-colors"
                            >
                                <svg
                                    class="w-8 h-8 text-lime-600"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        stroke-width="2"
                                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                    />
                                </svg>
                            </div>
                            <h3 class="text-xl font-semibold text-gray-800 mb-4">Fill in CIR Manually</h3>
                            <p class="text-gray-600 mb-6">
                                Create a new Client Information Record from scratch using our comprehensive form
                                interface
                            </p>
                            <div class="bg-gray-50 rounded-lg p-4">
                                <div class=" text-gray-700">
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path
                                                fill-rule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                        <span>Step-by-step guidance</span>
                                    </div>
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path
                                                fill-rule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                        <span>Dynamic section building</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path
                                                fill-rule="evenodd"
                                                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                                clip-rule="evenodd"
                                            />
                                        </svg>
                                        <span>Complete control over data</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="text-center mt-20">
                    <button type="button" class="cursor-pointer opacity-50" (click)="cancel()">Cancel</button>
                </div>
            </div>
        </div>

        <!-- Manual Mode -->
        <div *ngIf="creationMode() === 'manual'" class="flex pt-25">
            <div class="flex-1 p-10 pr-80">
                <div class="mx-auto space-y-6">
                    <!-- Basic Information Section -->
                    <div id="section-basic-information" class="transition-all duration-300">
                        <qc-basic-information-form
                            [initialData]="basicInformationData()"
                            (formChange)="onFormDataChange({ sectionId: 'basic-information', data: $event })"
                            (validationChange)="onValidationChange({ sectionId: 'basic-information', isValid: $event })"
                        >
                        </qc-basic-information-form>
                    </div>

                    <!-- Dynamic Sections - Only show in edit mode -->
                    <ng-container *ngIf="isEditMode()">
                        <div
                            *ngFor="let section of dynamicSections(); let i = index"
                            [id]="'section-' + section.id"
                            class="border-1 border-neutral-200 rounded-lg overflow-hidden shadow-qc transition-all duration-300"
                            [class.ring-2]="formManagerService.getActiveSection() === section.id"
                            [class.ring-lime-300]="formManagerService.getActiveSection() === section.id"
                        >
                            <!-- Section Header -->
                            <div
                                class="p-4 border-b border-gray-200 flex items-center justify-between bg-neutral-100 rounded-t-lg"
                            >
                                <div class="flex items-center gap-2">
                                    <button
                                        type="button"
                                        (click)="toggleSection(i)"
                                        class="opacity-25 hover:opacity-50 cursor-pointer transition-all duration-300"
                                    >
                                        <svg
                                            class="w-5 h-5 transition-transform"
                                            [class.rotate-90]="section.isExpanded"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                        >
                                            <path
                                                stroke-linecap="round"
                                                stroke-linejoin="round"
                                                stroke-width="2"
                                                d="M9 5l7 7-7 7"
                                            />
                                        </svg>
                                    </button>
                                    <h3 class="text-lg font-bold cursor-pointer" (click)="toggleSection(i)">
                                        {{ getSectionTitle(section) }}
                                    </h3>
                                    <span
                                        class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-lime-100 text-lime-800"
                                    >
                                        {{ section.type }}
                                    </span>
                                </div>
                                <div class="flex items-center gap-2">
                                    <button
                                        type="button"
                                        (click)="removeSection(i)"
                                        class="w-6 h-6 rounded-full bg-red-100 hover:bg-red-200 flex items-center justify-center text-red-600 transition-colors"
                                    >
                                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path
                                                stroke-linecap="round"
                                                stroke-linejoin="round"
                                                stroke-width="2"
                                                d="M6 18L18 6M6 6l12 12"
                                            />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            <!-- Section Content -->
                            <div *ngIf="section.isExpanded" class="p-6">
                                <div>
                                    <qc-organizations-form
                                        *ngIf="section.type === 'organizations'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-organizations-form>

                                    <qc-products-form
                                        *ngIf="section.type === 'products'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-products-form>

                                    <qc-contacts-form
                                        *ngIf="section.type === 'contacts'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-contacts-form>

                                    <qc-recall-process-form
                                        *ngIf="section.type === 'recall-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-recall-process-form>

                                    <qc-pv-process-form
                                        *ngIf="section.type === 'pv-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-pv-process-form>

                                    <qc-disposition-process-form
                                        *ngIf="section.type === 'disposition-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-disposition-process-form>

                                    <qc-hc-lot-release-form
                                        *ngIf="section.type === 'hc-lot-release'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-hc-lot-release-form>

                                    <qc-temp-excursion-post-release-form
                                        *ngIf="section.type === 'temp-excursion-post-release'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-temp-excursion-post-release-form>

                                    <qc-returns-process-form
                                        *ngIf="section.type === 'returns-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-returns-process-form>

                                    <qc-destruction-process-form
                                        *ngIf="section.type === 'destruction-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-destruction-process-form>

                                    <qc-medical-device-release-form
                                        *ngIf="section.type === 'medical-device-release'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-medical-device-release-form>

                                    <qc-mandatory-problem-reporting-form
                                        *ngIf="section.type === 'mandatory-problem-reporting'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-mandatory-problem-reporting-form>

                                    <qc-shipping-process-form
                                        *ngIf="section.type === 'shipping-process'"
                                        [initialData]="getSectionData(section.id)"
                                        [clientRecordId]="editingRecordId()"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-shipping-process-form>

                                    <qc-complaints-process-form
                                        *ngIf="section.type === 'complaints-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-complaints-process-form>

                                    <qc-document-approvals-form
                                        *ngIf="section.type === 'document-approvals'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-document-approvals-form>

                                    <qc-warehouse-details-form
                                        *ngIf="section.type === 'warehouse-details'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                    >
                                    </qc-warehouse-details-form>

                                    <div *ngIf="!isSupportedSection(section.type)">
                                        <p class="text-gray-600">{{ section.type }} form will be implemented here</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Add Section Button - Only show in edit mode -->
                        <div *ngIf="isEditMode()" class="text-center">
                            <div
                                class="bg-white shadow-qc p-10 border-1 border-dashed border-gray-300 rounded-lg hover:border-lime-400 hover:bg-lime-50 transition-all cursor-pointer"
                                (click)="openAddSectionDialog()"
                            >
                                <div class="text-center">
                                    <div
                                        class="w-12 h-12 bg-lime-100 rounded-full flex items-center justify-center mx-auto mb-2"
                                    >
                                        <span class="material-symbols-outlined  text-lime-600">add</span>
                                    </div>
                                    <span class="text-lg font-bold">Add Configuration Section</span>
                                    <p class="text-xs opacity-50 mt-2">
                                        Add additional sections like Products, Organizations, Sites, Contacts, and more
                                        to customize your Client Information Record
                                    </p>
                                </div>
                            </div>
                        </div>
                    </ng-container>

                    <!-- Info message for create mode -->
                    <div *ngIf="!isEditMode()" class="text-center mt-6">
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-6">
                            <div class="flex items-center justify-center mb-3">
                                <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                    <span class="material-symbols-outlined text-blue-600">info</span>
                                </div>
                            </div>
                            <h3 class="text-lg font-semibold text-blue-900 mb-2">Create Basic Record First</h3>
                            <p class="text-sm text-blue-700 mb-4">
                                Start by filling out the basic information and saving the record. After creation, you'll
                                be able to add additional sections like Products, Organizations, and Contacts.
                            </p>
                            <p class="text-xs text-blue-600">
                                This ensures your Client Information Record is properly created before adding complex
                                configurations.
                            </p>
                        </div>
                    </div>
                </div>

                <qc-form-navigation
                    [items]="navigationItems()"
                    [topOffset]="80"
                    [showAddSection]="isEditMode()"
                    (itemClick)="onNavigationItemClick($event)"
                    (addSection)="openAddSectionDialog()"
                />
            </div>

            <!-- AI-Assisted Mode -->
            <div *ngIf="creationMode() === 'ai_assisted'" class="p-8">
                <div class="bg-white rounded-lg shadow-lg p-8 max-w-4xl mx-auto">
                    <h3 class="text-xl font-semibold mb-4">AI-Assisted Creation</h3>
                    <p class="text-gray-600 mb-6">This feature is coming soon. Please use manual creation for now.</p>
                    <button
                        type="button"
                        class="bg-lime-500 hover:bg-lime-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                        (click)="selectCreationMode('manual')"
                    >
                        Switch to Manual Creation
                    </button>
                </div>
            </div>

            <p-toast></p-toast>
        </div>
    `,
})
export class CreateCirContainerComponent implements OnInit, OnDestroy {
    formManagerService = inject(FormManagerService);
    private clientRecordsService = inject(ClientRecordsService);
    private dialog = inject(Dialog);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();
    creationMode = signal<CreationMode>(CreationMode.NOT_SELECTED);
    activeSection = signal<string>('');
    navigationItems = signal<NavigationItem[]>([]);
    isSaving = signal<boolean>(false);
    isEditMode = signal<boolean>(false);
    editingRecordId = signal<string | null>(null);
    dynamicSections = signal<DynamicFormSection[]>([]);
    private formValidState = signal<boolean>(false);
    private originalAssociations = new Map<string, any[]>();

    private relationConfigs: RelationConfig[] = [
        {
            recordProperty: 'products',
            sectionPrefix: 'products',
            disassociateMethod: (clientRecordId: string, resourceId: string) =>
                this.clientRecordsService.disassociateProduct(clientRecordId, resourceId),
            getCurrentItems: (formData: any) => this.collectSectionData(formData, 'products'),
        },
        {
            recordProperty: 'organizations',
            sectionPrefix: 'organizations',
            disassociateMethod: (clientRecordId: string, resourceId: string) =>
                this.clientRecordsService.disassociateOrganization(clientRecordId, resourceId),
            getCurrentItems: (formData: any) => this.collectSectionData(formData, 'organizations'),
        },
    ];

    canSave = computed(() => this.formValidState());

    basicInformationData = toSignal(
        this.formManagerService.formData$.pipe(
            map((formDataMap: Map<string, any>) => formDataMap.get(FormSectionType.BASIC_INFORMATION) || null),
        ),
        { initialValue: null },
    );

    ngOnInit(): void {
        this.checkEditMode();
        this.setupSubscriptions();
    }

    private checkEditMode(): void {
        const id = this.route.snapshot.params['id'];
        if (id) {
            this.isEditMode.set(true);
            this.editingRecordId.set(id);
            this.creationMode.set(CreationMode.MANUAL);
            this.setupScrollSpy(); // Setup scroll spy for edit mode
            this.loadExistingRecord(id);
        }
    }

    private async loadExistingRecord(id: string): Promise<void> {
        try {
            console.log('Loading existing record with all related data for ID:', id);

            // Load all data in parallel like the detail view does
            const [
                record,
                organizations,
                products,
                contacts,
                dispositionConfig,
                complaintsConfig,
                pvConfig,
                recallConfig,
                tempExcursionConfig,
                returnsConfig,
                destructionConfig,
                hcLotReleaseConfigs,
                medicalDeviceReleaseConfig,
                mandatoryProblemReportingConfig,
                shippingProcessConfigs,
                warehouseDetails,
                documentApprovals,
            ] = await Promise.all([
                this.clientRecordsService.getClientRecord(id).toPromise(),
                this.clientRecordsService
                    .getOrganizationsForClient(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getProductsForClient(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getContactsForClient(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getDispositionProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getComplaintsProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getPVProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getRecallProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getTempExcursionPostReleaseConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getReturnsProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getDestructionProcessConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getHCLotReleaseConfigs(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getMedicalDeviceReleaseConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getMandatoryProblemReportingConfig(id)
                    .toPromise()
                    .catch(() => null),
                this.clientRecordsService
                    .getShippingProcessConfigs(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getWarehouseDetails(id)
                    .toPromise()
                    .catch(() => []),
                this.clientRecordsService
                    .getDocumentApprovals(id)
                    .toPromise()
                    .catch(() => []),
            ]);

            console.log('All data loaded:', {
                record,
                organizations: organizations?.length || 0,
                products: products?.length || 0,
                contacts: contacts?.length || 0,
                configs: {
                    disposition: !!dispositionConfig,
                    complaints: !!complaintsConfig,
                    pv: !!pvConfig,
                    recall: !!recallConfig,
                    tempExcursion: !!tempExcursionConfig,
                    returns: !!returnsConfig,
                    destruction: !!destructionConfig,
                    hcLotRelease: hcLotReleaseConfigs?.length || 0,
                    medicalDevice: !!medicalDeviceReleaseConfig,
                    mandatoryProblemReporting: !!mandatoryProblemReportingConfig,
                    shipping: shippingProcessConfigs?.length || 0,
                    warehouseDetails: !!warehouseDetails,
                    documentApprovals: !!documentApprovals,
                },
            });

            console.log('Detailed contact data from backend:', contacts);

            if (record) {
                // Combine all data into one object for population
                const fullRecord = {
                    ...record,
                    organizations: organizations || [],
                    products: products || [],
                    contacts: contacts || [],
                    processConfigs: {
                        disposition: dispositionConfig,
                        complaints: complaintsConfig,
                        pv: pvConfig,
                        recall: recallConfig,
                        tempExcursion: tempExcursionConfig,
                        returns: returnsConfig,
                        destruction: destructionConfig,
                        hcLotRelease: hcLotReleaseConfigs || [],
                        medicalDevice: medicalDeviceReleaseConfig,
                        mandatoryProblemReporting: mandatoryProblemReportingConfig,
                        shipping: shippingProcessConfigs,
                    },
                    warehouseDetails: warehouseDetails || [],
                    documentApprovals: documentApprovals || [],
                };

                this.populateFormWithRecord(fullRecord);
            }
        } catch (error) {
            console.error('Error loading record:', error);
            this.router.navigate(['/clients/records']);
        }
    }

    private populateFormWithRecord(record: any): void {
        console.log('Populating form with record:', record);

        if (!record) {
            console.warn('No record provided for population');
            return;
        }

        // Store original associations generically for tracking removals
        this.relationConfigs.forEach((config) => {
            const originalItems = record[config.recordProperty] || [];
            this.originalAssociations.set(config.recordProperty, originalItems);
            console.log(`Original associated ${config.recordProperty}:`, originalItems);
        });

        // Handle contacts separately as they're managed through entity_contacts relationships
        const originalContacts = record.contacts || [];
        this.originalAssociations.set('contacts', originalContacts);
        console.log('Original associated contacts:', originalContacts);

        try {
            this.formManagerService.populateFromRecord(record);
            console.log('Form populated successfully');

            // Set baseline data for change tracking after population
            setTimeout(() => {
                this.formManagerService.formData$
                    .subscribe((currentFormData) => {
                        this.formManagerService.setBaselineData(currentFormData);
                        console.log('Baseline data set for change tracking');
                    })
                    .unsubscribe();
            }, 100);
        } catch (error) {
            console.error('Error populating form:', error);
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    selectCreationMode(mode: 'ai_assisted' | 'manual'): void {
        this.creationMode.set(mode === 'ai_assisted' ? CreationMode.AI_ASSISTED : CreationMode.MANUAL);

        if (mode === 'manual') {
            // Only reset form if not in edit mode
            if (!this.isEditMode()) {
                this.initializeManualMode();
            }
            this.setupScrollSpy();
        }
    }

    cancel(): void {
        if (this.isEditMode() && this.editingRecordId()) {
            this.router.navigate(['/clients/records', this.editingRecordId()]);
        } else {
            this.router.navigate(['/clients/records']);
        }
    }

    openAddSectionDialog(): void {
        console.log('Opening add section dialog...');
        const config = this.formManagerService.getCurrentConfiguration();
        console.log('Current configuration:', config);
        console.log('Available sections:', config.allowedSections);
        console.log('Available sections length:', config.allowedSections?.length);

        if (!config.allowedSections || config.allowedSections.length === 0) {
            console.warn('No available sections found!');
            return;
        }

        const dialogRef = this.dialog.open(AddConfigurationSectionDialogComponent, {
            data: {
                configurationSections: config.allowedSections,
            },
            width: '80vw',
            maxWidth: '1200px',
        });

        console.log('Dialog opened with data:', {
            configurationSections: config.allowedSections,
        });

        dialogRef.closed.subscribe((selectedSectionId) => {
            console.log('Dialog closed with selection:', selectedSectionId);
            if (selectedSectionId && typeof selectedSectionId === 'string') {
                this.addSection(selectedSectionId);
            }
        });
    }

    addSection(type: string) {
        console.log('Adding section of type:', type);

        const sectionType = type as FormSectionType;

        this.formManagerService.addSection(sectionType);

        setTimeout(() => {
            const currentSections = this.formManagerService.getCurrentSections();
            const newSection = currentSections[currentSections.length - 1];

            if (newSection) {
                const newSectionElement = document.getElementById(`section-${newSection.id}`);
                if (newSectionElement) {
                    newSectionElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    newSectionElement.classList.add('section-highlight');
                    setTimeout(() => {
                        newSectionElement.classList.remove('section-highlight');
                    }, 2000);
                }
            }
        }, 100);
    }

    private getSectionTitleForType(type: string): string {
        const titleMap: { [key: string]: string } = {
            organizations: 'Organization',
            products: 'Product',
            contacts: 'Contact',
            'recall-process': 'Recall Process',
            'pv-process': 'Pharmacovigilance',
            'disposition-process': 'Disposition Process',
            'hc-lot-release': 'Health Canada Lot Release',
            'temp-excursion-post-release': 'Temperature Excursion',
            'returns-process': 'Returns Process',
            'destruction-process': 'Destruction Process',
            'medical-device-release': 'Medical Device Release',
            'mandatory-problem-reporting': 'Mandatory Problem Reporting',
            'shipping-process': 'Shipping Process',
            'complaints-process': 'Complaints Process',
            'document-approvals': 'Document Approval',
            'warehouse-details': 'Warehouse Details',
        };
        return titleMap[type] || type;
    }

    onSectionChange(sectionId: string): void {
        this.formManagerService.setActiveSection(sectionId);
    }

    onNavigationItemClick(sectionId: string): void {
        this.formManagerService.setActiveSection(sectionId);

        setTimeout(() => {
            const element = document.getElementById(`section-${sectionId}`);
            if (element) {
                element.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                });
            } else {
                console.warn(`Element with ID 'section-${sectionId}' not found`);
            }
        }, 100);
    }

    onFormDataChange(data: { sectionId: string; data: any }): void {
        this.formManagerService.updateSectionData(data.sectionId, data.data);
    }

    onValidationChange(validation: { sectionId: string; isValid: boolean }): void {
        this.formManagerService.updateSectionValidation(validation.sectionId, validation.isValid);
    }

    async saveRecord(): Promise<void> {
        console.log('=== SAVE RECORD START ===');
        console.log('canSave():', this.canSave());

        if (!this.canSave()) {
            console.log('Cannot save, returning early');
            return;
        }

        console.log('Setting isSaving to true');
        this.isSaving.set(true);

        try {
            console.log('Getting form data...');
            const formData = this.formManagerService.getFormData();
            const basicInfo = formData[FormSectionType.BASIC_INFORMATION];
            console.log('Form data:', formData);
            console.log('Basic info:', basicInfo);

            if (!basicInfo) {
                throw new Error('Basic information is required');
            }

            const isCreating = !this.isEditMode() || !this.editingRecordId();
            console.log('isEditMode():', this.isEditMode());
            console.log('editingRecordId():', this.editingRecordId());
            console.log('isCreating:', isCreating);

            const requestData = this.formManagerService.getFormDataForApi(isCreating);
            if (!requestData) {
                throw new Error('Failed to get form data for API');
            }

            if (requestData.asOfDate) {
                requestData.asOfDate = this.formatDateForApi(requestData.asOfDate);
            }
            console.log('Request data:', requestData);

            let savedRecord: any;

            if (isCreating) {
                console.log('Making POST request to create record...');
                savedRecord = await this.clientRecordsService.createClientRecord(requestData).toPromise();
                console.log('POST request completed. savedRecord:', savedRecord);
                console.log('savedRecord.data:', savedRecord?.data);
                console.log('savedRecord.data.id:', savedRecord?.data?.id);

                const recordId = savedRecord?.data?.id || savedRecord?.id;
                console.log('Using recordId:', recordId);

                if (recordId) {
                    console.log('Record created with ID:', recordId);
                    console.log('Current URL before navigation:', this.router.url);

                    const navigationPromise = this.router.navigate(['/clients/records', recordId, 'edit'], {
                        replaceUrl: true,
                    });
                    console.log('Navigation promise created:', navigationPromise);

                    console.log('Setting isEditMode to true...');
                    this.isEditMode.set(true);
                    console.log('Setting editingRecordId to:', recordId);
                    this.editingRecordId.set(recordId);
                    console.log(
                        'State set manually - isEditMode:',
                        this.isEditMode(),
                        'editingRecordId:',
                        this.editingRecordId(),
                    );

                    navigationPromise
                        .then((result) => {
                            console.log('Navigation completed with result:', result);
                            console.log('URL after navigation:', this.router.url);
                        })
                        .catch((error) => {
                            console.error('Navigation failed with error:', error);
                        });
                } else {
                    console.log('No savedRecord.id found!', savedRecord);
                }
            } else {
                const basicInfoChanged = this.formManagerService.isSectionChanged(FormSectionType.BASIC_INFORMATION);

                if (basicInfoChanged) {
                    console.log('Basic information has changes - updating record...');
                    savedRecord = await this.clientRecordsService
                        .updateClientRecord(this.editingRecordId()!, requestData)
                        .toPromise();
                    console.log('Basic information updated successfully');
                } else {
                    console.log('Basic information unchanged - skipping update');
                    savedRecord = { data: { id: this.editingRecordId() } };
                }
            }

            const finalRecordId = savedRecord?.data?.id || savedRecord?.id;
            if (finalRecordId) {
                await this.saveAdditionalSections(finalRecordId, formData);

                if (!isCreating) {
                    setTimeout(() => {
                        this.formManagerService.formData$
                            .subscribe((currentFormData) => {
                                this.formManagerService.setBaselineData(currentFormData);
                                console.log('Baseline data updated after save for future change tracking');
                            })
                            .unsubscribe();
                    }, 100);
                }

                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: isCreating
                        ? 'Client record created successfully! You can now add additional sections like Products, Organizations, and Contacts.'
                        : 'Client record updated successfully',
                    life: isCreating ? 5000 : 3000,
                });
            }
        } catch (error) {
            console.error('Error saving client record:', error);

            this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to save client record. Please try again.',
                life: 5000,
            });
        } finally {
            this.isSaving.set(false);
        }
    }

    private setupSubscriptions(): void {
        this.formManagerService.formConfiguration$.pipe(takeUntil(this.destroy$)).subscribe((config) => {
            console.log('Form configuration updated:', config);
            this.navigationItems.set(config.navigationItems);
            this.updateDynamicSectionsFromFormManager(config.sections);
        });

        this.formManagerService.isFormValid$.pipe(takeUntil(this.destroy$)).subscribe((isValid) => {
            this.formValidState.set(isValid);
        });

        console.log('Subscriptions setup complete');
    }

    private updateDynamicSectionsFromFormManager(sections: FormSection[]): void {
        const nonBasicSections = sections.filter((s) => s.id !== FormSectionType.BASIC_INFORMATION);

        const current = this.dynamicSections();
        if (current.length !== nonBasicSections.length) {
            console.log('Updating dynamic sections - section count changed:', {
                before: current.length,
                after: nonBasicSections.length,
            });

            const newDynamicSections: DynamicFormSection[] = nonBasicSections.map((formSection) => ({
                id: formSection.id,
                type: this.getSectionTypeFromId(formSection.id),
                title: formSection.title,
                isExpanded: true,
            }));

            this.dynamicSections.set(newDynamicSections);
        }
    }

    private getSectionTypeFromId(sectionId: string): string {
        if (sectionId.startsWith('organizations')) return 'organizations';
        if (sectionId.startsWith('products')) return 'products';
        if (sectionId.startsWith('contacts')) return 'contacts';
        if (sectionId.startsWith('recall-process')) return 'recall-process';
        if (sectionId.startsWith('disposition-process')) return 'disposition-process';
        if (sectionId.startsWith('complaints-process')) return 'complaints-process';
        if (sectionId.startsWith('pv-process')) return 'pv-process';
        if (sectionId.startsWith('temp-excursion-post-release')) return 'temp-excursion-post-release';
        if (sectionId.startsWith('returns-process')) return 'returns-process';
        if (sectionId.startsWith('destruction-process')) return 'destruction-process';
        if (sectionId.startsWith('hc-lot-release')) return 'hc-lot-release';
        if (sectionId.startsWith('medical-device-release')) return 'medical-device-release';
        if (sectionId.startsWith('mandatory-problem-reporting')) return 'mandatory-problem-reporting';
        if (sectionId.startsWith('shipping-process')) return 'shipping-process';
        if (sectionId.startsWith('document-approvals')) return 'document-approvals';
        return sectionId;
    }

    private setupScrollSpy(): void {
        setTimeout(() => {
            fromEvent(window, 'scroll')
                .pipe(throttleTime(100), takeUntil(this.destroy$))
                .subscribe(() => {
                    this.updateActiveSection();
                });

            this.updateActiveSection();
        }, 500);
    }

    private updateActiveSection(): void {
        if (this.creationMode() !== 'manual') return;

        const sections = [
            { id: 'basic-information', element: document.getElementById('section-basic-information') },
            ...this.dynamicSections().map((section) => ({
                id: section.id,
                element: document.getElementById(`section-${section.id}`),
            })),
        ].filter((section) => section.element);

        if (sections.length === 0) return;

        let activeSection = sections[0];
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const windowHeight = window.innerHeight;
        const threshold = windowHeight * 0.3; // 30% of viewport height

        for (const section of sections) {
            if (section.element) {
                const rect = section.element.getBoundingClientRect();
                const elementTop = rect.top + scrollTop;

                if (scrollTop + threshold >= elementTop) {
                    activeSection = section;
                }
            }
        }

        if (activeSection && this.formManagerService.getActiveSection() !== activeSection.id) {
            this.formManagerService.setActiveSection(activeSection.id);
        }
    }

    private initializeManualMode(): void {
        this.formManagerService.resetForm();
        this.activeSection.set(FormSectionType.BASIC_INFORMATION);
    }

    private formatDateForApi(date: Date | string): string {
        if (!date) return '';
        const d = new Date(date);
        return d.toISOString().split('T')[0];
    }

    private async saveAdditionalSections(clientRecordId: string, formData: any): Promise<void> {
        console.log('=== SAVE ADDITIONAL SECTIONS START ===');
        console.log('Client Record ID:', clientRecordId);
        console.log('Form Data:', formData);

        const changedSections = this.formManagerService.getChangedSections();
        console.log('Changed sections detected:', changedSections);

        const additionalChangedSections = changedSections.filter((s) => s !== FormSectionType.BASIC_INFORMATION);
        if (additionalChangedSections.length === 0 && this.isEditMode()) {
            console.log('No changes detected in additional sections - skipping save');
            return;
        }

        const savePromises: Promise<any>[] = [];

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (sectionId === FormSectionType.BASIC_INFORMATION) {
                continue;
            }

            if (this.isEditMode() && !changedSections.includes(sectionId)) {
                console.log(`Skipping section ${sectionId} - no changes detected`);
                continue;
            }

            console.log(`Processing ${this.isEditMode() ? 'changed' : ''} section: ${sectionId}`, sectionData);

            try {
                if (sectionId.startsWith('organizations')) {
                    savePromises.push(this.saveOrganizationSection(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('products')) {
                    savePromises.push(this.saveProductSection(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('contacts')) {
                    savePromises.push(this.saveContactSection(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('recall-process')) {
                    savePromises.push(this.saveRecallProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('disposition-process')) {
                    savePromises.push(this.saveDispositionProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('complaints-process')) {
                    savePromises.push(this.saveComplaintsProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('pv-process')) {
                    savePromises.push(this.savePVProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('temp-excursion-post-release')) {
                    savePromises.push(this.saveTempExcursionConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('returns-process')) {
                    savePromises.push(this.saveReturnsProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('destruction-process')) {
                    savePromises.push(this.saveDestructionProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('hc-lot-release')) {
                    savePromises.push(this.saveHCLotReleaseConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('medical-device-release')) {
                    savePromises.push(this.saveMedicalDeviceReleaseConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('mandatory-problem-reporting')) {
                    savePromises.push(this.saveMandatoryProblemReportingConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('shipping-process')) {
                    savePromises.push(this.saveShippingProcessConfig(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('document-approvals')) {
                    savePromises.push(this.saveDocumentApprovalSection(clientRecordId, sectionId, sectionData));
                } else if (sectionId.startsWith('warehouse-details')) {
                    savePromises.push(this.saveWarehouseDetailsSection(clientRecordId, sectionId, sectionData));
                } else {
                    console.warn(`Unknown section type: ${sectionId}`);
                }
            } catch (error) {
                console.error(`Error processing section ${sectionId}:`, error);
                throw error;
            }
        }

        if (savePromises.length > 0) {
            console.log(`Executing ${savePromises.length} save operations in parallel...`);
            await Promise.all(savePromises);
            console.log(`Successfully saved ${savePromises.length} changed sections`);
        } else {
            console.log('No sections to save');
        }

        if (this.isEditMode()) {
            await this.handleRemovedAssociations(clientRecordId, formData);
        }

        console.log('=== SAVE ADDITIONAL SECTIONS COMPLETE ===');
    }

    private async handleRemovedAssociations(clientRecordId: string, formData: any): Promise<void> {
        console.log('=== HANDLING REMOVED ASSOCIATIONS (GENERIC) ===');

        const removalPromises = this.relationConfigs.map(async (config) => {
            const currentItems = config.getCurrentItems(formData);
            const currentItemIds = currentItems.map((item) => item.id).filter((id) => id);

            const originalItems = this.originalAssociations.get(config.recordProperty) || [];
            const originalItemIds = originalItems.map((item) => item.id);

            console.log(`${config.recordProperty}: Current IDs in form:`, currentItemIds);
            console.log(`${config.recordProperty}: Original associated IDs:`, originalItemIds);

            const removedItemIds = originalItemIds.filter((id) => id && !currentItemIds.includes(id));
            console.log(`${config.recordProperty}: Removed IDs:`, removedItemIds);

            for (const itemId of removedItemIds) {
                try {
                    console.log(
                        `Disassociating ${config.recordProperty} ${itemId} from client record ${clientRecordId}`,
                    );
                    await config.disassociateMethod(clientRecordId, itemId).toPromise();
                    console.log(`Successfully disassociated ${config.recordProperty} ${itemId}`);
                } catch (error) {
                    console.error(`Error disassociating ${config.recordProperty} ${itemId}:`, error);
                    throw error;
                }
            }
        });

        await Promise.all(removalPromises);

        const currentContacts = this.collectSectionData(formData, 'contacts');
        const currentContactIds = currentContacts.map((item) => item.id).filter((id) => id);

        const originalContacts = this.originalAssociations.get('contacts') || [];
        const originalContactIds = originalContacts.map((item) => item.id);

        console.log('contacts: Current IDs in form:', currentContactIds);
        console.log('contacts: Original associated IDs:', originalContactIds);

        const removedContactIds = originalContactIds.filter((id) => id && !currentContactIds.includes(id));
        console.log('contacts: Removed IDs:', removedContactIds);

        for (const contactId of removedContactIds) {
            try {
                console.log(
                    `Removing entity_contact relationship for contact ${contactId} from client record ${clientRecordId}`,
                );
                const entityContacts = await this.clientRecordsService
                    .getEntityContacts(clientRecordId, 'CLIENT_RECORD')
                    .toPromise();
                if (entityContacts) {
                    const entityContactToRemove = entityContacts.find((ec) => ec.contactId === contactId);
                    if (entityContactToRemove) {
                        await this.clientRecordsService.deleteEntityContact(entityContactToRemove.id).toPromise();
                        console.log(`Successfully removed entity_contact relationship for contact ${contactId}`);
                    }
                }
            } catch (error) {
                console.error(`Error removing contact ${contactId}:`, error);
                throw error;
            }
        }

        console.log('=== REMOVED ASSOCIATIONS HANDLED ===');
    }

    private collectSectionData(formData: any, sectionPrefix: string): any[] {
        const items: any[] = [];

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (sectionId.startsWith(sectionPrefix) && sectionData && typeof sectionData === 'object') {
                const data = sectionData as any;
                const hasValidData = this.hasMeaningfulData(data, sectionPrefix);
                if (hasValidData) {
                    items.push(data);
                }
            }
        }

        return items;
    }

    private hasMeaningfulData(data: any, sectionPrefix: string): boolean {
        switch (sectionPrefix) {
            case 'products':
                return data.productName && data.productName.trim();
            case 'organizations':
                return (
                    data.organizationName &&
                    data.organizationName.trim() &&
                    data.organizationType &&
                    data.organizationType.trim()
                );
            case 'contacts':
                return data.fullName && data.fullName.trim();
            default:
                return Object.values(data).some((value) => typeof value === 'string' && value.trim());
        }
    }

    private async saveOrganizationSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving organization section ${sectionId}:`, sectionData);

        if (sectionData.id && this.isNewOrganizationAssignment(sectionData)) {
            console.log('Associating existing organization with ID:', sectionData.id);
            await this.clientRecordsService.associateOrganization(clientRecordId, sectionData.id).toPromise();
            console.log('Association completed successfully');
        } else if (sectionData.id && !this.isNewOrganizationAssignment(sectionData)) {
            console.log('Updating existing organization with ID:', sectionData.id);
            await this.clientRecordsService
                .updateOrganization(sectionData.id, {
                    organizationName: sectionData.organizationName,
                    organizationType: sectionData.organizationType,
                    address: sectionData.address,
                    delNumber: sectionData.delNumber,
                    nhpSiteLicence: sectionData.nhpSiteLicence,
                    mdelNumber: sectionData.mdelNumber,
                    dealersLicence: sectionData.dealersLicence,
                    notes: sectionData.notes,
                })
                .toPromise();
        } else {
            console.log('Creating new organization...');
            const newOrg: any = await this.clientRecordsService
                .createOrganization({
                    organizationName: sectionData.organizationName,
                    organizationType: sectionData.organizationType,
                    address: sectionData.address,
                    delNumber: sectionData.delNumber,
                    nhpSiteLicence: sectionData.nhpSiteLicence,
                    mdelNumber: sectionData.mdelNumber,
                    dealersLicence: sectionData.dealersLicence,
                    notes: sectionData.notes,
                })
                .toPromise();

            console.log('New organization created:', newOrg);
            const organizationId = newOrg?.id || newOrg?.data?.id;
            console.log('Using organization ID for association:', organizationId);

            if (organizationId) {
                console.log(`Associating organization ${organizationId} with client record ${clientRecordId}`);
                await this.clientRecordsService.associateOrganization(clientRecordId, organizationId).toPromise();
                console.log('Association completed successfully');
            } else {
                console.error('No organization ID found in response:', newOrg);
            }
        }
    }

    private isNewOrganizationAssignment(sectionData: any): boolean {
        const originalOrganizations = this.originalAssociations.get('organizations') || [];
        return !originalOrganizations.some((o) => o.id === sectionData.id);
    }

    private async saveProductSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving product section ${sectionId}:`, sectionData);

        if (sectionData.id && this.isNewProductAssignment(sectionData)) {
            console.log('Associating existing product with ID:', sectionData.id);
            await this.clientRecordsService.associateProduct(clientRecordId, sectionData.id).toPromise();
            console.log('Association completed successfully');
        } else if (sectionData.id && !this.isNewProductAssignment(sectionData)) {
            console.log('Updating existing product with ID:', sectionData.id);
            await this.clientRecordsService
                .updateProduct(sectionData.id, {
                    productName: sectionData.productName,
                    alternateName: sectionData.alternateName,
                    approvalLaunchNotes: sectionData.approvalLaunchNotes,
                    discontinuationNotes: sectionData.discontinuationNotes,
                })
                .toPromise();
        } else {
            console.log('Creating new product...');
            const newProduct: any = await this.clientRecordsService
                .createProduct({
                    productName: sectionData.productName,
                    alternateName: sectionData.alternateName,
                    approvalLaunchNotes: sectionData.approvalLaunchNotes,
                    discontinuationNotes: sectionData.discontinuationNotes,
                })
                .toPromise();

            console.log('New product created:', newProduct);
            console.log('New product ID:', newProduct?.id);
            console.log('New product data property:', newProduct?.data);
            console.log('New product data ID:', newProduct?.data?.id);

            const productId = newProduct?.id || newProduct?.data?.id;
            console.log('Using product ID for association:', productId);

            if (productId) {
                console.log(`Associating product ${productId} with client record ${clientRecordId}`);
                await this.clientRecordsService.associateProduct(clientRecordId, productId).toPromise();
                console.log('Association completed successfully');
            } else {
                console.error('No product ID found in response:', newProduct);
            }
        }
    }

    private isNewProductAssignment(sectionData: any): boolean {
        const originalProducts = this.originalAssociations.get('products') || [];
        return !originalProducts.some((p) => p.id === sectionData.id);
    }

    private async saveContactSection(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving contact section ${sectionId}:`, sectionData);
        console.log('Contact data structure:', {
            id: sectionData.id,
            entityContactId: sectionData.entityContactId,
            fullName: sectionData.fullName,
            context: sectionData.context,
            roleDescription: sectionData.roleDescription,
        });

        const originalContacts = this.originalAssociations.get('contacts') || [];
        console.log('Original contacts from associations:', originalContacts);
        console.log(
            'Contact IDs in original associations:',
            originalContacts.map((c) => c.id),
        );

        const isNewAssignment = this.isNewContactAssignment(sectionData);
        console.log(`Is new contact assignment: ${isNewAssignment}`);

        if (!sectionData.id) {
            console.log('Creating new contact...');
            const newContact: any = await this.clientRecordsService
                .createContact({
                    fullName: sectionData.fullName,
                    positionTitle: sectionData.positionTitle,
                    email: sectionData.email,
                    phone: sectionData.phone,
                })
                .toPromise();

            console.log('New contact created:', newContact);
            const contactId = newContact?.id || newContact?.data?.id;
            console.log('Using contact ID for entity relationship:', contactId);

            if (contactId) {
                console.log(
                    `Creating entity contact relationship for contact ${contactId} with client record ${clientRecordId}`,
                );
                await this.clientRecordsService
                    .createEntityContact({
                        entityId: clientRecordId,
                        entityType: EntityType.CLIENT_RECORD,
                        contactId: contactId,
                        context: sectionData.context,
                        roleDescription: sectionData.roleDescription,
                    })
                    .toPromise();
                console.log('Entity contact relationship created successfully');
            } else {
                console.error('No contact ID found in response:', newContact);
            }
        } else if (isNewAssignment) {
            console.log('Creating entity contact relationship for existing contact with ID:', sectionData.id);
            await this.clientRecordsService
                .createEntityContact({
                    entityId: clientRecordId,
                    entityType: EntityType.CLIENT_RECORD,
                    contactId: sectionData.id,
                    context: sectionData.context,
                    roleDescription: sectionData.roleDescription,
                })
                .toPromise();
            console.log('Entity contact relationship created successfully');
        } else {
            console.log('Contact already assigned to this CIR - checking if relationship needs to be updated');

            if (sectionData.entityContactId) {
                console.log(`Updating entity contact relationship with ID: ${sectionData.entityContactId}`);
                await this.clientRecordsService
                    .updateEntityContact(sectionData.entityContactId, {
                        context: sectionData.context,
                        roleDescription: sectionData.roleDescription,
                    })
                    .toPromise();
                console.log('Entity contact relationship updated successfully');
            } else {
                console.warn(
                    'No entityContactId found for updating relationship - this should not happen for existing contacts',
                );
            }
        }
    }

    private isNewContactAssignment(sectionData: any): boolean {
        const originalContacts = this.originalAssociations.get('contacts') || [];
        return !originalContacts.some((c) => c.id === sectionData.id);
    }

    private async saveRecallProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving recall process config ${sectionId}:`, sectionData);

        if (sectionData.id) {
            await this.clientRecordsService.updateRecallProcessConfig(sectionData.id, sectionData).toPromise();
        } else {
            await this.clientRecordsService.createRecallProcessConfig(clientRecordId, sectionData).toPromise();
        }
    }

    private async saveDispositionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving disposition process config ${sectionId}:`, sectionData);

        if (sectionData.id) {
            await this.clientRecordsService.updateDispositionProcessConfig(sectionData.id, sectionData).toPromise();
        } else {
            await this.clientRecordsService.createDispositionProcessConfig(clientRecordId, sectionData).toPromise();
        }
    }

    // Placeholder methods for other process configs - to be implemented when backend endpoints are ready
    private async saveComplaintsProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving complaints process config ${sectionId}:`, sectionData);
        // TODO: Implement when backend endpoint is ready
    }

    private async savePVProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving PV process config ${sectionId}:`, sectionData);
        // TODO: Implement when backend endpoint is ready
    }

    private async saveTempExcursionConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving temp excursion config ${sectionId}:`, sectionData);
    }

    private async saveReturnsProcessConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving returns process config ${sectionId}:`, sectionData);
    }

    private async saveDestructionProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving destruction process config ${sectionId}:`, sectionData);
    }

    private async saveHCLotReleaseConfig(clientRecordId: string, sectionId: string, sectionData: any): Promise<void> {
        console.log(`Saving HC lot release config ${sectionId}:`, sectionData);
    }

    private async saveMedicalDeviceReleaseConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving medical device release config ${sectionId}:`, sectionData);
    }

    private async saveMandatoryProblemReportingConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving mandatory problem reporting config ${sectionId}:`, sectionData);
    }

    private async saveShippingProcessConfig(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving shipping process config ${sectionId}:`, sectionData);
    }

    private async saveDocumentApprovalSection(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving document approval section ${sectionId}:`, sectionData);

        if (sectionData.id) {
            await this.clientRecordsService
                .updateDocumentApproval(clientRecordId, sectionData.id, {
                    signerName: sectionData.signerName,
                    signedBy: sectionData.signedBy,
                    signingReason: sectionData.signingReason,
                    signingTime: sectionData.signingTime ? sectionData.signingTime.toISOString() : undefined,
                    signatureHash: sectionData.signatureHash,
                })
                .toPromise();
        } else {
            await this.clientRecordsService
                .createDocumentApproval(clientRecordId, {
                    signerName: sectionData.signerName,
                    signedBy: sectionData.signedBy,
                    signingReason: sectionData.signingReason,
                    signingTime: sectionData.signingTime ? sectionData.signingTime.toISOString() : undefined,
                    signatureHash: sectionData.signatureHash,
                })
                .toPromise();
        }
    }

    private async saveWarehouseDetailsSection(
        clientRecordId: string,
        sectionId: string,
        sectionData: any,
    ): Promise<void> {
        console.log(`Saving warehouse details section ${sectionId}:`, sectionData);

        if (sectionData.id) {
            await this.clientRecordsService
                .updateWarehouseDetails(clientRecordId, sectionData.id, sectionData)
                .toPromise();
        } else {
            await this.clientRecordsService.createWarehouseDetails(clientRecordId, sectionData).toPromise();
        }
    }

    getSectionTitle(section: DynamicFormSection): string {
        const baseType = this.getSectionTypeFromId(section.id);
        const sectionsOfSameType = this.dynamicSections().filter((s) => s.id.startsWith(baseType));

        if (sectionsOfSameType.length > 1) {
            const currentIndex = sectionsOfSameType.findIndex((s) => s.id === section.id);
            const instanceNumber = currentIndex + 1;
            return `${this.getSectionTitleForType(baseType)} #${instanceNumber}`;
        }

        return this.getSectionTitleForType(baseType);
    }

    getSectionData(sectionId: string): any {
        return this.formManagerService.getSectionData(sectionId);
    }

    toggleSection(index: number) {
        this.dynamicSections.update((sections) => {
            const updated = [...sections];
            updated[index].isExpanded = !updated[index].isExpanded;
            return updated;
        });
    }

    removeSection(index: number) {
        if (confirm('Are you sure you want to remove this section?')) {
            const sectionToRemove = this.dynamicSections()[index];

            this.formManagerService.removeSection(sectionToRemove.id);

            this.dynamicSections.update((sections) => sections.filter((_, i) => i !== index));
        }
    }

    isSupportedSection(type: string): boolean {
        const supportedTypes = [
            'basic-information',
            'organizations',
            'products',
            'contacts',
            'recall-process',
            'disposition-process',
            'complaints-process',
            'pv-process',
            'temp-excursion-post-release',
            'returns-process',
            'destruction-process',
            'hc-lot-release',
            'medical-device-release',
            'mandatory-problem-reporting',
            'shipping-process',
            'warehouse-details',
            'document-approvals',
        ];
        return supportedTypes.includes(type);
    }
}
