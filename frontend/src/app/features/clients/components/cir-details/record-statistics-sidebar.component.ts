import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Statistics {
    products: number;
    organizations: number;
    contacts: number;
    sops: number;
    processConfigs: {
        total: number;
        disposition: number;
        hcLotRelease: number;
        complaints: number;
        pharmacovigilance: number;
        recall: number;
        temperatureExcursion: number;
        returns: number;
        destruction: number;
        warehouseDetails: number;
    };
}

@Component({
    selector: 'qc-record-statistics-sidebar',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-6">
            <h3 class="text-xl font-bold mb-4">Record Statistics</h3>
            
            <div *ngIf="isLoading" class="flex justify-center py-4">
                <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-lime-500"></div>
            </div>
            
            <div *ngIf="!isLoading" class="space-y-4">
                <div class="flex justify-between">
                    <span class="text-sm text-gray-600">Products</span>
                    <span class="text-sm font-medium text-gray-900">{{ statistics.products }}</span>
                </div>
                <div class="flex justify-between">
                    <span class="text-sm text-gray-600">Organizations</span>
                    <span class="text-sm font-medium text-gray-900">{{ statistics.organizations }}</span>
                </div>
                <div class="flex justify-between">
                    <span class="text-sm text-gray-600">Contacts</span>
                    <span class="text-sm font-medium text-gray-900">{{ statistics.contacts }}</span>
                </div>
                <div class="flex justify-between">
                    <span class="text-sm text-gray-600">SOPs</span>
                    <span class="text-sm font-medium text-gray-900">{{ statistics.sops }}</span>
                </div>
                
                <div class="border-t border-gray-200 pt-3">
                    <div class="flex justify-between mb-2">
                        <span class="text-sm font-medium text-gray-700">Process Configurations</span>
                        <span class="text-sm font-medium text-gray-900">{{ statistics.processConfigs.total }}</span>
                    </div>
                    <div class="space-y-1 text-xs text-gray-500">
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.disposition > 0">
                            <span>Disposition Process</span>
                            <span>{{ statistics.processConfigs.disposition }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.hcLotRelease > 0">
                            <span>HC Lot Release</span>
                            <span>{{ statistics.processConfigs.hcLotRelease }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.complaints > 0">
                            <span>Complaints Process</span>
                            <span>{{ statistics.processConfigs.complaints }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.pharmacovigilance > 0">
                            <span>Pharmacovigilance</span>
                            <span>{{ statistics.processConfigs.pharmacovigilance }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.recall > 0">
                            <span>Recall Process</span>
                            <span>{{ statistics.processConfigs.recall }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.temperatureExcursion > 0">
                            <span>Temperature Excursion</span>
                            <span>{{ statistics.processConfigs.temperatureExcursion }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.returns > 0">
                            <span>Returns Process</span>
                            <span>{{ statistics.processConfigs.returns }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.destruction > 0">
                            <span>Destruction Process</span>
                            <span>{{ statistics.processConfigs.destruction }}</span>
                        </div>
                        <div class="flex justify-between" *ngIf="statistics.processConfigs.warehouseDetails > 0">
                            <span>Warehouse Details</span>
                            <span>{{ statistics.processConfigs.warehouseDetails }}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `
})
export class RecordStatisticsSidebarComponent {
    @Input() statistics: Statistics = {
        products: 0,
        organizations: 0,
        contacts: 0,
        sops: 0,
        processConfigs: {
            total: 0,
            disposition: 0,
            hcLotRelease: 0,
            complaints: 0,
            pharmacovigilance: 0,
            recall: 0,
            temperatureExcursion: 0,
            returns: 0,
            destruction: 0,
            warehouseDetails: 0,
        }
    };
    @Input() isLoading: boolean = false;
} 