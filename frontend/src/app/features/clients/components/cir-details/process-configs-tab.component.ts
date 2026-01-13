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

            <div *ngIf="!isLoading()">
                <div *ngIf="regulatoryDetails()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc mb-6">
                    <div class="p-6 border-b border-gray-200">
                        <h3 class="text-xl font-semibold text-gray-800">Regulatory Details</h3>
                    </div>
                    <div class="p-6">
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

                <qc-disposition-process-config [config]="dispositionConfig()"> </qc-disposition-process-config>

                <div *ngFor="let config of hcLotReleaseConfigs()">
                    <qc-hc-lot-release-config [config]="config" [getProductName]="getProductName">
                    </qc-hc-lot-release-config>
                </div>

                <qc-complaints-process-config [config]="complaintsProcessConfig()"> </qc-complaints-process-config>

                <qc-pv-process-config [config]="pvProcessConfig()" [getOrganizationName]="getOrganizationName">
                </qc-pv-process-config>

                <qc-recall-process-config [config]="recallProcessConfig()" [getContactName]="getContactName">
                </qc-recall-process-config>

                <qc-returns-process-config [config]="returnsProcessConfig()"> </qc-returns-process-config>

                <qc-destruction-process-config [config]="destructionProcessConfig()"> </qc-destruction-process-config>

                <qc-medical-device-release-config [config]="medicalDeviceReleaseConfig()">
                </qc-medical-device-release-config>

                <qc-mandatory-problem-reporting-config [config]="mandatoryProblemReportingConfig()">
                </qc-mandatory-problem-reporting-config>

                <qc-shipping-process-config [config]="shippingProcessConfig()"> </qc-shipping-process-config>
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
    regulatoryDetails = signal<RegulatoryDetailsResponseDto | null>(null);
    returnsProcessConfig = signal<ReturnsProcessConfigResponseDto | null>(null);
    destructionProcessConfig = signal<DestructionProcessConfigResponseDto | null>(null);
    medicalDeviceReleaseConfig = signal<MedicalDeviceReleaseConfigResponseDto | null>(null);
    mandatoryProblemReportingConfig = signal<MandatoryProblemReportingConfigResponseDto | null>(null);
    shippingProcessConfig = signal<ShippingProcessConfigResponseDto | null>(null);

    ngOnInit(): void {
        this.loadProcessConfigurations();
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
            returnsProcessConfig: this.clientRecordsService
                .getReturnsProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            destructionProcessConfig: this.clientRecordsService
                .getDestructionProcessConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
            medicalDeviceReleaseConfig: this.clientRecordsService
                .getMedicalDeviceReleaseConfig(this.clientRecordId)
                .pipe(catchError(() => of(null))),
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
                returnsProcessConfig: ReturnsProcessConfigResponseDto | null;
                destructionProcessConfig: DestructionProcessConfigResponseDto | null;
                medicalDeviceReleaseConfig: MedicalDeviceReleaseConfigResponseDto | null;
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
