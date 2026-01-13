import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { HeaderComponent } from '@/app/shared/components';
import { Dialog } from '@angular/cdk/dialog';
import { Button } from 'primeng/button';
import { Toast } from 'primeng/toast';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { Tooltip } from 'primeng/tooltip';
import { Subject } from 'rxjs';
import { takeUntil, map, take } from 'rxjs/operators';

import { FormManagerService } from '../core/form-manager.service';
import { FormSectionType, NavigationItem, FormValidationDetails } from '../core/form-section.interface';
import { FormValidationService } from '../core/form-validation.service';
import { CirCreationModeService, CreationMode } from '../core/cir-creation-mode.service';
import { FormNavigationService, DynamicFormSection } from '../core/form-navigation.service';
import { CirSectionOperationsService } from '../core/cir-section-operations.service';
import { CirSaveService } from '../core/cir-save.service';
import { CirRecordLoaderService } from '../core/cir-record-loader.service';
import { CanComponentDeactivate } from '@/app/core/guards';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { EntityCacheService } from '@/app/core/services/entity-cache.service';
import { ContactWithRole } from '@/app/shared/interfaces/contact.interface';
import { OrganizationResponseDto } from '@qc/shared';

import { FormNavigationComponent } from '../form-navigation.component';
import { AddConfigurationSectionDialogComponent } from '../add-configuration-section-dialog.component';
import { BasicInformationFormComponent } from '../sections/basic-information-form.component';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection/organization-selector.component';
import { ProductFormComponent, ProductFormMode } from '../../../../../features/mpd/components/product-forms';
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
import { RegulatoryDetailsFormComponent } from '../sections/regulatory-details-form.component';

@Component({
    selector: 'qc-create-cir-container',
    standalone: true,
    providers: [MessageService, ConfirmationService],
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

            .highlight-section {
                animation: highlight 2s ease-in-out;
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
        OrganizationSelectorComponent,
        ProductFormComponent,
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
        RegulatoryDetailsFormComponent,
        Tooltip,
        ConfirmDialogModule,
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
                    [disabled]="isSaving()"
                    [loading]="isSaving()"
                    severity="success"
                >
                    {{ isEditMode() ? 'Save Changes' : 'Create & Continue Editing' }}
                </p-button>
                <p-button type="button" variant="outlined" severity="secondary" (click)="cancel()"> Cancel </p-button>
            </div>
        </qc-header>

        <div *ngIf="creationMode() === 'manual'" class="flex pt-25">
            <div class="flex-1 p-10 pr-80">
                <div class="mx-auto space-y-6">
                    <div id="section-basic-information" class="transition-all duration-300">
                        <qc-basic-information-form
                            [initialData]="basicInformationData()"
                            (formChange)="onFormDataChange({ sectionId: 'basic-information', data: $event })"
                            (validationChange)="onValidationChange({ sectionId: 'basic-information', isValid: $event })"
                            (validationDetailsChange)="
                                onValidationDetailsChange({ sectionId: 'basic-information', details: $event })
                            "
                        >
                        </qc-basic-information-form>
                    </div>

                    <ng-container *ngIf="isEditMode()">
                        <div
                            *ngFor="let section of dynamicSections(); let i = index"
                            [id]="'section-' + section.id"
                            class="border-1 border-neutral-200 rounded-lg shadow-qc transition-all duration-300"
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
                                        <span
                                            class="material-symbols-outlined w-5 h-5 transition-transform"
                                            [class.rotate-90]="section.isExpanded"
                                        >
                                            chevron_right
                                        </span>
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
                                        class="w-8 h-8 cursor-pointer rounded-full bg-red-100 hover:bg-red-200 flex items-center justify-center text-red-600 transition-colors"
                                        pTooltip="Delete"
                                    >
                                        <span class="material-symbols-outlined text-xl!"> delete </span>
                                    </button>
                                </div>
                            </div>

                            <div *ngIf="section.isExpanded" class="p-6">
                                <div>
                                    <qc-organization-selector
                                        *ngIf="section.type === 'organizations'"
                                        [label]="'Organization'"
                                        [required]="true"
                                        [showCreateButton]="true"
                                        [useInlineForm]="true"
                                        [initialValue]="getSectionData(section.id)"
                                        [excludedOrganizationIds]="getSelectedOrganizationIds()"
                                        (organizationSelected)="onOrganizationSelected(section.id, $event)"
                                        (organizationCleared)="onOrganizationCleared(section.id)"
                                        (organizationCreatedWithContacts)="
                                            onOrganizationCreatedWithContacts(section.id, $any($event))
                                        "
                                        (organizationUpdated)="onOrganizationUpdated(section.id, $event)"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
                                        "
                                    >
                                    </qc-organization-selector>

                                    <qc-product-form
                                        *ngIf="section.type === 'products'"
                                        [mode]="ProductFormMode.BASIC_FORM"
                                        [initialProduct]="getSectionData(section.id)"
                                        [clientRecordId]="editingRecordId()"
                                        (productSelected)="onProductSelected(section.id, $event)"
                                        (productUpdated)="onProductUpdated(section.id, $event)"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
                                        "
                                    ></qc-product-form>

                                    <qc-contacts-form
                                        *ngIf="section.type === 'contacts'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
                                        "
                                        (contactSelected)="onContactSelected(section.id, $event)"
                                    >
                                    </qc-contacts-form>

                                    <qc-regulatory-details-form
                                        *ngIf="section.type === 'regulatory-details'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
                                        "
                                    >
                                    </qc-regulatory-details-form>

                                    <qc-recall-process-form
                                        *ngIf="section.type === 'recall-process'"
                                        [initialData]="getSectionData(section.id)"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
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
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
                                        "
                                    >
                                    </qc-document-approvals-form>

                                    <qc-warehouse-details-form
                                        *ngIf="section.type === 'warehouse-details'"
                                        [initialData]="formManagerService.getSectionData(section.id)"
                                        [isReadOnly]="false"
                                        (formChange)="onFormDataChange({ sectionId: section.id, data: $event })"
                                        (validationChange)="
                                            onValidationChange({ sectionId: section.id, isValid: $event })
                                        "
                                        (validationDetailsChange)="
                                            onValidationDetailsChange({ sectionId: section.id, details: $event })
                                        "
                                    ></qc-warehouse-details-form>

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
        </div>

        <p-toast position="bottom-right"></p-toast>
        <p-confirmDialog/>
    `,
})
export class CreateCirContainerComponent implements OnInit, OnDestroy, CanComponentDeactivate {
    formManagerService = inject(FormManagerService);
    private creationModeService = inject(CirCreationModeService);
    private navigationService = inject(FormNavigationService);
    private sectionOperationsService = inject(CirSectionOperationsService);
    private saveService = inject(CirSaveService);
    private recordLoaderService = inject(CirRecordLoaderService);
    private clientRecordsService = inject(ClientRecordsService);
    private validationService = inject(FormValidationService);
    private entityCacheService = inject(EntityCacheService);
    private dialog = inject(Dialog);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private destroy$ = new Subject<void>();

    readonly ProductFormMode = ProductFormMode;

    navigationItems = signal<NavigationItem[]>([]);
    isSaving = signal<boolean>(false);
    isEditMode = signal<boolean>(false);
    editingRecordId = signal<string | null>(null);
    private formValidState = signal<boolean>(false);

    canSave = computed(() => this.formManagerService.hasChanges);
    creationMode = this.creationModeService.creationMode;
    dynamicSections = this.sectionOperationsService.getDynamicSections();

    basicInformationData = signal<any>(null);

    getSelectedOrganizationIds(): string[] {
        const formData = this.formManagerService.getFormData();
        const organizationIds: string[] = [];

        for (const [sectionId, sectionData] of Object.entries(formData)) {
            if (sectionId.startsWith('organization') && sectionData && typeof sectionData === 'object') {
                const orgData = sectionData as any;
                if (orgData?.id) {
                    organizationIds.push(orgData.id);
                }
            }
        }

        return organizationIds;
    }

    ngOnInit(): void {
        this.checkEditMode();
        this.setupSubscriptions();
        this.resetStateIfNewRecord();
    }

    ngOnDestroy(): void {
        // Clear auto-save timeout to prevent memory leaks
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
            this.autoSaveTimeout = null;
        }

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

            // Automatically select manual mode for new records
            this.selectCreationMode('manual');
        }
    }

    private checkEditMode(): void {
        const id = this.route.snapshot.params['id'];
        if (id) {
            this.isEditMode.set(true);
            this.editingRecordId.set(id);
            // Set cache context for this specific CIR record
            this.entityCacheService.setContext(`edit-${id}`);
            this.creationModeService.selectCreationMode('manual');
            this.navigationService.setupScrollSpy(() => this.sectionOperationsService.getDynamicSections()());
            this.loadExistingRecord(id);
        } else {
            this.entityCacheService.setContext('create-new');
        }
    }

    private async loadExistingRecord(id: string): Promise<void> {
        try {
            this.formManagerService.resetForm();
            this.sectionOperationsService.resetDynamicSections();
            await this.recordLoaderService.loadExistingRecord(id);
        } catch (error) {
            this.router.navigate(['/clients/records']);
        }
    }

    private setupSubscriptions(): void {
        this.formManagerService.formConfiguration$.pipe(takeUntil(this.destroy$)).subscribe((config) => {
            this.sectionOperationsService.updateDynamicSections(config.sections);
            this.updateNavigationItems();
        });

        this.formManagerService.isFormValid$.pipe(takeUntil(this.destroy$)).subscribe((isValid) => {
            this.formValidState.set(isValid);
        });
        this.formManagerService.formData$.pipe(takeUntil(this.destroy$)).subscribe((formData) => {
            this.updateNavigationItems();

            // Update basic information data signal
            const basicInfoData = formData.get('basic-information');
            this.basicInformationData.set(basicInfoData || null);
        });

        this.formManagerService.activeSection$.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.updateNavigationItems();
        });
    }

    private updateNavigationItems(): void {
        const dynamicSections = this.sectionOperationsService.getDynamicSections()();
        const validationState = this.validationService.getValidationMap();
        const activeSection = this.formManagerService.getActiveSection();

        const navigationItems: NavigationItem[] = [];

        const basicInfoSection = this.formManagerService
            .getCurrentConfiguration()
            .sections.find((s) => s.id === FormSectionType.BASIC_INFORMATION);
        if (basicInfoSection) {
            navigationItems.push({
                id: basicInfoSection.id,
                title: basicInfoSection.title,
                subtitle: null,
                isActive: basicInfoSection.id === activeSection,
                isCompleted: basicInfoSection.isCompleted,
                isRequired: basicInfoSection.isRequired,
                hasErrors: !validationState.get(basicInfoSection.id),
            });
        }

        dynamicSections.forEach((section) => {
            const displayInfo = this.sectionOperationsService.getSectionDisplayInfo(section);
            navigationItems.push({
                id: section.id,
                title: displayInfo.title,
                subtitle: displayInfo.subtitle,
                isActive: section.id === activeSection,
                isCompleted: false, // We'll need to implement this
                isRequired: false,
                hasErrors: !validationState.get(section.id),
            });
        });

        this.navigationItems.set(navigationItems);
    }

    selectCreationMode(mode: 'ai_assisted' | 'manual'): void {
        this.creationModeService.selectCreationMode(mode);

        if (mode === 'manual') {
            if (!this.isEditMode()) {
                this.initializeManualMode();
                setTimeout(() => {
                    this.formManagerService.formData$.pipe(take(1)).subscribe((formData) => {
                        this.formManagerService.setBaselineData(formData);
                    });
                }, 100);
            }
            this.navigationService.setupScrollSpy(() => this.sectionOperationsService.getDynamicSections()());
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
        const config = this.formManagerService.getCurrentConfiguration();

        if (!config.allowedSections || config.allowedSections.length === 0) {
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

    private autoSaveTimeout: any = null;
    private autoSaveDelay = 2000; // 2 seconds delay

    onFormDataChange(data: { sectionId: string; data: any }): void {
        this.formManagerService.updateSectionData(data.sectionId, data.data);

        // All sections now have auto-save enabled after fixes
        this.triggerDebouncedAutoSave();
    }

    onValidationChange(validation: { sectionId: string; isValid: boolean }): void {
        this.formManagerService.updateSectionValidation(validation.sectionId, validation.isValid);
    }

    onValidationDetailsChange(validation: { sectionId: string; details: FormValidationDetails }): void {
        this.formManagerService.updateSectionValidationDetails(validation.sectionId, validation.details);
    }

    onOrganizationSelected(sectionId: string, organization: any): void {
        this.formManagerService.updateSectionData(sectionId, organization);
        this.triggerAutoSave();
    }

    onOrganizationCleared(sectionId: string): void {
        this.formManagerService.updateSectionData(sectionId, null);
        this.triggerAutoSave();
    }

    onOrganizationCreatedWithContacts(
        sectionId: string,
        data: { organization: OrganizationResponseDto; contacts: ContactWithRole[] },
    ): void {
        const organizationWithContacts = {
            ...data.organization,
            organizationContacts: data.contacts || [],
        };
        this.formManagerService.updateSectionData(sectionId, organizationWithContacts);
        if (data.contacts && data.contacts.length > 0) {
            this.createOrganizationContactsInDatabase(data.organization.id, data.contacts);
        }
        const recordId = this.editingRecordId();
        if (recordId) {
            this.clientRecordsService.associateOrganization(recordId, data.organization.id).subscribe({
                next: () => { },
                error: (error) => { },
            });
        }

        this.triggerAutoSave();
    }

    onOrganizationUpdated(sectionId: string, organization: any): void {
        this.formManagerService.updateSectionData(sectionId, organization);

        if (organization.organizationContacts && organization.organizationContacts.length > 0) {
            this.createOrganizationContactsInDatabase(organization.id, organization.organizationContacts);
        }

        this.triggerAutoSave();
    }

    onProductSelected(sectionId: string, product: any): void {
        this.formManagerService.updateSectionData(sectionId, product);
        this.triggerAutoSave();
    }

    onContactSelected(sectionId: string, contact: any): void {
        this.triggerAutoSave();
    }

    onProductUpdated(sectionId: string, product: any): void {
        this.formManagerService.updateSectionData(sectionId, product);
        this.triggerAutoSave();
    }

    private triggerDebouncedAutoSave(): void {
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
        }

        this.autoSaveTimeout = setTimeout(() => {
            this.triggerAutoSave();
        }, this.autoSaveDelay);
    }

    private async triggerAutoSave(): Promise<void> {
        if (this.autoSaveTimeout) {
            clearTimeout(this.autoSaveTimeout);
            this.autoSaveTimeout = null;
        }
        if (!this.isEditMode() || !this.editingRecordId()) {
            return;
        }
        if (this.isSaving()) {
            return;
        }

        try {
            this.isSaving.set(true);
            await this.saveService.saveRecord(false, this.editingRecordId());

            // Show success toast after auto-save
            this.messageService.add({
                severity: 'success',
                summary: 'Auto-saved',
                detail: 'Your changes have been automatically saved',
                life: 2000,
            });
        } catch (error) {
            // Show error toast if auto-save fails
            this.messageService.add({
                severity: 'error',
                summary: 'Auto-save failed',
                detail: 'Failed to save changes automatically',
                life: 4000,
            });
        } finally {
            this.isSaving.set(false);
        }
    }

    async saveRecord(): Promise<void> {
        this.triggerGlobalValidation();
        await new Promise((resolve) => setTimeout(resolve, 200));

        const validationIssues = this.checkSectionsWithDataForErrors();
        if (validationIssues.hasErrors) {
            const sectionNames = validationIssues.invalidSections.map((s) => s.title).join(', ');
            const details = validationIssues.invalidSections
                .slice(0, 3)
                .map((s) =>
                    s.errors.length > 0
                        ? `${s.title}: ${s.errors
                            .slice(0, 2)
                            .map((e) => `${e.field} - ${e.message}`)
                            .join(' | ')}`
                        : s.title,
                )
                .join('  •  ');

            this.messageService.add({
                severity: 'error',
                summary: 'Validation Error',
                detail:
                    `Please correct errors in: ${sectionNames}.` + (details ? ` (${details})` : ''),
                life: 5000,
            });

            const firstInvalidSectionId = validationIssues.invalidSections[0]?.sectionId;
            if (firstInvalidSectionId) {
                this.focusSection(firstInvalidSectionId);
            }

            return;
        }
        this.isSaving.set(true);

        try {
            const isCreating = !this.isEditMode() || !this.editingRecordId();
            const savedRecord = await this.saveService.saveRecord(isCreating, this.editingRecordId());

            const recordId = savedRecord?.data?.id || savedRecord?.id;
            if (recordId && isCreating) {
                const navigationPromise = this.router.navigate(['/clients/records', recordId, 'edit'], {
                    replaceUrl: true,
                });

                this.isEditMode.set(true);
                this.editingRecordId.set(recordId);

                await navigationPromise;
            }

            this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: isCreating ? 'Client record created successfully!' : 'Client record updated successfully!',
                life: 3000,
            });

            this.formManagerService.formData$.pipe(take(1)).subscribe((formData) => {
                this.formManagerService.setBaselineData(formData);
            });
        } catch (error) {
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

    async removeSection(index: number): Promise<void> {
        this.confirmationService.confirm({
            message: 'Are you sure you want to remove this section?',
            header: 'Confirm',
            icon: 'pi pi-exclamation-triangle',
            accept: async () => {
                const sectionToRemove = this.dynamicSections()[index];
                const sectionData = this.formManagerService.getSectionData(sectionToRemove.id);
                const clientRecordId = this.editingRecordId();

                if (sectionData?.id && clientRecordId) {
                    try {
                        await this.deleteSectionFromDatabase(sectionToRemove.id, sectionData.id, clientRecordId);
                    } catch (error) {
                        this.messageService.add({
                            severity: 'error',
                            summary: 'Error',
                            detail: 'Failed to delete section. Please try again.',
                            life: 5000,
                        });
                        return;
                    }
                }

                this.sectionOperationsService.removeSection(index);

                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Section removed successfully.',
                    life: 3000,
                });
            },
        });
    }

    private async deleteSectionFromDatabase(
        sectionId: string,
        configId: string,
        clientRecordId: string,
    ): Promise<void> {
        if (sectionId.startsWith('contacts')) {
            const entityContacts = await this.clientRecordsService
                .getEntityContacts(clientRecordId, 'CLIENT_RECORD')
                .toPromise();
            if (entityContacts) {
                const entityContactToRemove = entityContacts.find((ec) => ec.contactId === configId);
                if (entityContactToRemove) {
                    await this.clientRecordsService.deleteEntityContact(entityContactToRemove.id).toPromise();
                }
            }
        } else if (sectionId.startsWith('complaints-process')) {
            await this.clientRecordsService.deleteComplaintsProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('recall-process')) {
            await this.clientRecordsService.deleteRecallProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('disposition-process')) {
            await this.clientRecordsService.deleteDispositionProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('pv-process')) {
            await this.clientRecordsService.deletePVProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('regulatory-details')) {
            await this.clientRecordsService.deleteRegulatoryDetails(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('temp-excursion-post-release')) {
            await this.clientRecordsService.deleteTempExcursionPostReleaseConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('returns-process')) {
            await this.clientRecordsService.deleteReturnsProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('destruction-process')) {
            await this.clientRecordsService.deleteDestructionProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('hc-lot-release')) {
            await this.clientRecordsService.deleteHCLotReleaseConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('medical-device-release')) {
            await this.clientRecordsService.deleteMedicalDeviceReleaseConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('mandatory-problem-reporting')) {
            await this.clientRecordsService.deleteMandatoryProblemReportingConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('shipping-process')) {
            await this.clientRecordsService.deleteShippingProcessConfig(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('document-approvals')) {
            await this.clientRecordsService.deleteDocumentApproval(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('warehouse-details')) {
            await this.clientRecordsService.deleteWarehouseDetails(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('organizations')) {
            await this.clientRecordsService.disassociateOrganization(clientRecordId, configId).toPromise();
        } else if (sectionId.startsWith('products')) {
            await this.clientRecordsService.disassociateProduct(clientRecordId, configId).toPromise();
        }
    }

    isSupportedSection(type: string): boolean {
        return this.sectionOperationsService.isSupportedSection(type);
    }

    private initializeManualMode(): void {
        this.formManagerService.resetForm();
        this.formManagerService.setActiveSection(FormSectionType.BASIC_INFORMATION);
    }

    checkSectionsWithDataForErrors(): {
        hasErrors: boolean;
        invalidSections: Array<{ sectionId: string; title: string; errors: Array<{ field: string; message: string }> }>;
    } {
        const formData = this.formManagerService.getFormData();
        const validationState = this.validationService.getValidationMap();
        const validationDetails = this.validationService.getValidationDetailsMap();

        const invalidSections: Array<{
            sectionId: string;
            title: string;
            errors: Array<{ field: string; message: string }>;
        }> = [];

        for (const [sectionId, data] of Object.entries(formData)) {
            if (sectionId === 'basic-information') {
                continue;
            }

            const hasMeaningfulData = this.sectionHasMeaningfulData(sectionId, data);
            const isValid = validationState.get(sectionId);

            if (hasMeaningfulData) {
                if (isValid === false) {
                    const section = this.dynamicSections().find((s) => s.id === sectionId);
                    const title = section ? this.getSectionTitle(section) : sectionId;
                    const errors = validationDetails.get(sectionId)?.errors || [];
                    invalidSections.push({ sectionId, title, errors });
                }
            }
        }

        return { hasErrors: invalidSections.length > 0, invalidSections };
    }

    private focusSection(sectionId: string): void {
        const el = document.getElementById(`section-${sectionId}`);
        if (!el) return;

        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('highlight-section');
        setTimeout(() => el.classList.remove('highlight-section'), 2000);
    }

    private sectionHasMeaningfulData(sectionId: string, data: any): boolean {
        if (!data || typeof data !== 'object') return false;

        if (sectionId.startsWith('products')) {
            return data.productName && data.productName.trim().length > 0;
        } else if (sectionId.startsWith('organizations')) {
            return data.organizationName && data.organizationName.trim().length > 0;
        } else if (sectionId.startsWith('contacts')) {
            return data.fullName && data.fullName.trim().length > 0;
        }

        return Object.values(data).some((value) => typeof value === 'string' && value.trim().length > 0);
    }

    triggerGlobalValidation(): void {
        const validateEvent = new CustomEvent('validateAllForms', {
            bubbles: true,
            detail: { source: 'globalSave' },
        });

        document.dispatchEvent(validateEvent);

        setTimeout(() => {
            const firstErrorElement = document.querySelector('.border-red-500, .bg-red-50');
            if (firstErrorElement) {
                firstErrorElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                });
            }
        }, 100);
    }

    canDeactivate(): boolean {
        if (this.isSaving()) {
            return true;
        }

        return !this.formManagerService.hasAnyChanges();
    }

    private async createOrganizationContactsInDatabase(
        organizationId: string,
        organizationContacts: ContactWithRole[],
    ): Promise<void> {
        if (organizationContacts && Array.isArray(organizationContacts) && organizationContacts.length > 0) {
            for (const contact of organizationContacts) {
                try {
                    await this.clientRecordsService
                        .addContactToOrganization(organizationId, contact.id, contact.roleDescription, contact.context)
                        .toPromise();
                } catch (error) { }
            }
        }
    }
}
