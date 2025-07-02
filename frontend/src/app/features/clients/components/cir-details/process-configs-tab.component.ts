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
    ReturnsProcessConfigResponseDto,
    DestructionProcessConfigResponseDto,
    MedicalDeviceReleaseConfigResponseDto,
    MandatoryProblemReportingConfigResponseDto,
    ShippingProcessConfigResponseDto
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
        ShippingProcessConfigComponent
    ],
    template: `
        <div class="space-y-6">
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
                <span class="ml-2 text-gray-600">Loading process configurations...</span>
            </div>

            <div *ngIf="!isLoading()">
                <qc-disposition-process-config 
                    [config]="dispositionConfig()">
                </qc-disposition-process-config>

                <div *ngFor="let config of hcLotReleaseConfigs()">
                    <qc-hc-lot-release-config 
                        [config]="config"
                        [getProductName]="getProductName">
                    </qc-hc-lot-release-config>
                </div>

                <qc-complaints-process-config
                    [config]="complaintsProcessConfig()">
                </qc-complaints-process-config>

                <qc-pv-process-config
                    [config]="pvProcessConfig()"
                    [getContactName]="getContactName">
                </qc-pv-process-config>

                <qc-recall-process-config
                    [config]="recallProcessConfig()"
                    [getContactName]="getContactName">
                </qc-recall-process-config>

                <qc-returns-process-config
                    [config]="returnsProcessConfig()">
                </qc-returns-process-config>

                <qc-destruction-process-config
                    [config]="destructionProcessConfig()">
                </qc-destruction-process-config>

                <qc-medical-device-release-config
                    [config]="medicalDeviceReleaseConfig()">
                </qc-medical-device-release-config>

                <qc-mandatory-problem-reporting-config
                    [config]="mandatoryProblemReportingConfig()">
                </qc-mandatory-problem-reporting-config>

                <qc-shipping-process-config
                    [config]="shippingProcessConfig()">
                </qc-shipping-process-config>
            </div>
        </div>
    `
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
    returnsProcessConfig = signal<ReturnsProcessConfigResponseDto | null>(null);
    destructionProcessConfig = signal<DestructionProcessConfigResponseDto | null>(null);
    medicalDeviceReleaseConfig = signal<MedicalDeviceReleaseConfigResponseDto | null>(null);
    mandatoryProblemReportingConfig = signal<MandatoryProblemReportingConfigResponseDto | null>(null);
    shippingProcessConfig = signal<ShippingProcessConfigResponseDto | null>(null);

    ngOnInit(): void {
        console.log('ProcessConfigsTabComponent ngOnInit called with clientRecordId:', this.clientRecordId);
        this.loadProcessConfigurations();
    }

    private loadProcessConfigurations(): void {
        if (!this.clientRecordId) {
            console.log('No clientRecordId provided, skipping load');
            return;
        }

        console.log('Loading process configurations for clientRecordId:', this.clientRecordId);
        this.isLoading.set(true);

        const processConfigs$ = forkJoin({
            dispositionConfig: this.clientRecordsService.getDispositionProcessConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            hcLotReleaseConfigs: this.clientRecordsService.getHCLotReleaseConfigs(this.clientRecordId).pipe(
                catchError(() => of([]))
            ),
            complaintsProcessConfig: this.clientRecordsService.getComplaintsProcessConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            pvProcessConfig: this.clientRecordsService.getPVProcessConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            recallProcessConfig: this.clientRecordsService.getRecallProcessConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            returnsProcessConfig: this.clientRecordsService.getReturnsProcessConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            destructionProcessConfig: this.clientRecordsService.getDestructionProcessConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            medicalDeviceReleaseConfig: this.clientRecordsService.getMedicalDeviceReleaseConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            mandatoryProblemReportingConfig: this.clientRecordsService.getMandatoryProblemReportingConfig(this.clientRecordId).pipe(
                catchError(() => of(null))
            ),
            shippingProcessConfigs: this.clientRecordsService.getShippingProcessConfigs(this.clientRecordId).pipe(
                catchError(() => of([]))
            )
        });

        processConfigs$.subscribe({
            next: (configs: {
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
            }
        });
    }
} 