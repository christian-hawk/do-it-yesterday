import { HeaderComponent } from '@/app/shared/components';
import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ClientRecordDetails, LicensableActivity } from '@/app/shared/interfaces';
import { Button } from 'primeng/button';
import { mockClientRecordDetails, mockLicensableActivities } from '../data/mock-client-data';

@Component({
    selector: 'qc-client-information-record-detail',
    standalone: true,
    imports: [HeaderComponent, CommonModule, RouterLink, Button],
    template: `
        <qc-header [title]="getHeaderTitle()">
            <div class="flex gap-4">
                <p-button 
                    [routerLink]="['/clients/records', recordId(), 'edit']"
                >
                    Edit Record
                </p-button>
                <p-button 
                    class="opacity-50"
                    variant="outlined"
                    severity="contrast"
                    (click)="exportToPdf()"
                >
                    Export PDF
                </p-button>
            </div>
        </qc-header>

        <div class="p-10" *ngIf="clientRecord()">
            <div class="grid grid-cols-1 xl:grid-cols-3 gap-8">
                <!-- Client Information Section -->
                <div class="xl:col-span-2">
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
                        <h2 class="text-xl font-bold mb-6">Client Information</h2>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label class="block text-sm opacity-50 mb-1">Document Number</label>
                                <div class="text-sm">{{ clientRecord()!.documentNumber }}</div>
                            </div>
                            <div>
                                <label class="block text-sm opacity-50 mb-1">As of Date</label>
                                <div class="text-sm">{{ formatDate(clientRecord()!.asOfDate) }}</div>
                            </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm opacity-50 mb-1">Client Name</label>
                                <div class="text-sm">{{ clientRecord()!.clientName }}</div>
                            </div>
                            <div class="md:col-span-2">
                                <label class="block text-sm opacity-50 mb-1">Address</label>
                                <div class="text-sm">{{ clientRecord()!.clientAddress || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm opacity-50 mb-1">Website</label>
                                <div class="text-sm">
                                    <a *ngIf="clientRecord()!.clientWebsite" 
                                       [href]="'https://' + clientRecord()!.clientWebsite" 
                                       target="_blank" 
                                       class="text-lime-600 hover:text-lime-700">
                                        {{ clientRecord()!.clientWebsite }}
                                    </a>
                                    <span *ngIf="!clientRecord()!.clientWebsite">Not specified</span>
                                </div>
                            </div>
                            <div>
                                <label class="block text-sm opacity-50 mb-1">Quality Manual Reference</label>
                                <div class="text-sm text-gray-900">{{ clientRecord()!.qualityManualRef || 'Not specified' }}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Services and General Overview -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
                        <h2 class="text-xl font-bold mb-6">Services & Overview</h2>
                        <div class="space-y-4">
                            <div>
                                <label class="block text-sm opacity-50 mb-1">Services Provided by Q&C</label>
                                <div class="text-sm text-gray-900">{{ clientRecord()!.servicesProvidedByQC || 'Not specified' }}</div>
                            </div>
                            <div>
                                <label class="block text-sm opacity-50 mb-1">General Overview Notes</label>
                                <div class="text-sm text-gray-900 whitespace-pre-wrap">{{ clientRecord()!.generalOverviewNotes || 'No notes available' }}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Licensable Activities -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-8">
                        <h2 class="text-xl font-bold mb-6">Licensable Activities</h2>
                        <div class="space-y-3">
                            <div *ngFor="let activity of licensableActivities()" 
                                 class="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                                <div class="flex items-center gap-3">
                                    <div class="w-4 h-4 rounded border border-gray-300 flex items-center justify-center"
                                         [class.bg-lime-500]="activity.isSelected"
                                         [class.border-lime-500]="activity.isSelected"
                                    >
                                        <svg *ngIf="activity.isSelected" class="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd" />
                                        </svg>
                                    </div>
                                    <span class="text-sm" [class.line-through]="!activity.isSelected">{{ activity.activityType }}</span>
                                </div>
                                <div class="text-sm text-gray-500" *ngIf="activity.productStorageDetail">
                                    {{ activity.productStorageDetail }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Right Column - Quick Stats and Actions -->
                <div class="xl:col-span-1">
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-6">
                        <h3 class="text-xl font-bold mb-4">Record Statistics</h3>
                        <div class="space-y-4">
                            <div class="flex justify-between">
                                <span class="text-sm text-gray-600">Products</span>
                                <span class="text-sm font-medium text-gray-900">{{ clientRecord()!.products.length }}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-sm text-gray-600">Organizations</span>
                                <span class="text-sm font-medium text-gray-900">{{ clientRecord()!.organizations.length }}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-sm text-gray-600">Sites</span>
                                <span class="text-sm font-medium text-gray-900">{{ clientRecord()!.sites.length }}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-sm text-gray-600">Contacts</span>
                                <span class="text-sm font-medium text-gray-900">{{ clientRecord()!.contacts.length }}</span>
                            </div>
                            <div class="flex justify-between">
                                <span class="text-sm text-gray-600">SOPs</span>
                                <span class="text-sm font-medium text-gray-900">{{ clientRecord()!.sops.length }}</span>
                            </div>
                            <div class="border-t border-gray-200 pt-3">
                                <div class="flex justify-between mb-2">
                                    <span class="text-sm font-medium text-gray-700">Process Configurations</span>
                                    <span class="text-sm font-medium text-gray-900">{{ getProcessConfigCount() }}</span>
                                </div>
                                <div class="space-y-1 text-xs text-gray-500">
                                    <div class="flex justify-between" *ngIf="clientRecord()!.dispositionConfig">
                                        <span>Disposition Process</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.hcLotReleaseConfigs.length > 0">
                                        <span>HC Lot Release</span>
                                        <span>{{ clientRecord()!.hcLotReleaseConfigs.length }}</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.complaintsConfig">
                                        <span>Complaints Process</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.pvConfig">
                                        <span>Pharmacovigilance</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.recallConfig">
                                        <span>Recall Process</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.tempExcursionConfig">
                                        <span>Temperature Excursion</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.returnsConfig">
                                        <span>Returns Process</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.destructionConfig">
                                        <span>Destruction Process</span>
                                        <span>1</span>
                                    </div>
                                    <div class="flex justify-between" *ngIf="clientRecord()!.warehouseDetails.length > 0">
                                        <span>Warehouse Details</span>
                                        <span>{{ clientRecord()!.warehouseDetails.length }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6 mb-6">
                        <h3 class="text-xl font-bold mb-4">Record Timestamps</h3>
                        <div class="space-y-3">
                            <div>
                                <span class="block text-sm opacity-50 mb-1">Created</span>
                                <div class="text-sm">{{ formatDateTime(clientRecord()!.createdAt) }}</div>
                            </div>
                            <div>
                                <span class="block text-sm opacity-50 mb-1">Last Updated</span>
                                <div class="text-sm">{{ formatDateTime(clientRecord()!.updatedAt) }}</div>
                            </div>
                        </div>
                    </div>

                    <!-- Document Approvals -->
                    <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                        <h3 class="text-xl font-semibold text-gray-800 mb-4">Document Approvals</h3>
                        <div class="space-y-3">
                            <div *ngFor="let approval of clientRecord()!.documentApprovals" class="border-l-4 border-lime-500 pl-3">
                                <div class="text-sm font-medium text-gray-900">{{ approval.signerName }}</div>
                                <div class="text-xs text-gray-500">{{ approval.signingReason }}</div>
                                <div class="text-xs text-gray-500">{{ formatDateTime(approval.signingTime || '') }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Tabbed Sections -->
            <div class="mt-8">
                <div class="border-b border-gray-200">
                    <nav class="-mb-px flex space-x-8 overflow-x-auto">
                        <button
                            *ngFor="let tab of tabs"
                            (click)="activeTab.set(tab.id)"
                            class="cursor-pointer py-2 px-1 border-b-2 font-medium text-sm transition-colors whitespace-nowrap"
                            [class.border-lime-500]="activeTab() === tab.id"
                            [class.text-lime-600]="activeTab() === tab.id"
                            [class.border-transparent]="activeTab() !== tab.id"
                            [class.text-gray-500]="activeTab() !== tab.id"
                            [class.hover:text-gray-700]="activeTab() !== tab.id"
                            [class.hover:border-gray-300]="activeTab() !== tab.id"
                        >
                            {{ tab.label }}
                        </button>
                    </nav>
                </div>

                <div class="mt-6">
                    <!-- Products Tab -->
                    <div *ngIf="activeTab() === 'products'" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-xl font-semibold text-gray-800">Products</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full">
                                <thead class="bg-gray-50">
                                    <tr>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product Name</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Alternate Name</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Launch Notes</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Discontinuation</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-200">
                                    <tr *ngFor="let product of clientRecord()!.products" class="hover:bg-gray-50">
                                        <td class="px-6 py-4 text-sm font-medium text-gray-900">{{ product.productName }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ product.alternateName || '-' }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ product.approvalLaunchNotes || '-' }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ product.discontinuationNotes || 'Active' }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Organizations Tab -->
                    <div *ngIf="activeTab() === 'organizations'" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-xl font-semibold text-gray-800">Organizations</h3>
                            <p class="text-sm text-gray-600 mt-1">Importers, MAH, distributors, 3PL providers and their licensing information</p>
                        </div>
                        <div class="divide-y divide-gray-200">
                            <div *ngFor="let org of clientRecord()!.organizations" class="p-6">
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
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Address</label>
                                                <div class="text-sm text-gray-900">{{ org.address || 'Not specified' }}</div>
                                            </div>
                                        </div>

                                        <!-- Licensing Information -->
                                        <div class="space-y-3">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Licensing Information</label>
                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    <div *ngIf="org.delNumber">
                                                        <span class="text-xs font-medium text-gray-500">DEL Number</span>
                                                        <div class="text-sm font-mono text-gray-900">{{ org.delNumber }}</div>
                                                    </div>
                                                    <div *ngIf="org.nhpSiteLicence">
                                                        <span class="text-xs font-medium text-gray-500">NHP Site Licence</span>
                                                        <div class="text-sm font-mono text-gray-900">{{ org.nhpSiteLicence }}</div>
                                                    </div>
                                                    <div *ngIf="org.mdelNumber">
                                                        <span class="text-xs font-medium text-gray-500">MDEL Number</span>
                                                        <div class="text-sm font-mono text-gray-900">{{ org.mdelNumber }}</div>
                                                    </div>
                                                    <div *ngIf="org.dealersLicence">
                                                        <span class="text-xs font-medium text-gray-500">Dealer's Licence</span>
                                                        <div class="text-sm font-mono text-gray-900">{{ org.dealersLicence }}</div>
                                                    </div>
                                                </div>
                                                <div *ngIf="!org.delNumber && !org.nhpSiteLicence && !org.mdelNumber && !org.dealersLicence" 
                                                     class="text-sm text-gray-500">
                                                    No licensing information available
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div class="lg:col-span-1">
                                        <!-- Organization Contacts -->
                                        <div class="bg-gray-50 rounded-lg p-4">
                                            <h5 class="text-sm font-medium text-gray-900 mb-3">Key Contacts</h5>
                                            <div class="space-y-2">
                                                <div *ngFor="let contact of getOrganizationContacts(org.organizationId)" class="text-sm">
                                                    <div class="font-medium text-gray-900">{{ contact.fullName }}</div>
                                                    <div class="text-gray-600">{{ contact.positionTitle }}</div>
                                                    <div class="text-gray-500">{{ getContactContext(contact.contactId) }}</div>
                                                </div>
                                                <div *ngIf="getOrganizationContacts(org.organizationId).length === 0" class="text-sm text-gray-500">
                                                    No contacts assigned
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                
                                <div *ngIf="org.notes" class="mt-4 pt-4 border-t border-gray-200">
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                                    <div class="text-sm text-gray-900 whitespace-pre-wrap">{{ org.notes }}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Sites Tab -->
                    <div *ngIf="activeTab() === 'sites'" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-xl font-semibold text-gray-800">Manufacturing Sites</h3>
                            <p class="text-sm text-gray-600 mt-1">Fabricators, packagers, testers and their facility licenses</p>
                        </div>
                        <div class="divide-y divide-gray-200">
                            <div *ngFor="let site of clientRecord()!.sites" class="p-6">
                                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    <div class="lg:col-span-2">
                                        <h4 class="text-lg font-medium text-gray-900 mb-3">{{ site.siteName }}</h4>
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Address</label>
                                                <div class="text-sm text-gray-900">{{ site.address || 'Not specified' }}</div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-1">Country</label>
                                                <div class="text-sm text-gray-900">{{ site.country || 'Not specified' }}</div>
                                            </div>
                                        </div>
                                        
                                        <!-- Facility Licenses -->
                                        <div class="mt-4">
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Facility Licenses</label>
                                            <div class="flex flex-wrap gap-2">
                                                <span *ngIf="site.del" class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                                                    DEL
                                                </span>
                                                <span *ngIf="site.nhpSiteLicence" class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                                                    NHP Site Licence
                                                </span>
                                                <span *ngIf="site.mdel" class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-purple-100 text-purple-800">
                                                    MDEL
                                                </span>
                                                <span *ngIf="site.isMRA" class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-yellow-100 text-yellow-800">
                                                    MRA
                                                </span>
                                                <span *ngIf="!site.del && !site.nhpSiteLicence && !site.mdel && !site.isMRA" class="text-sm text-gray-500">
                                                    No licenses specified
                                                </span>
                                            </div>
                                        </div>

                                        <!-- Testing Services -->
                                        <div class="mt-4" *ngIf="getTestingServices(site.siteId).length > 0">
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Testing Services</label>
                                            <div class="flex flex-wrap gap-2">
                                                <span *ngFor="let service of getTestingServices(site.siteId)" 
                                                      class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-indigo-100 text-indigo-800">
                                                    {{ service }}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    
                                    <div class="lg:col-span-1">
                                        <!-- Site Role Assignments -->
                                        <div class="bg-gray-50 rounded-lg p-4">
                                            <h5 class="text-sm font-medium text-gray-900 mb-3">Product Role Assignments</h5>
                                            <div class="space-y-2">
                                                <div *ngFor="let role of getProductSiteRoles(site.siteId)" class="text-sm">
                                                    <div class="font-medium text-gray-900">{{ getProductName(role.productId) }}</div>
                                                    <div class="text-gray-600">{{ role.roleType }}
                                                        <span *ngIf="role.isPrimarySiteForRole" class="text-lime-600"> (Primary)</span>
                                                    </div>
                                                </div>
                                                <div *ngIf="getProductSiteRoles(site.siteId).length === 0" class="text-sm text-gray-500">
                                                    No product assignments
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                
                                <div *ngIf="site.notes" class="mt-4 pt-4 border-t border-gray-200">
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                                    <div class="text-sm text-gray-900 whitespace-pre-wrap">{{ site.notes }}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Contacts Tab -->
                    <div *ngIf="activeTab() === 'contacts'" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-xl font-semibold text-gray-800">Contacts</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full">
                                <thead class="bg-gray-50">
                                    <tr>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Position</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role Context</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-200">
                                    <tr *ngFor="let contact of clientRecord()!.contacts" class="hover:bg-gray-50">
                                        <td class="px-6 py-4 text-sm font-medium text-gray-900">{{ contact.fullName }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ contact.positionTitle || '-' }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">
                                            <a *ngIf="contact.email" [href]="'mailto:' + contact.email" class="text-lime-600 hover:text-lime-700">
                                                {{ contact.email }}
                                            </a>
                                            <span *ngIf="!contact.email">-</span>
                                        </td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ contact.phone || '-' }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ getContactContext(contact.contactId) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- SOPs Tab -->
                    <div *ngIf="activeTab() === 'sops'" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc overflow-hidden">
                        <div class="p-6 border-b border-gray-200">
                            <h3 class="text-xl font-semibold text-gray-800">Standard Operating Procedures</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full">
                                <thead class="bg-gray-50">
                                    <tr>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">SOP Number</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Revision</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Managed By</th>
                                        <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-200">
                                    <tr *ngFor="let sop of clientRecord()!.sops" class="hover:bg-gray-50">
                                        <td class="px-6 py-4 text-sm font-medium text-gray-900">{{ sop.sopNumber }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ sop.sopTitle || '-' }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ sop.sopRevision || '-' }}</td>
                                        <td class="px-6 py-4 text-sm text-gray-500">{{ sop.managedBy || '-' }}</td>
                                        <td class="px-6 py-4">
                                            <span class="inline-flex px-2 py-1 text-xs font-medium rounded-full"
                                                  [class.bg-green-100]="sop.syncStatus === 'Success'"
                                                  [class.text-green-800]="sop.syncStatus === 'Success'"
                                                  [class.bg-yellow-100]="sop.syncStatus === 'Pending'"
                                                  [class.text-yellow-800]="sop.syncStatus === 'Pending'"
                                                  [class.bg-red-100]="sop.syncStatus === 'Error'"
                                                  [class.text-red-800]="sop.syncStatus === 'Error'">
                                                {{ sop.syncStatus || 'Unknown' }}
                                            </span>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Process Configs Tab -->
                    <div *ngIf="activeTab() === 'processes'" class="space-y-6">
                        <!-- Disposition Process Config -->
                        <div *ngIf="clientRecord()!.dispositionConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Disposition Process Configuration</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Sampling Required</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.samplingRequired ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Packaging Inspection by Q&C</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.packagingInspectionByQnC ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Test Sample Requires Datalogger</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.testSampleRequiresDatalogger ? 'Yes' : 'No' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.dispositionConfig!.samplingNotes">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Sampling Notes</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.samplingNotes }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Sample Request Email To</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.sampleRequestEmailTo || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.dispositionConfig!.sampleRequestEmailCC">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Sample Request Email CC</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.sampleRequestEmailCC }}</div>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Release Notification Format</label>
                                    <div class="text-sm text-gray-900 font-mono bg-gray-50 p-2 rounded">{{ clientRecord()!.dispositionConfig!.releaseNotificationFormat || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.dispositionConfig!.approvalEmailTo">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Approval Email To</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.approvalEmailTo }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.dispositionConfig!.approvalEmailCC">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Approval Email CC</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.dispositionConfig!.approvalEmailCC }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.dispositionConfig!.assessmentNotes" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Assessment Notes</label>
                                    <div class="text-sm text-gray-900 whitespace-pre-wrap">{{ clientRecord()!.dispositionConfig!.assessmentNotes }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Health Canada Lot Release Configs -->
                        <div *ngIf="clientRecord()!.hcLotReleaseConfigs.length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Health Canada Lot Release Configurations</h3>
                            <div class="space-y-4">
                                <div *ngFor="let config of clientRecord()!.hcLotReleaseConfigs" class="border-l-4 border-blue-500 pl-6">
                                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-1">Product</label>
                                            <div class="text-sm text-gray-900">{{ getProductName(config.productId) }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-1">Submitted By</label>
                                            <div class="text-sm text-gray-900">{{ config.submittedBy || 'Not specified' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-1">Submission Email</label>
                                            <div class="text-sm text-gray-900">{{ config.submissionEmailTo || 'Not specified' }}</div>
                                        </div>
                                        <div *ngIf="config.notes" class="md:col-span-3">
                                            <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                                            <div class="text-sm text-gray-900">{{ config.notes }}</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Complaints Process Config -->
                        <div *ngIf="clientRecord()!.complaintsConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Complaints Process Configuration</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div *ngIf="clientRecord()!.complaintsConfig!.intakeReportOrganizationId">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Intake Report Organization</label>
                                    <div class="text-sm text-gray-900">{{ getOrganizationName(clientRecord()!.complaintsConfig!.intakeReportOrganizationId!) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Intake Report Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.intakeReportEmail || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Intake Report Phone</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.intakeReportPhone || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">First Provided To Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.firstProvidedToEmail || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Q&C Receives From Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.qncReceivesFromEmail || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Q&C Sends To Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.qncSendsToEmail || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Reconciliation Required</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.reconciliationRequired ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Reconciliation Frequency</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.reconciliationFrequency || 'Not specified' }}</div>
                                </div>
                                <div class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Investigation Report From</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.investigationReportFrom || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.complaintsConfig!.notes" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.complaintsConfig!.notes }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- PV Process Config -->
                        <div *ngIf="clientRecord()!.pvConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Pharmacovigilance Process Configuration</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div *ngIf="clientRecord()!.pvConfig!.aeAssessmentOrganizationId">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">AE Assessment Organization</label>
                                    <div class="text-sm text-gray-900">{{ getOrganizationName(clientRecord()!.pvConfig!.aeAssessmentOrganizationId!) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">AE Reporting Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.pvConfig!.aeReportingEmail || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.pvConfig!.pmsOrganizationId">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">PMS Organization</label>
                                    <div class="text-sm text-gray-900">{{ getOrganizationName(clientRecord()!.pvConfig!.pmsOrganizationId!) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">PMS Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.pvConfig!.pmsEmail || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.pvConfig!.literatureSearchOrganizationId" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Literature Search Organization</label>
                                    <div class="text-sm text-gray-900">{{ getOrganizationName(clientRecord()!.pvConfig!.literatureSearchOrganizationId!) }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.pvConfig!.notes" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.pvConfig!.notes }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Recall Process Config -->
                        <div *ngIf="clientRecord()!.recallConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Recall Process Configuration</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Primary Emergency Contact</label>
                                    <div class="text-sm text-gray-900">{{ getContactName(clientRecord()!.recallConfig!.emergencyContact1Id) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Secondary Emergency Contact</label>
                                    <div class="text-sm text-gray-900">{{ getContactName(clientRecord()!.recallConfig!.emergencyContact2Id) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Reporting to HC Contact</label>
                                    <div class="text-sm text-gray-900">{{ getContactName(clientRecord()!.recallConfig!.reportingToHCContactId) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Follow-up to HC Contact</label>
                                    <div class="text-sm text-gray-900">{{ getContactName(clientRecord()!.recallConfig!.followUpToHCContactId) }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Temperature Excursion Config -->
                        <div *ngIf="clientRecord()!.tempExcursionConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Temperature Excursion (Post Release) Process</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">How Event is Logged</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.tempExcursionConfig!.howEventLogged || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.tempExcursionConfig!.intakeOrganizationId">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Intake Organization</label>
                                    <div class="text-sm text-gray-900">{{ getOrganizationName(clientRecord()!.tempExcursionConfig!.intakeOrganizationId!) }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Client QA Contact Email</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.tempExcursionConfig!.clientQAContactEmail || 'Not specified' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Client Procedure Reference</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.tempExcursionConfig!.clientProcedureRef || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.tempExcursionConfig!.notes" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.tempExcursionConfig!.notes }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Returns Process Config -->
                        <div *ngIf="clientRecord()!.returnsConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Returns Process Configuration</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">No Return Policy for Sterile Products</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.returnsConfig!.noReturnPolicyForSterile ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Allow Return to Stock</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.returnsConfig!.allowReturnToStock ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Returns Form Reference</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.returnsConfig!.returnsFormUsedRef || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.returnsConfig!.notes" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.returnsConfig!.notes }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Destruction Process Config -->
                        <div *ngIf="clientRecord()!.destructionConfig" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Destruction Process Configuration</h3>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Approved by Q&C Only</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.destructionConfig!.approvedByQnCOnly ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Approved by Q&C and Client</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.destructionConfig!.approvedByQnCAndClient ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Certificate of Destruction Required</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.destructionConfig!.certificateOfDestructionReq ? 'Yes' : 'No' }}</div>
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Warehouse Damage Report Reference</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.destructionConfig!.warehouseDamageReportRef || 'Not specified' }}</div>
                                </div>
                                <div *ngIf="clientRecord()!.destructionConfig!.notes" class="md:col-span-2">
                                    <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                    <div class="text-sm text-gray-900">{{ clientRecord()!.destructionConfig!.notes }}</div>
                                </div>
                            </div>
                        </div>

                        <!-- Enhanced Warehouse Details -->
                        <div *ngIf="clientRecord()!.warehouseDetails.length > 0" class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc p-6">
                            <h3 class="text-xl font-semibold text-gray-800 mb-6">Warehouse Details (3PL)</h3>
                            <div class="space-y-6">
                                <div *ngFor="let warehouse of clientRecord()!.warehouseDetails" class="border-l-4 border-purple-500 pl-6">
                                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Client/Importer DEL Annex</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.clientImporterDELAnnex ? 'Yes' : 'No' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Has Own QMS</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.hasOwnQMS ? 'Yes' : 'No' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Uses Q&C QMS</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.usesQnCQMS ? 'Yes' : 'No' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Temperature Monitoring Vendor</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.tempMonitoringVendor || 'Not specified' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Monitoring Frequency</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.tempMonitoringReportFrequency || 'Not specified' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Automated Alerts</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.tempMonitoringAutomatedAlerts ? 'Yes' : 'No' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Client Downloads & Sends</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.tempMonitoringClientDownloads ? 'Yes' : 'No' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Self Inspection Review</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.tempMonitoringSelfInspection ? 'Yes' : 'No' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Sanitation Performed By</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.sanitationPerformedBy || 'Not specified' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Sanitation Self Inspection Freq</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.sanitationSelfInspectionFreq || 'Not specified' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Pest Control Vendor</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.pestControlVendor || 'Not specified' }}</div>
                                        </div>
                                        <div>
                                            <label class="block text-sm font-medium text-gray-700 mb-2">Pest Control Self Inspection Freq</label>
                                            <div class="text-sm text-gray-900">{{ warehouse.pestControlSelfInspectionFreq || 'Not specified' }}</div>
                                        </div>
                                    </div>
                                    <div *ngIf="warehouse.notes" class="mt-4">
                                        <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                        <div class="text-sm text-gray-900 whitespace-pre-wrap">{{ warehouse.notes }}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `,
})
export class ClientInformationRecordDetailComponent implements OnInit {
    clientRecord = signal<ClientRecordDetails | null>(null);
    licensableActivities = signal<LicensableActivity[]>([]);
    recordId = signal<number>(0);
    activeTab = signal<string>('products');

    tabs = [
        { id: 'products', label: 'Products' },
        { id: 'organizations', label: 'Organizations' },
        { id: 'sites', label: 'Sites' },
        { id: 'contacts', label: 'Contacts' },
        { id: 'sops', label: 'SOPs' },
        { id: 'processes', label: 'Process Configs' }
    ];

    constructor(private route: ActivatedRoute) {}

    ngOnInit(): void {
        this.route.params.subscribe(params => {
            const id = parseInt(params['id']);
            this.recordId.set(id);
            this.loadClientRecord(id);
        });
    }

    private loadClientRecord(id: number): void {
        this.clientRecord.set(mockClientRecordDetails);
        this.licensableActivities.set(mockLicensableActivities);
    }

    getHeaderTitle(): string {
        const record = this.clientRecord();
        return record ? `Client Information Record - ${record.clientName}` : 'Client Information Record';
    }

    formatDate(dateString: string): string {
        return new Date(dateString).toLocaleDateString('en-CA');
    }

    formatDateTime(dateString: string): string {
        return new Date(dateString).toLocaleString('en-CA');
    }

    getProcessConfigCount(): number {
        const record = this.clientRecord();
        if (!record) return 0;
        
        let count = 0;
        if (record.dispositionConfig) count++;
        if (record.complaintsConfig) count++;
        if (record.pvConfig) count++;
        if (record.recallConfig) count++;
        if (record.tempExcursionConfig) count++;
        if (record.returnsConfig) count++;
        if (record.destructionConfig) count++;
        count += record.hcLotReleaseConfigs.length;
        count += record.warehouseDetails.length;
        
        return count;
    }

    getContactName(contactId?: number): string {
        if (!contactId) return 'Not specified';
        const contact = this.clientRecord()?.contacts.find(c => c.contactId === contactId);
        return contact ? contact.fullName : 'Unknown Contact';
    }

    getContactContext(contactId: number): string {
        const entityContact = this.clientRecord()?.entityContacts.find(ec => ec.contactId === contactId);
        return entityContact ? entityContact.roleDescription || entityContact.context || '-' : '-';
    }

    exportToPdf(): void {
        console.log('Exporting client record to PDF...');
    }

    getTestingServices(siteId: number): string[] {
        const record = this.clientRecord();
        if (!record) return [];
        
        const services: string[] = [];
        const testerDetails = record.productTesterDetails.filter(ptd => 
            record.productSiteRoles.some(psr => 
                psr.productSiteRoleId === ptd.productSiteRoleId && psr.siteId === siteId
            )
        );
        
        testerDetails.forEach(td => {
            if (td.testingServiceAPI) services.push('API Testing');
            if (td.testingServiceID) services.push('ID Testing');
            if (td.testingServiceConfirmatory) services.push('Confirmatory Testing');
            if (td.confirmatoryTestReleaseHold) services.push('Confirmatory Test Release Hold');
        });
        
        return [...new Set(services)];
    }

    getProductSiteRoles(siteId: number): any[] {
        const record = this.clientRecord();
        if (!record) return [];
        
        return record.productSiteRoles.filter(psr => psr.siteId === siteId);
    }

    getProductName(productId: number): string {
        const record = this.clientRecord();
        if (!record) return 'Unknown Product';
        
        const product = record.products.find(p => p.productId === productId);
        return product ? product.productName : 'Unknown Product';
    }

    getOrganizationName(organizationId: number): string {
        const record = this.clientRecord();
        if (!record) return 'Unknown Organization';
        
        const org = record.organizations.find(o => o.organizationId === organizationId);
        return org ? org.organizationName : 'Unknown Organization';
    }

    getOrganizationContacts(organizationId: number): any[] {
        const record = this.clientRecord();
        if (!record) return [];

        const entityContactIds = record.entityContacts
            .filter(ec => ec.entityType === 'Organization' && ec.entityId === organizationId)
            .map(ec => ec.contactId);
            
        return record.contacts.filter(contact => entityContactIds.includes(contact.contactId));
    }
} 