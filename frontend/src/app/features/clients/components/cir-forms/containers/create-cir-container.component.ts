import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { HeaderComponent } from '@/app/shared/components';
import { Dialog } from '@angular/cdk/dialog';
import { Button } from 'primeng/button';
import { Toast } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Subject } from 'rxjs';
import { takeUntil, map, take } from 'rxjs/operators';

import { FormManagerService } from '../core/form-manager.service';
import { FormSectionType, NavigationItem } from '../core/form-section.interface';
import { CirCreationModeService, CreationMode } from '../core/cir-creation-mode.service';
import { CirNavigationService, DynamicFormSection } from '../core/cir-navigation.service';
import { CirSectionOperationsService } from '../core/cir-section-operations.service';
import { CirSaveService } from '../core/cir-save.service';
import { CirRecordLoaderService } from '../core/cir-record-loader.service';
import { CanComponentDeactivate } from '@/app/core/guards';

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

@Component({
    selector: 'qc-create-cir-container',
    standalone: true,
    providers: [MessageService],
    styles: [
        `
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

        <div *ngIf="creationMode() === 'not_selected'" class="p-10">
            <div class="max-w-4xl mx-auto mt-30">
                <div class="text-center mb-12">
                    <h1 class="text-3xl font-bold text-gray-900 mb-4">Create Client Information Record</h1>
                    <p class="text-lg opacity-50">Choose how you would like to create the client information record</p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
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

        <div *ngIf="creationMode() === 'manual'" class="flex pt-25">
            <div class="flex-1 p-10 pr-80">
                <div class="mx-auto space-y-6">
                    <div id="section-basic-information" class="transition-all duration-300">
                        <qc-basic-information-form
                            [initialData]="basicInformationData()"
                            (formChange)="onFormDataChange({ sectionId: 'basic-information', data: $event })"
                            (validationChange)="onValidationChange({ sectionId: 'basic-information', isValid: $event })"
                        >
                        </qc-basic-information-form>
                    </div>

                    <ng-container *ngIf="isEditMode()">
                        <div
                            *ngFor="let section of dynamicSections(); let i = index"
                            [id]="'section-' + section.id"
                            class="border-1 border-neutral-200 rounded-lg overflow-hidden shadow-qc transition-all duration-300"
                            [class.ring-2]="formManagerService.getActiveSection() === section.id"
                            [class.ring-lime-300]="formManagerService.getActiveSection() === section.id"
                        >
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
export class CreateCirContainerComponent implements OnInit, OnDestroy, CanComponentDeactivate {
    formManagerService = inject(FormManagerService);
    private creationModeService = inject(CirCreationModeService);
    private navigationService = inject(CirNavigationService);
    private sectionOperationsService = inject(CirSectionOperationsService);
    private saveService = inject(CirSaveService);
    private recordLoaderService = inject(CirRecordLoaderService);
    private dialog = inject(Dialog);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private messageService = inject(MessageService);
    private destroy$ = new Subject<void>();
    
    navigationItems = signal<NavigationItem[]>([]);
    isSaving = signal<boolean>(false);
    isEditMode = signal<boolean>(false);
    editingRecordId = signal<string | null>(null);
    private formValidState = signal<boolean>(false);

    canSave = computed(() => this.formValidState());
    creationMode = this.creationModeService.creationMode;
    dynamicSections = this.sectionOperationsService.getDynamicSections();

    basicInformationData = toSignal(
        this.formManagerService.formData$.pipe(
            map((formDataMap: Map<string, any>) => formDataMap.get(FormSectionType.BASIC_INFORMATION) || null),
        ),
        { initialValue: null },
    );

    ngOnInit(): void {
        this.checkEditMode();
        this.setupSubscriptions();
        this.resetStateIfNewRecord();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        this.navigationService.destroy();
    }

    private resetStateIfNewRecord(): void {
        const id = this.route.snapshot.params['id'];
        if (!id) {
            this.creationModeService.resetCreationMode();
            this.formManagerService.resetForm();
            this.isEditMode.set(false);
            this.editingRecordId.set(null);
            this.isSaving.set(false);
            this.navigationItems.set([]);
            this.sectionOperationsService.resetDynamicSections();
        }
    }

    private checkEditMode(): void {
        const id = this.route.snapshot.params['id'];
        if (id) {
            this.isEditMode.set(true);
            this.editingRecordId.set(id);
            this.creationModeService.selectCreationMode('manual');
            this.navigationService.setupScrollSpy();
            this.loadExistingRecord(id);
        }
    }

    private async loadExistingRecord(id: string): Promise<void> {
        try {
            await this.recordLoaderService.loadExistingRecord(id);
        } catch (error) {
            console.error('Error loading record:', error);
            this.router.navigate(['/clients/records']);
        }
    }

    private setupSubscriptions(): void {
        this.formManagerService.formConfiguration$.pipe(takeUntil(this.destroy$)).subscribe((config) => {
            console.log('Form configuration updated:', config);
            this.navigationItems.set(config.navigationItems);
            this.sectionOperationsService.updateDynamicSections(config.sections);
        });

        this.formManagerService.isFormValid$.pipe(takeUntil(this.destroy$)).subscribe((isValid) => {
            this.formValidState.set(isValid);
        });


    }

    selectCreationMode(mode: 'ai_assisted' | 'manual'): void {
        this.creationModeService.selectCreationMode(mode);

        if (mode === 'manual') {
            if (!this.isEditMode()) {
                this.initializeManualMode();
                setTimeout(() => {
                    this.formManagerService.formData$.pipe(
                        takeUntil(this.destroy$),
                        take(1)
                    ).subscribe(formData => {
                        this.formManagerService.setBaselineData(formData);
                    });
                }, 100);
            }
            this.navigationService.setupScrollSpy();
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

        dialogRef.closed.subscribe((selectedSectionId) => {
            console.log('Dialog closed with selection:', selectedSectionId);
            if (selectedSectionId && typeof selectedSectionId === 'string') {
                this.addSection(selectedSectionId);
            }
        });
    }

    addSection(type: string): void {
        this.sectionOperationsService.addSection(type);

        setTimeout(() => {
            const currentSections = this.formManagerService.getCurrentSections();
            const newSection = currentSections[currentSections.length - 1];

            if (newSection) {
                this.navigationService.scrollToNewSection(newSection.id);
            }
        }, 100);
    }

    onNavigationItemClick(sectionId: string): void {
        this.navigationService.scrollToSection(sectionId);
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

        this.isSaving.set(true);

        try {
            const isCreating = !this.isEditMode() || !this.editingRecordId();
            const savedRecord = await this.saveService.saveRecord(isCreating, this.editingRecordId());

            const recordId = savedRecord?.data?.id || savedRecord?.id;
            if (recordId && isCreating) {
                console.log('Record created with ID:', recordId);
                const navigationPromise = this.router.navigate(['/clients/records', recordId, 'edit'], {
                    replaceUrl: true,
                });

                this.isEditMode.set(true);
                this.editingRecordId.set(recordId);

                navigationPromise.then((result) => {
                    console.log('Navigation completed with result:', result);
                });
            }

            this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: isCreating
                    ? 'Client record created successfully! You can now add additional sections like Products, Organizations, and Contacts.'
                    : 'Client record updated successfully',
                life: isCreating ? 5000 : 3000,
            });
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

    getSectionTitle(section: DynamicFormSection): string {
        return this.sectionOperationsService.getSectionTitle(section);
    }

    getSectionData(sectionId: string): any {
        return this.formManagerService.getSectionData(sectionId);
    }

    toggleSection(index: number): void {
        this.sectionOperationsService.toggleSection(index);
    }

    removeSection(index: number): void {
        if (confirm('Are you sure you want to remove this section?')) {
            this.sectionOperationsService.removeSection(index);
        }
    }

    isSupportedSection(type: string): boolean {
        return this.sectionOperationsService.isSupportedSection(type);
    }

    private initializeManualMode(): void {
        this.formManagerService.resetForm();
        this.formManagerService.setActiveSection(FormSectionType.BASIC_INFORMATION);
    }

    canDeactivate(): boolean {
        return !this.formManagerService.hasAnyChanges();
    }
} 