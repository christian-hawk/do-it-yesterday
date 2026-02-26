import { Component, Input, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { WarehouseDetailsResponseDto, WarehouseProductManagementResponseDto, ReturnsProcessConfigResponseDto, DestructionProcessConfigResponseDto, ShippingProcessConfigResponseDto, OrganizationResponseDto, ContactWithRoleResponseDto } from '@qc/shared';
import { forkJoin } from 'rxjs';
import { ReturnsProcessConfigComponent } from './returns-process-config.component';
import { DestructionProcessConfigComponent } from './destruction-process-config.component';

@Component({
    selector: 'app-warehouse-tab',
    standalone: true,
    imports: [CommonModule, ReturnsProcessConfigComponent, DestructionProcessConfigComponent],
    template: `
        <div class="warehouse-tab space-y-6">
            <div *ngIf="loading()" class="flex justify-center p-4">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>

            <div *ngIf="!loading()" class="space-y-6">
                <!-- 3PL / Distributor Organizations (not linked to a warehouse) -->
                <div *ngIf="unlinkedOrganizations().length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('unlinkedOrganizations')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">3PL / Distributor Organizations</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['unlinkedOrganizations']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['unlinkedOrganizations']" class="divide-y divide-gray-200 border-t border-gray-200">
                        <div *ngFor="let org of unlinkedOrganizations()" class="p-6">
                            <ng-container *ngTemplateOutlet="organizationDetail; context: { $implicit: org }"></ng-container>
                        </div>
                    </div>
                </div>

                <!-- Warehouse Details Section - Collapsible -->
                <div *ngIf="warehouseDetails().length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('warehouseDetails')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Warehouse Details</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['warehouseDetails']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['warehouseDetails']" class="p-6 border-t border-gray-200">
                        <div class="grid grid-cols-1 gap-6">
                            <div
                                *ngFor="let warehouse of warehouseDetails()"
                                class="border border-gray-200 rounded-lg p-4"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">
                                            Warehouse Name
                                        </label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">
                                            {{ warehouse.warehouseName || 'N/A' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Address</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">
                                            {{ warehouse.warehouseAddress || 'N/A' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Website</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">
                                            {{ warehouse.warehouseWebsite || 'N/A' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">
                                            Temperature Range
                                        </label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">
                                            {{ warehouse.temperatureRange || 'N/A' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">
                                            Temperature Controlled
                                        </label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.temperatureControlled) }}</p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">GMP Certified</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.gmpCertified) }}</p>
                                    </div>
                                    <div *ngIf="warehouse.gmpCertificationNumber">
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">
                                            GMP Certification Number
                                        </label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ warehouse.gmpCertificationNumber }}</p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">GDP Certified</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.gdpCertified) }}</p>
                                    </div>
                                    <div *ngIf="warehouse.gdpCertificationNumber">
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">
                                            GDP Certification Number
                                        </label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ warehouse.gdpCertificationNumber }}</p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">
                                            Is Warehouse on Client/Importer DEL Annex
                                        </label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.clientImporterDelAnnex) }}</p>
                                    </div>
                                </div>

                                <!-- Linked Organization (3PL/Distributor) -->
                                <div *ngIf="getOrganizationForWarehouse(warehouse) as org" class="mt-6 border-t border-gray-200 pt-4">
                                    <h4 class="text-base font-semibold text-gray-900 mb-3">Organization (3PL / Distributor)</h4>
                                    <div class="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                        <ng-container *ngTemplateOutlet="organizationDetail; context: { $implicit: org }"></ng-container>
                                    </div>
                                </div>

                                <div class="mt-6 border-t border-gray-200 pt-4">
                                    <h4 class="text-base font-semibold text-gray-900 mb-3">Quality Management</h4>

                                    <div class="flex items-center gap-6">
                                        <label class="text-sm font-medium text-gray-700">Quality Management System (QMS)?</label>
                                        <div class="flex items-center gap-1">
                                            <span class="text-lg">{{ warehouse.hasOwnQms ? '☒' : '☐' }}</span>
                                            <span class="text-sm text-gray-900">3PL Manages own QMS</span>
                                        </div>
                                        <div class="flex items-center gap-1">
                                            <span class="text-lg">{{ warehouse.usesQncQms ? '☒' : '☐' }}</span>
                                            <span class="text-sm text-gray-900">3PL uses Q&C QMS</span>
                                        </div>
                                    </div>
                                </div>

                                <div class="mt-6 border-t border-gray-200 pt-4">
                                    <h4 class="text-base font-semibold text-gray-900 mb-3">Temperature Monitoring</h4>

                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Monitoring Vendor</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">
                                                {{ warehouse.tempMonitoringVendor || 'N/A' }}
                                            </p>
                                        </div>
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Report Frequency</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">
                                                {{ warehouse.tempMonitoringReportFrequency || 'N/A' }}
                                            </p>
                                        </div>
                                    </div>

                                    <div class="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Automated Alerts</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.tempMonitoringAutomatedAlerts) }}</p>
                                        </div>
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Client Downloads</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.tempMonitoringClientDownloads) }}</p>
                                        </div>
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Self Inspection</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">{{ getYesNo(warehouse.tempMonitoringSelfInspection) }}</p>
                                        </div>
                                    </div>

                                    <div class="mt-4">
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Reports provided</label>
                                        <div class="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2">
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.tempMonitoringAutomatedAlerts" disabled />
                                                <span class="text-sm font-medium text-gray-900">Automated reports with alerts & alarms emailed</span>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.tempMonitoringClientDownloads" disabled />
                                                <span class="text-sm font-medium text-gray-900">Client downloads and sends</span>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.tempMonitoringSelfInspection" disabled />
                                                <span class="text-sm font-medium text-gray-900">Reviewed during Self Inspection</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>


                                <div class="mt-6 border-t border-gray-200 pt-4">
                                    <h4 class="text-base font-semibold text-gray-900 mb-3">Facility Management</h4>

                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Sanitation Performed By</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">
                                                {{ warehouse.sanitationPerformedBy || 'N/A' }}
                                            </p>
                                        </div>
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">
                                                Sanitation Inspection Frequency
                                            </label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">
                                                {{ warehouse.sanitationSelfInspectionFreq || 'N/A' }}
                                            </p>
                                        </div>
                                       
                                    </div>

                                    <div class="mt-4">
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Sanitation - Reports provided</label>
                                        <div class="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.sanitationClientDownloads" disabled />
                                                <span class="text-sm font-medium text-gray-900">Client downloads and sends</span>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.sanitationSelfInspection" disabled />
                                                <span class="text-sm font-medium text-gray-900">Reviewed during Self Inspection</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">Pest Control Vendor</label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">
                                                {{ warehouse.pestControlVendor || 'N/A' }}
                                            </p>
                                        </div>
                                        <div>
                                            <label class="block text-xs uppercase tracking-wide text-gray-500">
                                                Pest Control Inspection Frequency
                                            </label>
                                            <p class="mt-1 text-sm font-medium text-gray-900">
                                                {{ warehouse.pestControlSelfInspectionFreq || 'N/A' }}
                                            </p>
                                        </div>
                                    </div>


                                    <div class="mt-4">
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Pest Control - Reports provided</label>
                                        <div class="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2">
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.pestControlAutomatedAlerts" disabled />
                                                <span class="text-sm font-medium text-gray-900">Automated reports with alerts & alarms emailed</span>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.pestControlClientDownloads" disabled />
                                                <span class="text-sm font-medium text-gray-900">Client downloads and sends</span>
                                            </div>
                                            <div class="flex items-center gap-2">
                                                <input type="checkbox" class="mt-0.5" [checked]="warehouse.pestControlSelfInspection" disabled />
                                                <span class="text-sm font-medium text-gray-900">Reviewed during Self Inspection</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div *ngIf="warehouse.specialHandlingRequirements" class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Special Handling Requirements</label>
                                    <p class="mt-1 text-sm font-medium text-gray-900 whitespace-pre-wrap">{{ warehouse.specialHandlingRequirements }}</p>
                                </div>

                                <div class="mt-6 border-t border-gray-200 pt-4">
                                    <h4 class="text-base font-semibold text-gray-900 mb-2">Contacts</h4>
                                    <div *ngIf="warehouse.contacts && warehouse.contacts.length > 0" class="space-y-2">
                                        <div *ngFor="let contact of warehouse.contacts" class="border border-gray-200 rounded p-3 bg-gray-50">
                                            <div class="font-medium text-gray-900">{{ contact.fullName || 'Unknown Contact' }}</div>
                                            <div *ngIf="contact.positionTitle" class="text-sm text-gray-600">{{ contact.positionTitle }}</div>
                                            <div *ngIf="contact.email" class="text-sm text-gray-600">{{ contact.email }}</div>
                                            <div *ngIf="contact.phone" class="text-sm text-gray-600">{{ contact.phone }}</div>
                                            <div *ngIf="contact.roleDescription" class="text-sm text-blue-600">{{ contact.roleDescription }}</div>
                                            <div *ngIf="contact.context" class="text-sm opacity-50">{{ contact.context }}</div>
                                        </div>
                                    </div>
                                    <div *ngIf="!warehouse.contacts || warehouse.contacts.length === 0" class="text-sm text-gray-500">
                                        No contacts assigned.
                                    </div>
                                </div>

                                <div class="mt-6 border-t border-gray-200 pt-4">
                                    <h4 class="text-base font-semibold text-gray-900 mb-2">Notes</h4>
                                    <p class="text-sm font-medium text-gray-900 whitespace-pre-wrap">
                                        {{ warehouse.notes || 'No notes provided.' }}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 3PL/Warehouse SOPs Section - Collapsible (Top Level) -->
                <div *ngIf="hasSOPs()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('sops')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">3PL/Warehouse SOPs</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['sops']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['sops']" class="p-6 border-t border-gray-200">
                        <div *ngFor="let warehouse of warehouseDetails()" class="mb-6 last:mb-0">
                            <h4 *ngIf="warehouseDetails().length > 1" class="text-base font-semibold text-gray-700 mb-3">
                                {{ warehouse.warehouseName }}
                            </h4>
                            <div *ngIf="warehouse.sops && warehouse.sops.length > 0" class="space-y-2">
                                <div class="overflow-x-auto">
                                    <table class="min-w-full divide-y divide-gray-200">
                                        <thead class="bg-gray-50">
                                            <tr>
                                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Context</th>
                                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SOP Number</th>
                                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Revision</th>
                                                <th class="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Q&C SOP</th>
                                            </tr>
                                        </thead>
                                        <tbody class="bg-white divide-y divide-gray-200">
                                            <tr *ngFor="let sop of warehouse.sops">
                                                <td class="px-4 py-3 text-sm text-gray-900">{{ sop.context || '-' }}</td>
                                                <td class="px-4 py-3 text-sm font-medium text-gray-900">{{ sop.sopNumber || '-' }}</td>
                                                <td class="px-4 py-3 text-sm text-gray-900">{{ sop.sopTitle || '-' }}</td>
                                                <td class="px-4 py-3 text-sm text-gray-900">{{ sop.sopRevision || '-' }}</td>
                                                <td class="px-4 py-3 text-sm text-gray-900">{{ getYesNo(!!sop.qncSop) }}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div *ngIf="!warehouse.sops || warehouse.sops.length === 0" class="text-sm text-gray-500">
                                No SOPs assigned to this warehouse.
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Shipping Processes Section - Collapsible (Top Level) -->
                <div *ngIf="hasShippingProcesses()" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('shipping')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Shipping Processes</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['shipping']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['shipping']" class="p-6 border-t border-gray-200">
                        <div *ngFor="let warehouse of warehouseDetails()" class="mb-6 last:mb-0">
                            <h4 *ngIf="warehouseDetails().length > 1" class="text-base font-semibold text-gray-700 mb-3">
                                {{ warehouse.warehouseName }}
                            </h4>

                            <!-- Inbound Shipping -->
                            <div class="mb-4">
                                <h5 class="text-sm font-semibold text-gray-700 mb-2">Inbound Shipping</h5>
                                <div *ngIf="getShippingProcessesForWarehouse(warehouse, 'INBOUND').length > 0" class="space-y-3">
                                    <div *ngFor="let shipping of getShippingProcessesForWarehouse(warehouse, 'INBOUND')" class="bg-gray-50 rounded p-3 border border-gray-200">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                            <div>
                                                <span class="font-medium text-gray-500">Temp Controlled:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.controlledTempShippingUsed) }}</span>
                                            </div>
                                            <div *ngIf="shipping.controlledTempShippingUsed">
                                                <span class="font-medium text-gray-500">Container Type:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.containerOrVehicleType || 'N/A' }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Data Loggers Used:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.tempDataLoggersUsed) }}</span>
                                            </div>
                                            <div *ngIf="shipping.tempDataLoggersUsed">
                                                <span class="font-medium text-gray-500">Logger Type:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.loggerType || 'N/A' }}</span>
                                            </div>
                                            <div *ngIf="shipping.tempDataLoggersUsed">
                                                <span class="font-medium text-gray-500">Logger Location:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.loggerLocation || 'N/A' }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Heated Service Required:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.heatedServiceRequired) }}</span>
                                            </div>
                                            <div *ngIf="shipping.heatedServiceRequired">
                                                <span class="font-medium text-gray-500">Heated Service Date Range:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.heatedServiceDateRange || 'N/A' }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Protect from Freezing:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.protectFromFreezingRequired) }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Provider:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.transportationProviderName || 'N/A' }}</span>
                                            </div>
                                        </div>
                                        <div *ngIf="shipping.notes" class="mt-2 text-sm">
                                            <span class="font-medium text-gray-500">Notes:</span>
                                            <span class="ml-2 text-gray-900">{{ shipping.notes }}</span>
                                        </div>
                                    </div>
                                </div>
                                <div *ngIf="getShippingProcessesForWarehouse(warehouse, 'INBOUND').length === 0" class="text-sm text-gray-500 italic">
                                    No inbound shipping processes configured.
                                </div>
                            </div>

                            <!-- Outbound Shipping -->
                            <div>
                                <h5 class="text-sm font-semibold text-gray-700 mb-2">Outbound Shipping</h5>
                                <div *ngIf="getShippingProcessesForWarehouse(warehouse, 'OUTBOUND').length > 0" class="space-y-3">
                                    <div *ngFor="let shipping of getShippingProcessesForWarehouse(warehouse, 'OUTBOUND')" class="bg-gray-50 rounded p-3 border border-gray-200">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                            <div>
                                                <span class="font-medium text-gray-500">Temp Controlled:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.controlledTempShippingUsed) }}</span>
                                            </div>
                                            <div *ngIf="shipping.controlledTempShippingUsed">
                                                <span class="font-medium text-gray-500">Container Type:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.containerOrVehicleType || 'N/A' }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Heated Service Required:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.heatedServiceRequired) }}</span>
                                            </div>
                                            <div *ngIf="shipping.heatedServiceRequired">
                                                <span class="font-medium text-gray-500">Heated Service Date Range:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.heatedServiceDateRange || 'N/A' }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Protect from Freezing:</span>
                                                <span class="ml-2 text-gray-900">{{ getYesNo(shipping.protectFromFreezingRequired) }}</span>
                                            </div>
                                            <div>
                                                <span class="font-medium text-gray-500">Provider:</span>
                                                <span class="ml-2 text-gray-900">{{ shipping.transportationProviderName || 'N/A' }}</span>
                                            </div>
                                        </div>
                                        <div *ngIf="shipping.notes" class="mt-2 text-sm">
                                            <span class="font-medium text-gray-500">Comments:</span>
                                            <span class="ml-2 text-gray-900">{{ shipping.notes }}</span>
                                        </div>
                                    </div>
                                </div>
                                <div *ngIf="getShippingProcessesForWarehouse(warehouse, 'OUTBOUND').length === 0" class="text-sm text-gray-500 italic">
                                    No outbound shipping processes configured.
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Warehouse Product Management Section - Collapsible -->
                <div *ngIf="warehouseProductManagement().length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                    <button
                        (click)="toggleSection('productManagement')"
                        class="w-full p-4 flex justify-between items-center bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                        <h3 class="text-lg font-semibold text-gray-800">Warehouse Product Management</h3>
                        <span class="material-symbols-outlined text-gray-600 transition-transform" [class.rotate-180]="expandedSections()['productManagement']">
                            expand_more
                        </span>
                    </button>
                    <div *ngIf="expandedSections()['productManagement']" class="p-6 border-t border-gray-200">
                        <div class="space-y-6">
                            <div *ngFor="let management of warehouseProductManagement()" class="border rounded-lg p-4">
                                <div class="grid grid-cols-2 gap-4">
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">How is the product status controlled?</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">
                                            {{ management.statusControlPrimary || 'N/A' }}
                                        </p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">WMS System Name</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ management.wmsSystemName || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">Placard Control Reference</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ management.placardControlRef || 'N/A' }}</p>
                                    </div>
                                    <div>
                                        <label class="block text-xs uppercase tracking-wide text-gray-500">How is the Product unit tracked?</label>
                                        <p class="mt-1 text-sm font-medium text-gray-900">{{ management.productTrackingUnit || 'N/A' }}</p>
                                    </div>
                                </div>

                                <div class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Storage Capabilities</label>
                                    <div class="mt-2 grid grid-cols-2 gap-2">
                                        <div *ngIf="management.storageAmbient15_30C" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="text-sm font-medium text-gray-900">Ambient 15-30°C</span>
                                        </div>
                                        <div *ngIf="management.storageAmbient15_25C" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="text-sm font-medium text-gray-900">Ambient 15-25°C</span>
                                        </div>
                                        <div *ngIf="management.storageColdChain2_8C" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="text-sm font-medium text-gray-900">Cold Chain 2-8°C</span>
                                        </div>
                                        <div *ngIf="management.storageAerosolCage" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="text-sm font-medium text-gray-900">Aerosol Cage</span>
                                        </div>
                                        <div *ngIf="management.storageControlledDrugCage" class="flex items-center">
                                            <span class="text-green-600 mr-2">✓</span>
                                            <span class="text-sm font-medium text-gray-900">Controlled Drug Cage</span>
                                        </div>
                                    </div>
                                </div>

                                <div class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Is a WMS Screenshot Required on Receipt?</label>
                                    <div class="mt-2 space-y-1">
                                        <div class="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                class="mt-0.5"
                                                [checked]="management.wmsScreenshotOnReceipt === true"
                                                disabled
                                            />
                                            <div class="text-sm font-medium text-gray-900">Yes</div>
                                        </div>
                                        <div class="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                class="mt-0.5"
                                                [checked]="management.wmsScreenshotOnReceipt === false"
                                                disabled
                                            />
                                            <div class="text-sm font-medium text-gray-900">No</div>
                                        </div>
                                    </div>
                                </div>

                                <div class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Is a WMS Screenshot Required at Time of Disposition?</label>
                                    <div class="mt-2 space-y-1">
                                        <div class="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                class="mt-0.5"
                                                [checked]="management.wmsScreenshotOnDisposition === true"
                                                disabled
                                            />
                                            <div class="text-sm font-medium text-gray-900">Yes</div>
                                        </div>
                                        <div class="flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                class="mt-0.5"
                                                [checked]="management.wmsScreenshotOnDisposition === false"
                                                disabled
                                            />
                                            <div class="text-sm font-medium text-gray-900">No</div>
                                        </div>
                                    </div>
                                </div>

                                <div *ngIf="management.newProductSetupProcess" class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">New Product Setup Process</label>
                                    <p class="mt-1 text-sm font-medium text-gray-900">{{ management.newProductSetupProcess }}</p>
                                </div>

                                <div *ngIf="management.storageOtherDesc" class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Other Storage Description</label>
                                    <p class="mt-1 text-sm font-medium text-gray-900">{{ management.storageOtherDesc }}</p>
                                </div>

                                <div *ngIf="management.notes" class="mt-4">
                                    <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                                    <p class="mt-1 text-sm font-medium text-gray-900 whitespace-pre-wrap">{{ management.notes }}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Returns Process Section - Collapsible -->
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

                <!-- Destruction Process Section - Collapsible -->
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

                <div
                    *ngIf="warehouseDetails().length === 0 && warehouseProductManagement().length === 0 && !returnsProcessConfig() && !destructionProcessConfig() && unlinkedOrganizations().length === 0"
                    class="text-center py-8"
                >
                    <p class="text-gray-500">No warehouse information available</p>
                </div>
            </div>
        </div>

        <ng-template #organizationDetail let-org>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2">
                    <div class="flex items-start justify-between mb-4">
                        <div>
                            <h4 class="text-lg font-medium text-gray-900">{{ org.organizationName }}</h4>
                            <span class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800 mt-1">
                                {{ org.organizationType }}
                            </span>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Address</label>
                            <div class="text-sm font-medium text-gray-900">{{ org.address || 'Not specified' }}</div>
                        </div>
                    </div>

                    <div class="space-y-3">
                        <div>
                            <label class="block text-xs uppercase tracking-wide text-gray-500">Licensing Information</label>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div class="border border-gray-200 rounded-lg p-3">
                                    <div class="flex items-start gap-2">
                                        <input type="checkbox" class="mt-0.5" [checked]="org.hasDel" disabled />
                                        <div class="min-w-0">
                                            <div class="text-xs uppercase tracking-wide text-gray-500">DEL Number</div>
                                            <div *ngIf="org.hasDel" class="text-sm font-medium text-gray-900 font-mono">
                                                {{ org.delNumber || 'Not specified' }}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="border border-gray-200 rounded-lg p-3">
                                    <div class="flex items-start gap-2">
                                        <input type="checkbox" class="mt-0.5" [checked]="org.hasNhpSiteLicence" disabled />
                                        <div class="min-w-0">
                                            <div class="text-xs uppercase tracking-wide text-gray-500">NHP Site Licence</div>
                                            <div *ngIf="org.hasNhpSiteLicence" class="text-sm font-medium text-gray-900 font-mono">
                                                {{ org.nhpSiteLicence || 'Not specified' }}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="border border-gray-200 rounded-lg p-3">
                                    <div class="flex items-start gap-2">
                                        <input type="checkbox" class="mt-0.5" [checked]="org.hasMdel" disabled />
                                        <div class="min-w-0">
                                            <div class="text-xs uppercase tracking-wide text-gray-500">MDEL Number</div>
                                            <div *ngIf="org.hasMdel" class="text-sm font-medium text-gray-900 font-mono">
                                                {{ org.mdelNumber || 'Not specified' }}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div class="border border-gray-200 rounded-lg p-3">
                                    <div class="flex items-start gap-2">
                                        <input type="checkbox" class="mt-0.5" [checked]="org.hasDealersLicence" disabled />
                                        <div class="min-w-0">
                                            <div class="text-xs uppercase tracking-wide text-gray-500">Dealer's Licence</div>
                                            <div *ngIf="org.hasDealersLicence" class="text-sm font-medium text-gray-900 font-mono">
                                                {{ org.dealersLicence || 'Not specified' }}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div *ngIf="!org.hasDel && !org.hasNhpSiteLicence && !org.hasMdel && !org.hasDealersLicence" class="text-gray-500">
                                No licensing information available
                            </div>
                        </div>

                        <div class="border border-gray-200 rounded-lg p-3 md:col-span-2">
                            <div class="text-xs uppercase tracking-wide text-gray-500">Quality Agreement</div>
                            <div class="text-sm font-medium text-gray-900">
                                {{ org.qualityAgreement || 'Not specified' }}
                            </div>
                        </div>
                    </div>
                </div>

                <div class="lg:col-span-1">
                    <div class="bg-gray-50 rounded-lg p-4">
                        <h5 class="font-medium text-gray-900 mb-3">Key Contacts</h5>
                        <div class="space-y-2">
                            <div *ngFor="let contact of getOrganizationContacts(org.id)">
                                <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                <div class="text-gray-600">{{ contact.positionTitle || '-' }}</div>
                                <div *ngIf="contact.roleDescription" class="text-blue-600 text-xs">
                                    {{ contact.roleDescription }}
                                </div>
                                <div *ngIf="contact.context" class="text-gray-500 text-xs">
                                    {{ contact.context }}
                                </div>
                                <div class="text-gray-500">{{ contact.email || '-' }}</div>
                            </div>
                            <div *ngIf="getOrganizationContacts(org.id).length === 0" class="text-gray-500">
                                No contacts assigned
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div *ngIf="org.notes" class="mt-4 pt-4 border-t border-gray-200">
                <label class="block text-xs uppercase tracking-wide text-gray-500">Notes</label>
                <div class="text-sm font-medium text-gray-900 whitespace-pre-wrap">{{ org.notes }}</div>
            </div>
        </ng-template>
    `,
})
export class WarehouseTabComponent implements OnInit {
    @Input() clientRecordId!: string;

    private clientRecordsService = inject(ClientRecordsService);

    loading = signal(false);
    warehouseDetails = signal<WarehouseDetailsResponseDto[]>([]);
    warehouseProductManagement = signal<WarehouseProductManagementResponseDto[]>([]);
    returnsProcessConfig = signal<ReturnsProcessConfigResponseDto | null>(null);
    destructionProcessConfig = signal<DestructionProcessConfigResponseDto | null>(null);
    expandedSections = signal<Record<string, boolean>>({});
    threePlOrganizations = signal<OrganizationResponseDto[]>([]);
    organizationContactsMap = signal<Map<string, ContactWithRoleResponseDto[]>>(new Map());
    unlinkedOrganizations = signal<OrganizationResponseDto[]>([]);
    organizationsByWarehouseId = signal<Map<string, OrganizationResponseDto>>(new Map());

    ngOnInit() {
        this.loadWarehouseData();
    }

    toggleSection(sectionId: string): void {
        const current = this.expandedSections();
        this.expandedSections.set({
            ...current,
            [sectionId]: !current[sectionId]
        });
    }

    getYesNo(value: any): string {
        return value ? 'Yes' : 'No';
    }

    hasSOPs(): boolean {
        return this.warehouseDetails().some(w => w.sops && w.sops.length > 0);
    }

    hasShippingProcesses(): boolean {
        return this.warehouseDetails().some(w =>
            w.shippingProcessConfigs && Array.isArray(w.shippingProcessConfigs) && w.shippingProcessConfigs.length > 0
        );
    }

    loadWarehouseData() {
        this.loading.set(true);

        forkJoin({
            details: this.clientRecordsService.getWarehouseDetails(this.clientRecordId),
            management: this.clientRecordsService.getWarehouseProductManagement(this.clientRecordId),
            returnsConfig: this.clientRecordsService.getReturnsProcessConfig(this.clientRecordId),
            destructionConfig: this.clientRecordsService.getDestructionProcessConfig(this.clientRecordId),
            organizations: this.clientRecordsService.getOrganizationsForClient(this.clientRecordId),
        }).subscribe({
            next: (data) => {
                const warehouseDetailsList = Array.isArray(data.details) ? data.details : [];
                this.warehouseDetails.set(warehouseDetailsList);

                if (!Array.isArray(data.management)) {
                    this.warehouseProductManagement.set([]);
                } else {
                    this.warehouseProductManagement.set(data.management);
                }

                this.returnsProcessConfig.set(data.returnsConfig);
                this.destructionProcessConfig.set(data.destructionConfig);

                this.processOrganizations(
                    Array.isArray(data.organizations) ? data.organizations : [],
                    warehouseDetailsList,
                );

                this.loading.set(false);
            },
            error: (error) => {
                console.error('Error loading warehouse data:', error);
                this.loading.set(false);
            },
        });
    }

    private processOrganizations(
        allOrganizations: OrganizationResponseDto[],
        warehouseDetailsList: WarehouseDetailsResponseDto[],
    ): void {
        const threePlAndDistributor = allOrganizations.filter(
            (org) => org.organizationType === 'THREE_PL' || org.organizationType === 'DISTRIBUTOR',
        );
        this.threePlOrganizations.set(threePlAndDistributor);

        const contactsMap = new Map<string, ContactWithRoleResponseDto[]>();
        const orgLookup = new Map<string, OrganizationResponseDto>();
        for (const org of threePlAndDistributor) {
            contactsMap.set(org.id, org.contacts && Array.isArray(org.contacts) ? org.contacts : []);
            orgLookup.set(org.id, org);
        }
        this.organizationContactsMap.set(contactsMap);
        this.organizationsByWarehouseId.set(orgLookup);

        const linkedOrganizationIds = new Set(
            warehouseDetailsList
                .filter((wh) => wh.organizationId)
                .map((wh) => wh.organizationId),
        );
        this.unlinkedOrganizations.set(
            threePlAndDistributor.filter((org) => !linkedOrganizationIds.has(org.id)),
        );
    }

    getOrganizationForWarehouse(warehouse: WarehouseDetailsResponseDto): OrganizationResponseDto | null {
        if (!warehouse.organizationId) return null;
        return this.organizationsByWarehouseId().get(warehouse.organizationId) ?? null;
    }

    getOrganizationContacts(organizationId: string): ContactWithRoleResponseDto[] {
        return this.organizationContactsMap().get(organizationId) ?? [];
    }

    getShippingProcessesForWarehouse(warehouse: WarehouseDetailsResponseDto, direction: string): ShippingProcessConfigResponseDto[] {
        if (!warehouse.shippingProcessConfigs || !Array.isArray(warehouse.shippingProcessConfigs)) {
            return [];
        }
        return warehouse.shippingProcessConfigs.filter(
            config => config.direction?.toUpperCase() === direction.toUpperCase()
        );
    }
}
