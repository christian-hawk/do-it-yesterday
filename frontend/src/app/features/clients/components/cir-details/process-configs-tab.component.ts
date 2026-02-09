import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { DispositionProcessConfigComponent } from './disposition-process-config.component';
import { HcLotReleaseConfigComponent } from './hc-lot-release-config.component';
import { ComplaintsProcessConfigComponent } from './complaints-process-config.component';
import { PvProcessConfigComponent } from './pv-process-config.component';
import { RecallProcessConfigComponent } from './recall-process-config.component';
import { ReturnsProcessConfigComponent } from './returns-process-config.component';
import { DestructionProcessConfigComponent } from './destruction-process-config.component';
import { MedicalDeviceReleaseConfigComponent } from './medical-device-release-config.component';
import { MandatoryProblemReportingConfigComponent } from './mandatory-problem-reporting-config.component';
import { ShippingProcessConfigComponent } from './shipping-process-config.component';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import {
    DispositionProcessConfigResponseDto,
    HcLotReleaseConfigResponseDto,
    ComplaintsProcessConfigResponseDto,
    PvProcessConfigResponseDto,
    RecallProcessConfigResponseDto,
    TempExcursionPostReleaseConfigResponseDto,
    RegulatoryDetailsResponseDto,
    ReturnsProcessConfigResponseDto,
    DestructionProcessConfigResponseDto,
    MedicalDeviceReleaseConfigResponseDto,
    MandatoryProblemReportingConfigResponseDto,
    ShippingProcessConfigResponseDto,
} from '@qc/shared';

@Component({
    selector: 'qc-process-configs-tab',
    standalone: true,
    imports: [
        CommonModule,
        DispositionProcessConfigComponent,
        HcLotReleaseConfigComponent,
        ComplaintsProcessConfigComponent,
        PvProcessConfigComponent,
        RecallProcessConfigComponent,
        ReturnsProcessConfigComponent,
        DestructionProcessConfigComponent,
        MedicalDeviceReleaseConfigComponent,
        MandatoryProblemReportingConfigComponent,
        ShippingProcessConfigComponent,
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
                <span class="ml-2 text-gray-600">Loading process configurations...</span>
            </div>

            <div *ngIf="!isLoading()" class="space-y-6">
                <!-- Regulatory Details -->
                <div *ngIf="regulatoryDetails()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('regulatory')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Regulatory Details</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['regulatory']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['regulatory']" class="p-6 border-t border-gray-200">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">QC Manages Product Life Cycle</label>
                                <div class="text-sm font-medium text-gray-900">{{ regulatoryDetails()?.qcManagesProductLifeCycle ? 'Yes' : 'No' }}</div>
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">QC Reviews Master Documents</label>
                                <div class="text-sm font-medium text-gray-900">{{ regulatoryDetails()?.qcReviewsMasterDocuments ? 'Yes' : 'No' }}</div>
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">QC Manages DEL</label>
                                <div class="text-sm font-medium text-gray-900">{{ regulatoryDetails()?.qcManagesDel ? 'Yes' : 'No' }}</div>
                            </div>
                        </div>

                        <div *ngIf="regulatoryDetails()?.comments" class="mt-6">
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Comments</label>
                            <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ regulatoryDetails()?.comments }}</div>
                        </div>

                        <div *ngIf="regulatoryDetails()?.notes" class="mt-6">
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                            <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">{{ regulatoryDetails()?.notes }}</div>
                        </div>
                    </div>
                </div>

                <!-- Disposition Process -->
                <div *ngIf="dispositionConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('disposition')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Disposition Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['disposition']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['disposition']" class="border-t border-gray-200">
                        <qc-disposition-process-config [config]="dispositionConfig()"> </qc-disposition-process-config>
                    </div>
                </div>

                <!-- HC Lot Release -->
                <div *ngIf="hcLotReleaseConfigs().length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('hcLotRelease')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">HC Lot Release</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['hcLotRelease']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['hcLotRelease']" class="border-t border-gray-200">
                        <div *ngFor="let config of hcLotReleaseConfigs()">
                            <qc-hc-lot-release-config [config]="config" [getProductName]="getProductName">
                            </qc-hc-lot-release-config>
                        </div>
                    </div>
                </div>

                <!-- Complaints Process -->
                <div *ngIf="complaintsProcessConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('complaints')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Complaints Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['complaints']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['complaints']" class="border-t border-gray-200">
                        <qc-complaints-process-config [config]="complaintsProcessConfig()"> </qc-complaints-process-config>
                    </div>
                </div>

                <!-- Pharmacovigilance Process -->
                <div *ngIf="pvProcessConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('pv')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Pharmacovigilance Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['pv']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['pv']" class="border-t border-gray-200">
                        <qc-pv-process-config [config]="pvProcessConfig()" [getOrganizationName]="getOrganizationName">
                        </qc-pv-process-config>
                    </div>
                </div>

                <div *ngIf="tempExcursionPostReleaseConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('tempExcursionPostRelease')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Temperature Excursion Post-Release</h3>
                        <span
                            class="material-symbols-outlined text-gray-600 transition-transform"
                            [class.rotate-180]="expandedSections()['tempExcursionPostRelease']"
                        >
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['tempExcursionPostRelease']" class="p-6 border-t border-gray-200">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">How Event is Logged</label>
                                <div class="text-sm font-medium text-gray-900">
                                    {{ tempExcursionPostReleaseConfig()?.howEventLogged || 'Not specified' }}
                                </div>
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">Intake Organization</label>
                                <div class="text-sm font-medium text-gray-900">
                                    {{
                                        tempExcursionPostReleaseConfig()?.intakeOrganizationId
                                            ? getOrganizationName(tempExcursionPostReleaseConfig()?.intakeOrganizationId!)
                                            : 'Not specified'
                                    }}
                                </div>
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">Client QA Contact Email</label>
                                <div class="text-sm font-medium text-gray-900">
                                    {{ tempExcursionPostReleaseConfig()?.clientQaContactEmail || 'Not specified' }}
                                </div>
                            </div>
                            <div>
                                <label class="block text-xs uppercase tracking-wide text-gray-500">Client Procedure Reference</label>
                                <div class="text-sm font-medium text-gray-900">
                                    {{ tempExcursionPostReleaseConfig()?.clientProcedureRef || 'Not specified' }}
                                </div>
                            </div>
                        </div>

                        <div *ngIf="tempExcursionPostReleaseConfig()?.notes" class="mt-6">
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Process Notes</label>
                            <div class="text-sm font-medium text-gray-900 bg-gray-50 p-3 rounded border whitespace-pre-wrap">
                                {{ tempExcursionPostReleaseConfig()?.notes }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Recall Process -->
                <div *ngIf="recallProcessConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('recall')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Recall Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['recall']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['recall']" class="border-t border-gray-200">
                        <qc-recall-process-config [config]="recallProcessConfig()">
                        </qc-recall-process-config>
                    </div>
                </div>

                <!-- Returns Process -->
                <div *ngIf="returnsProcessConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('returns')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Returns Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['returns']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['returns']" class="border-t border-gray-200">
                        <qc-returns-process-config [config]="returnsProcessConfig()"> </qc-returns-process-config>
                    </div>
                </div>

                <!-- Destruction Process -->
                <div *ngIf="destructionProcessConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('destruction')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Destruction Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['destruction']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['destruction']" class="border-t border-gray-200">
                        <qc-destruction-process-config [config]="destructionProcessConfig()"> </qc-destruction-process-config>
                    </div>
                </div>

                <!-- Medical Device Release -->
                <div *ngIf="medicalDeviceReleaseConfig().length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('medicalDevice')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Medical Device Release</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['medicalDevice']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['medicalDevice']" class="border-t border-gray-200">
                        <qc-medical-device-release-config [configs]="medicalDeviceReleaseConfig()">
                        </qc-medical-device-release-config>
                    </div>
                </div>

                <!-- Mandatory Problem Reporting -->
                <div *ngIf="mandatoryProblemReportingConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('mandatoryProblem')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Mandatory Problem Reporting</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['mandatoryProblem']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['mandatoryProblem']" class="border-t border-gray-200">
                        <qc-mandatory-problem-reporting-config [config]="mandatoryProblemReportingConfig()">
                        </qc-mandatory-problem-reporting-config>
                    </div>
                </div>

                <!-- Shipping Process -->
                <div *ngIf="shippingProcessConfig()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('shipping')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Shipping Process</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['shipping']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['shipping']" class="border-t border-gray-200">
                        <qc-shipping-process-config [config]="shippingProcessConfig()"> </qc-shipping-process-config>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ProcessConfigsTabComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);

    @Input() clientRecordId!: string;
    @Input() getProductName: (productId: string) => string = () => 'N/A';
    @Input() getOrganizationName: (orgId: string) => string = () => 'N/A';
    @Input() getContactName: (contactId: string) => string = () => 'N/A';

    isLoading = signal<boolean>(false);
    dispositionConfig = signal<DispositionProcessConfigResponseDto | null>(null);
    hcLotReleaseConfigs = signal<HcLotReleaseConfigResponseDto[]>([]);
    complaintsProcessConfig = signal<ComplaintsProcessConfigResponseDto | null>(null);
    pvProcessConfig = signal<PvProcessConfigResponseDto | null>(null);
    recallProcessConfig = signal<RecallProcessConfigResponseDto | null>(null);
    tempExcursionPostReleaseConfig = signal<TempExcursionPostReleaseConfigResponseDto | null>(null);
    regulatoryDetails = signal<RegulatoryDetailsResponseDto | null>(null);
    returnsProcessConfig = signal<ReturnsProcessConfigResponseDto | null>(null);
    destructionProcessConfig = signal<DestructionProcessConfigResponseDto | null>(null);
    medicalDeviceReleaseConfig = signal<MedicalDeviceReleaseConfigResponseDto[]>([]);
    mandatoryProblemReportingConfig = signal<MandatoryProblemReportingConfigResponseDto | null>(null);
    shippingProcessConfig = signal<ShippingProcessConfigResponseDto | null>(null);
    expandedSections = signal<Record<string, boolean>>({});

    ngOnInit(): void {
        this.loadProcessConfigurations();
    }

    toggleSection(sectionId: string): void {
        const current = this.expandedSections();
        this.expandedSections.set({
            ...current,
            [sectionId]: !current[sectionId]
        });
    }

    private loadProcessConfigurations(): void {
        if (!this.clientRecordId) {
            return;
        }

        this.isLoading.set(true);

        const processConfigs$ = forkJoin({
            clientRecord: this.clientRecordsService.getClientRecord(this.clientRecordId).pipe(catchError(() => of(null))),
            dispositionConfig: this.clientRecordsService
                .getDispositionProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            hcLotReleaseConfigs: this.clientRecordsService
                .getHCLotReleaseConfigs(this.clientRecordId)
                .pipe(catchError(() => of([]))),
            complaintsProcessConfig: this.clientRecordsService
                .getComplaintsProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            pvProcessConfig: this.clientRecordsService
                .getPVProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            recallProcessConfig: this.clientRecordsService
                .getRecallProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            tempExcursionPostReleaseConfig: this.clientRecordsService
                .getTempExcursionPostReleaseConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            returnsProcessConfig: this.clientRecordsService
                .getReturnsProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            destructionProcessConfig: this.clientRecordsService
                .getDestructionProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            medicalDeviceReleaseConfig: this.clientRecordsService
                .getMedicalDeviceReleaseConfig(this.clientRecordId)
                .pipe(catchError(() => of([]))),
            mandatoryProblemReportingConfig: this.clientRecordsService
                .getMandatoryProblemReportingConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            shippingProcessConfigs: this.clientRecordsService
                .getShippingProcessConfigs(this.clientRecordId)
                .pipe(catchError(() => of([]))),
        });

        processConfigs$.subscribe({
            next: (configs: {
                clientRecord: any;
                dispositionConfig: DispositionProcessConfigResponseDto | null;
                hcLotReleaseConfigs: HcLotReleaseConfigResponseDto[];
                complaintsProcessConfig: ComplaintsProcessConfigResponseDto | null;
                pvProcessConfig: PvProcessConfigResponseDto | null;
                recallProcessConfig: RecallProcessConfigResponseDto | null;
                tempExcursionPostReleaseConfig: TempExcursionPostReleaseConfigResponseDto | null;
                returnsProcessConfig: ReturnsProcessConfigResponseDto | null;
                destructionProcessConfig: DestructionProcessConfigResponseDto | null;
                medicalDeviceReleaseConfig: MedicalDeviceReleaseConfigResponseDto[];
                mandatoryProblemReportingConfig: MandatoryProblemReportingConfigResponseDto | null;
                shippingProcessConfigs: ShippingProcessConfigResponseDto[];
            }) => {
                const regDetails = configs.clientRecord?.regulatoryDetails;
                this.regulatoryDetails.set(Array.isArray(regDetails) && regDetails.length > 0 ? regDetails[0] : null);
                this.dispositionConfig.set(configs.dispositionConfig);
                this.hcLotReleaseConfigs.set(configs.hcLotReleaseConfigs);
                this.complaintsProcessConfig.set(configs.complaintsProcessConfig);
                this.pvProcessConfig.set(configs.pvProcessConfig);
                this.recallProcessConfig.set(configs.recallProcessConfig);
                this.tempExcursionPostReleaseConfig.set(configs.tempExcursionPostReleaseConfig);
                this.returnsProcessConfig.set(configs.returnsProcessConfig);
                this.destructionProcessConfig.set(configs.destructionProcessConfig);
                this.medicalDeviceReleaseConfig.set(configs.medicalDeviceReleaseConfig);
                this.mandatoryProblemReportingConfig.set(configs.mandatoryProblemReportingConfig);
                this.shippingProcessConfig.set(configs.shippingProcessConfigs[0] || null);
                this.isLoading.set(false);
            },
            error: () => {
                this.isLoading.set(false);
            },
        });
    }
}
