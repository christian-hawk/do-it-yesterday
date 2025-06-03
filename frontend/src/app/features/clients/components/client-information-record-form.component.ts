import { HeaderComponent } from '@/app/shared/components';
import { Component, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { ClientRecordDetails, LicensableActivity } from '@/app/shared/interfaces';
import { InputText } from 'primeng/inputtext';
import { Checkbox, CheckboxChangeEvent } from 'primeng/checkbox';
import { Select } from 'primeng/select';
import { mockClientRecordDetails, mockLicensableActivities } from '../data/mock-client-data';
import { Dialog } from '@angular/cdk/dialog';
import { AddConfigurationSectionDialogComponent } from './add-configuration-section-dialog.component';
import { DragDropModule, CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { FormNavigationComponent, NavigationItem } from './form-navigation.component';
import { Subject } from 'rxjs';

interface ConfigurationSection {
    id: string;
    title: string;
    description: string;
    icon: string;
    hasData: boolean;
    count: number;
    allowMultiple: boolean;
}

interface DynamicFormSection {
    id: string;
    type: string;
    title: string;
    form: FormGroup;
    isExpanded: boolean;
}

@Component({
    selector: 'qc-client-information-record-form',
    standalone: true,
    imports: [HeaderComponent, CommonModule, ReactiveFormsModule, FormsModule, InputText, Checkbox, Select, DragDropModule, FormNavigationComponent],
    template: `
        <style>
            .section-highlight {
                animation: highlightSection 2s ease-in-out;
            }
            
            @keyframes highlightSection {
                0% { box-shadow: 0 0 0 4px rgba(132, 204, 22, 0.3); }
                50% { box-shadow: 0 0 0 8px rgba(132, 204, 22, 0.2); }
                100% { box-shadow: 0 0 0 0 rgba(132, 204, 22, 0); }
            }
        </style>

        <qc-header [title]="getHeaderTitle()" *ngIf="currentStep() === 'form'" [fixed]="true">
            <div class="flex gap-4">
                <button 
                    type="button"
                    class="bg-lime-500 hover:bg-lime-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                    (click)="saveRecord()"
                    [disabled]="!clientForm.valid"
                >
                    Save Changes
                </button>
                <button 
                    type="button"
                    class="border border-gray-300 hover:border-gray-400 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors"
                    (click)="cancelEdit()"
                >
                    Cancel
                </button>
            </div>
        </qc-header>

        <!-- Step 1: Method Selection -->
        <div class="p-10" *ngIf="currentStep() === 'selection'">
            <div class="max-w-4xl mx-auto mt-30">
                <div class="text-center mb-12">
                    <h1 class="text-3xl font-bold text-gray-900 mb-4">Create Client Information Record</h1>
                    <p class="text-lg opacity-50">Choose how you would like to create the client information record</p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <!-- Import from PDF Option -->
                    <div class="bg-white rounded-xl border-1 border-gray-200 shadow-qc hover:border-lime-300 hover:shadow-xl/5 transition-all duration-300 cursor-pointer group"
                         (click)="selectImportFromPdf()">
                        <div class="p-8 text-center">
                            <div class="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-blue-200 transition-colors">
                                <svg class="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10"/>
                                </svg>
                            </div>
                            <h3 class="text-xl font-semibold text-gray-800 mb-4">Import CIR from PDF</h3>
                            <p class="text-gray-600 mb-6">Upload an existing Client Information Record PDF and automatically extract the data using AI</p>
                            <div class="bg-gray-50 rounded-lg p-4">
                                <div class="text-sm text-gray-700">
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                        </svg>
                                        <span>AI-powered data extraction</span>
                                    </div>
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                        </svg>
                                        <span>Supports QR-043-5 format</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                        </svg>
                                        <span>Faster setup process</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Manual Entry Option -->
                    <div class="bg-white rounded-xl border-1 border-gray-200 shadow-qc hover:border-lime-300 hover:shadow-xl/5 transition-all duration-300 cursor-pointer group"
                         (click)="selectManualEntry()">
                        <div class="p-8 text-center">
                            <div class="w-16 h-16 bg-lime-100 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-lime-200 transition-colors">
                                <svg class="w-8 h-8 text-lime-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                                </svg>
                            </div>
                            <h3 class="text-xl font-semibold text-gray-800 mb-4">Fill in CIR Manually</h3>
                            <p class="text-gray-600 mb-6">Create a new Client Information Record from scratch using our comprehensive form interface</p>
                            <div class="bg-gray-50 rounded-lg p-4">
                                <div class="text-sm text-gray-700">
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                        </svg>
                                        <span>Step-by-step guidance</span>
                                    </div>
                                    <div class="flex items-center gap-2 mb-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                        </svg>
                                        <span>Dynamic section building</span>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <svg class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                            <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                                        </svg>
                                        <span>Complete control over data</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="text-center mt-20">
                    <button
                        type="button"
                        class="cursor-pointer opacity-50"
                        (click)="cancelEdit()"
                    >
                        Cancel
                    </button>
                </div>
                
            </div>
        </div>

        <!-- Step 2: Form Interface -->
        <div class="flex pt-25" *ngIf="currentStep() === 'form'">
            <div class="flex-1 p-10 pr-80 position-relative">
                <form [formGroup]="clientForm" class="space-y-8">
                    <!-- Basic Information -->
                    <div id="section-basic-information" class="border-1 border-neutral-200 rounded-lg overflow-hidden shadow-qc">
                        <div class="p-4 ps-6 border-b border-gray-200 flex items-center justify-between bg-neutral-100 rounded-t-lg">
                            <div class="flex items-center">
                                <h3 class="text-lg font-bold">Basic Information</h3>
                            </div>
                        </div>
                        <div class="p-6">
                            
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-2">
                                <div class="md:col-span-2">
                                    <label for="clientName" class="block text-sm font-medium text-gray-700 mb-2">
                                        Client Name
                                    </label>
                                    <input
                                        id="clientName"
                                        type="text"
                                        formControlName="clientName"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                        placeholder="Enter client name"
                                    />
                                    <div *ngIf="clientForm.get('clientName')?.invalid && clientForm.get('clientName')?.touched"
                                         class="mt-1 text-sm text-red-600">
                                        Client name is required
                                    </div>
                                </div>
                                <div>
                                    <label for="documentNumber" class="block text-sm font-medium text-gray-700 mb-2">
                                        Document Number
                                    </label>
                                    <input
                                        id="documentNumber"
                                        type="text"
                                        formControlName="documentNumber"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                        placeholder="e.g., QR-043-5"
                                    />
                                    <div *ngIf="clientForm.get('documentNumber')?.invalid && clientForm.get('documentNumber')?.touched" 
                                         class="mt-1 text-sm text-red-600">
                                        Document number is required
                                    </div>
                                </div>
                                <div>
                                    <label for="asOfDate" class="block text-sm font-medium text-gray-700 mb-2">
                                        As of Date
                                    </label>
                                    <input
                                        id="asOfDate"
                                        type="date"
                                        formControlName="asOfDate"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                    />
                                    <div *ngIf="clientForm.get('asOfDate')?.invalid && clientForm.get('asOfDate')?.touched" 
                                         class="mt-1 text-sm text-red-600">
                                        As of date is required
                                    </div>
                                </div>
                                
                                <div class="md:col-span-2">
                                    <label for="clientAddress" class="block text-sm font-medium text-gray-700 mb-2">
                                        Client Address
                                    </label>
                                    <textarea
                                        id="clientAddress"
                                        formControlName="clientAddress"
                                        rows="3"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                        placeholder="Enter complete address"
                                    ></textarea>
                                </div>
                                <div>
                                    <label for="clientWebsite" class="block text-sm font-medium text-gray-700 mb-2">
                                        Website
                                    </label>
                                    <input
                                        id="clientWebsite"
                                        type="url"
                                        formControlName="clientWebsite"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                        placeholder="www.example.com"
                                    />
                                </div>
                                <div>
                                    <label for="qualityManualRef" class="block text-sm font-medium text-gray-700 mb-2">
                                        Quality Manual Reference
                                    </label>
                                    <input
                                        id="qualityManualRef"
                                        type="text"
                                        formControlName="qualityManualRef"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                        placeholder="e.g., QM-DOC-12345"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Services Information -->
                    <div id="section-services-overview" class="border-1 border-neutral-200 rounded-lg overflow-hidden shadow-qc">
                        <div class="p-4 ps-6 border-b border-gray-200 flex items-center justify-between bg-neutral-100 rounded-t-lg">
                            <div class="flex items-center">
                                <h3 class="text-lg font-bold">Services & Overview</h3>
                            </div>
                        </div>
                        <div class="p-6">
                            <div class="space-y-6">
                                <div>
                                    <label for="servicesProvidedByQC" class="block text-sm font-medium text-gray-700 mb-2">
                                        Services Provided by Q&C
                                    </label>
                                    <select
                                        id="servicesProvidedByQC"
                                        formControlName="servicesProvidedByQC"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                    >
                                        <option value="">Select service type</option>
                                        <option value="Quality Control Officer (QCO) services">Quality Control Officer (QCO) services</option>
                                        <option value="Quality Assurance and Regulatory Affairs support">Quality Assurance and Regulatory Affairs support</option>
                                        <option value="Full regulatory compliance and quality oversight">Full regulatory compliance and quality oversight</option>
                                        <option value="Custom services">Custom services</option>
                                    </select>
                                </div>
                                <div>
                                    <label for="generalOverviewNotes" class="block text-sm font-medium text-gray-700 mb-2">
                                        General Overview Notes
                                    </label>
                                    <textarea
                                        id="generalOverviewNotes"
                                        formControlName="generalOverviewNotes"
                                        rows="5"
                                        pInputText
                                        pSize="large"
                                        class="w-full"
                                        placeholder="Enter detailed overview notes about the client's operations, systems, and processes..."
                                    ></textarea>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Licensable Activities -->
                    <div id="section-licensable-activities" class="border-1 border-neutral-200 rounded-lg overflow-hidden shadow-qc">
                        <div class="p-4 ps-6 border-b border-gray-200 flex items-center justify-between bg-neutral-100 rounded-t-lg">
                            <div class="flex items-center">
                                <h3 class="text-lg font-bold">Licensable Activities</h3>
                            </div>
                        </div>
                        <div class="p-6">
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div *ngFor="let activity of licensableActivities(); let i = index" 
                                     class="border border-gray-200 rounded-lg p-4">
                                    
                                        <div class="flex items-center gap-3">
                                            <p-checkbox
                                                [inputId]="'activity-' + i"
                                                [(ngModel)]="activity.isSelected"
                                                [ngModelOptions]="{standalone: true}"
                                                (onChange)="toggleActivity(i, $event)"
                                                [binary]="true"
                                                class="mb-1"
                                            />
                                            <label [for]="'activity-' + i">
                                                {{ activity.activityType }}
                                            </label>
                                        </div>
                                        <div *ngIf="activity.isSelected" class="mt-3">
                                            <p-select
                                                (change)="updateStorageDetail(i, $event)"
                                                [options]="[{ label: 'Select storage', value: '1' },
                                                            { label: 'Direct ship', value: '2' },
                                                            { label: '3PL warehouse', value: '3' },
                                                            { label: 'Own warehouse', value: '4' },
                                                            { label: 'Client facility', value: '5' },]"
                                                pSize="large"
                                                class="w-full"
                                            />
                                        </div>
                                  
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Dynamic Form Sections -->
                    <div *ngIf="dynamicSections().length > 0" class="space-y-6" cdkDropList (cdkDropListDropped)="drop($event)">
                        <div *ngFor="let section of dynamicSections(); let i = index" 
                             [id]="'section-' + section.id"
                             cdkDrag
                             [cdkDragDisabled]="!dragEnabled"
                             class="border-1 border-neutral-200 rounded-lg overflow-hidden shadow-qc">
                            <div class="p-4 border-b border-gray-200 flex items-center justify-between bg-neutral-100 rounded-t-lg">
                                <div class="flex items-center gap-2">
                                    
                                    <button type="button" 
                                            (click)="toggleSection(i)"
                                            class="opacity-25 hover:opacity-50 cursor-pointer transition-all duration-300">
                                        <svg class="w-5 h-5 transition-transform" 
                                             [class.rotate-90]="section.isExpanded" 
                                             fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                                        </svg>
                                    </button>
                                    <h3 class="text-lg font-bold cursor-pointer" (click)="toggleSection(i)">{{ section.title }}</h3>
                                    <span class="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-lime-100 text-lime-800">
                                        {{ section.type }}
                                    </span>
                                </div>
                                <div class="flex items-center gap-2 ">
                                    <span (click)="removeSection(i)" class="material-symbols-outlined opacity-25 hover:opacity-50 cursor-pointer transition-all duration-300">close</span>
                                    <span class="material-symbols-outlined opacity-25 hover:opacity-50 cursor-move cdkDragHandle select-none transition-all duration-300"
                                          cdkDragHandle
                                          (mouseenter)="dragEnabled = true"
                                          (mouseleave)="dragEnabled = false">reorder</span>
                                </div>
                            </div>

                            <!-- Section Content -->
                            <div *ngIf="section.isExpanded" class="p-6">
                                <div [ngSwitch]="section.type">
                                    <!-- Product Form -->
                                    <div *ngSwitchCase="'products'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Product Name *</label>
                                                <input formControlName="productName" pInputText pSize="large" class="w-full" placeholder="Enter product name">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Alternate Name</label>
                                                <input formControlName="alternateName" pInputText pSize="large" class="w-full" placeholder="Research code or alternate name">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Approval/Launch Notes</label>
                                                <textarea formControlName="approvalLaunchNotes" pInputText pSize="large" class="w-full" rows="3" placeholder="Health Canada approval and launch information"></textarea>
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Discontinuation Notes</label>
                                                <textarea formControlName="discontinuationNotes" pInputText pSize="large" class="w-full" rows="2" placeholder="Discontinuation details (if applicable)"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Organization Form -->
                                    <div *ngSwitchCase="'organizations'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Organization Name *</label>
                                                <input formControlName="organizationName" pInputText pSize="large" class="w-full" placeholder="Enter organization name">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Organization Type *</label>
                                                <select formControlName="organizationType" pInputText pSize="large" class="w-full">
                                                    <option value="">Select type</option>
                                                    <option value="Importer">Importer</option>
                                                    <option value="Distributor">Distributor</option>
                                                    <option value="MAH">MAH</option>
                                                    <option value="3PL">3PL</option>
                                                    <option value="Client">Client</option>
                                                </select>
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Address</label>
                                                <textarea formControlName="address" pInputText pSize="large" class="w-full" rows="2" placeholder="Complete address"></textarea>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">DEL Number</label>
                                                <input formControlName="delNumber" pInputText pSize="large" class="w-full" placeholder="Drug Establishment Licence Number">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">NHP Site Licence</label>
                                                <input formControlName="nhpSiteLicence" pInputText pSize="large" class="w-full" placeholder="Natural Health Product Site Licence">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">MDEL Number</label>
                                                <input formControlName="mdelNumber" pInputText pSize="large" class="w-full" placeholder="Medical Device Establishment Licence">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Dealer's Licence</label>
                                                <input formControlName="dealersLicence" pInputText pSize="large" class="w-full" placeholder="Dealer's licence number">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Additional notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Sites Form -->
                                    <div *ngSwitchCase="'sites'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Site Name *</label>
                                                <input formControlName="siteName" pInputText pSize="large" class="w-full" placeholder="Enter site name">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Country</label>
                                                <input formControlName="country" pInputText pSize="large" class="w-full" placeholder="Country">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Address</label>
                                                <textarea formControlName="address" pInputText pSize="large" class="w-full" rows="2" placeholder="Complete address"></textarea>
                                            </div>
                                            
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Facility Licences</label>
                                                <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-del-{{ section.id }}"
                                                            formControlName="del"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-del-{{ section.id }}" class="text-sm">DEL</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-nhp-{{ section.id }}"
                                                            formControlName="nhpSiteLicence"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-nhp-{{ section.id }}" class="text-sm">NHP Site Licence</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-mdel-{{ section.id }}"
                                                            formControlName="mdel"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-mdel-{{ section.id }}" class="text-sm">MDEL</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-controlled-{{ section.id }}"
                                                            formControlName="controlledDrugNarcoticLicence"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-controlled-{{ section.id }}" class="text-sm">Controlled Drug & Narcotic Licence</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-precursor-{{ section.id }}"
                                                            formControlName="precursor"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-precursor-{{ section.id }}" class="text-sm">Precursor</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-mra-{{ section.id }}"
                                                            formControlName="isMRA"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-mra-{{ section.id }}" class="text-sm">MRA</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Testing Services</label>
                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-api-{{ section.id }}"
                                                            formControlName="testingServiceAPI"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-api-{{ section.id }}" class="text-sm">API Testing</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-id-{{ section.id }}"
                                                            formControlName="testingServiceID"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-id-{{ section.id }}" class="text-sm">ID Testing</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-confirmatory-{{ section.id }}"
                                                            formControlName="testingServiceConfirmatory"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-confirmatory-{{ section.id }}" class="text-sm">Confirmatory Testing</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="sites-release-hold-{{ section.id }}"
                                                            formControlName="confirmatoryTestReleaseHold"
                                                            [binary]="true"
                                                        />
                                                        <label for="sites-release-hold-{{ section.id }}" class="text-sm">Confirmatory Test Release Hold</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Special Laboratory Notes</label>
                                                <textarea formControlName="specialLabNotes" pInputText pSize="large" class="w-full" rows="2" placeholder="Special testing requirements"></textarea>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Additional notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Contact Form -->
                                    <div *ngSwitchCase="'contacts'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Full Name *</label>
                                                <input formControlName="fullName" pInputText pSize="large" class="w-full" placeholder="Enter full name">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Position Title</label>
                                                <input formControlName="positionTitle" pInputText pSize="large" class="w-full" placeholder="Job title">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Email</label>
                                                <input type="email" formControlName="email" pInputText pSize="large" class="w-full" placeholder="email@domain.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Phone</label>
                                                <input formControlName="phone" pInputText pSize="large" class="w-full" placeholder="+1 (555) 123-4567">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Context</label>
                                                <input formControlName="context" pInputText pSize="large" class="w-full" placeholder="e.g., Emergency Contact, Brand Manager">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Role Description</label>
                                                <input formControlName="roleDescription" pInputText pSize="large" class="w-full" placeholder="Role in organization">
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Disposition Process Form -->
                                    <div *ngSwitchCase="'disposition'" [formGroup]="section.form">
                                        <div class="space-y-4">
                                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div class="flex items-center gap-2">
                                                    <p-checkbox
                                                        inputId="disposition-sampling-{{ section.id }}"
                                                        formControlName="samplingRequired"
                                                        [binary]="true"
                                                    />
                                                    <label for="disposition-sampling-{{ section.id }}" class="text-sm font-medium text-gray-700">Sampling Required</label>
                                                </div>
                                                <div class="flex items-center gap-2">
                                                    <p-checkbox
                                                        inputId="disposition-packaging-{{ section.id }}"
                                                        formControlName="packagingInspectionByQnC"
                                                        [binary]="true"
                                                    />
                                                    <label for="disposition-packaging-{{ section.id }}" class="text-sm font-medium text-gray-700">Packaging Inspection by Q&C</label>
                                                </div>
                                                <div class="flex items-center gap-2">
                                                    <p-checkbox
                                                        inputId="disposition-datalogger-{{ section.id }}"
                                                        formControlName="testSampleRequiresDatalogger"
                                                        [binary]="true"
                                                    />
                                                    <label for="disposition-datalogger-{{ section.id }}" class="text-sm font-medium text-gray-700">Test Sample Requires Datalogger</label>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Sampling Notes</label>
                                                <textarea formControlName="samplingNotes" pInputText pSize="large" class="w-full" rows="2" placeholder="Sampling requirements and notes"></textarea>
                                            </div>
                                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">Sample Request Email To</label>
                                                    <input formControlName="sampleRequestEmailTo" pInputText pSize="large" class="w-full" placeholder="samples@client.com">
                                                </div>
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">Sample Request Email CC</label>
                                                    <input formControlName="sampleRequestEmailCC" pInputText pSize="large" class="w-full" placeholder="cc@client.com">
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Release Notification Format</label>
                                                <input formControlName="releaseNotificationFormat" pInputText pSize="large" class="w-full" placeholder="CLIENT - [Product] - Lot [Number] - RELEASED">
                                            </div>
                                            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">Approval Email To</label>
                                                    <input formControlName="approvalEmailTo" pInputText pSize="large" class="w-full" placeholder="approval@client.com">
                                                </div>
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">Approval Email CC</label>
                                                    <input formControlName="approvalEmailCC" pInputText pSize="large" class="w-full" placeholder="cc@client.com">
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Assessment Notes</label>
                                                <textarea formControlName="assessmentNotes" pInputText pSize="large" class="w-full" rows="2" placeholder="Quality assessment notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Health Canada Lot Release Form -->
                                    <div *ngSwitchCase="'hc-lot-release'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Product Name *</label>
                                                <input formControlName="productName" pInputText pSize="large" class="w-full" placeholder="Enter product name">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Group Number</label>
                                                <select formControlName="groupNumber" pInputText pSize="large" class="w-full">
                                                    <option value="">Select group</option>
                                                    <option value="Group 2">Group 2</option>
                                                    <option value="Group 3">Group 3</option>
                                                    <option value="Group 4">Group 4</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Submitted By *</label>
                                                <select formControlName="submittedBy" pInputText pSize="large" class="w-full">
                                                    <option value="">Select submitter</option>
                                                    <option value="Q&C">Q&C</option>
                                                    <option value="MAH">MAH</option>
                                                    <option value="Client">Client</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Submission Email To</label>
                                                <input formControlName="submissionEmailTo" pInputText pSize="large" class="w-full" placeholder="cerb.lot_release-liberation_des_lots@hc-sc.gc.ca">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Additional submission notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Complaints Process Form -->
                                    <div *ngSwitchCase="'complaints'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Intake Report Organization</label>
                                                <input formControlName="intakeReportOrganization" pInputText pSize="large" class="w-full" placeholder="Organization handling intake">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Intake Report Email</label>
                                                <input formControlName="intakeReportEmail" pInputText pSize="large" class="w-full" placeholder="complaints@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Intake Report Phone</label>
                                                <input formControlName="intakeReportPhone" pInputText pSize="large" class="w-full" placeholder="+1 (555) 123-4567">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">First Provided To Email</label>
                                                <input formControlName="firstProvidedToEmail" pInputText pSize="large" class="w-full" placeholder="first.provider@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Q&C Receives From Email</label>
                                                <input formControlName="qncReceivesFromEmail" pInputText pSize="large" class="w-full" placeholder="receives.from@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Q&C Sends To Email</label>
                                                <input formControlName="qncSendsToEmail" pInputText pSize="large" class="w-full" placeholder="sends.to@client.com">
                                            </div>
                                            <div class="md:col-span-2">
                                                <div class="flex items-center gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="complaints-reconciliation-{{ section.id }}"
                                                            formControlName="reconciliationRequired"
                                                            [binary]="true"
                                                        />
                                                        <label for="complaints-reconciliation-{{ section.id }}" class="text-sm font-medium text-gray-700">Reconciliation Required</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Reconciliation Frequency</label>
                                                <select formControlName="reconciliationFrequency" pInputText pSize="large" class="w-full">
                                                    <option value="">Select frequency</option>
                                                    <option value="Weekly">Weekly</option>
                                                    <option value="Monthly">Monthly</option>
                                                    <option value="Quarterly">Quarterly</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Investigation Report From</label>
                                                <input formControlName="investigationReportFrom" pInputText pSize="large" class="w-full" placeholder="investigation@client.com">
                                            </div>
                                            <div class="grid grid-cols-3 gap-2">
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">SOP Number</label>
                                                    <input formControlName="sopNumber" pInputText pSize="large" class="w-full" placeholder="JV-QDOC-100062">
                                                </div>
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">SOP Revision</label>
                                                    <input formControlName="sopRevision" pInputText pSize="large" class="w-full" placeholder="1.0">
                                                </div>
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">SOP Title</label>
                                                    <input formControlName="sopTitle" pInputText pSize="large" class="w-full" placeholder="Product Complaint">
                                                </div>
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Additional process notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Pharmacovigilance Form -->
                                    <div *ngSwitchCase="'pharmacovigilance'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">AE Assessment Organization</label>
                                                <input formControlName="aeAssessmentOrganization" pInputText pSize="large" class="w-full" placeholder="Jazz Pharmaceuticals">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">AE Reporting Email</label>
                                                <input formControlName="aeReportingEmail" pInputText pSize="large" class="w-full" placeholder="aereporting@jazzpharma.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Post Market Surveillance Organization</label>
                                                <input formControlName="pmsOrganization" pInputText pSize="large" class="w-full" placeholder="Jazz Pharmaceuticals">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">PMS Email</label>
                                                <input formControlName="pmsEmail" pInputText pSize="large" class="w-full" placeholder="aereporting@jazzpharma.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Literature Search Organization</label>
                                                <input formControlName="literatureSearchOrganization" pInputText pSize="large" class="w-full" placeholder="Jazz Pharmaceuticals">
                                            </div>
                                            <div class="grid grid-cols-3 gap-2">
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">SOP Number</label>
                                                    <input formControlName="sopNumber" pInputText pSize="large" class="w-full" placeholder="JV-QDOC-100831">
                                                </div>
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">SOP Revision</label>
                                                    <input formControlName="sopRevision" pInputText pSize="large" class="w-full" placeholder="8.0">
                                                </div>
                                                <div>
                                                    <label class="block text-sm font-medium text-gray-700 mb-2">SOP Title</label>
                                                    <input formControlName="sopTitle" pInputText pSize="large" class="w-full" placeholder="Pharmacovigilance Literature Search">
                                                </div>
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Jazz is responsible for AE; Q&C not involved."></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Warehouse Form -->
                                    <div *ngSwitchCase="'warehouse'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Warehouse Name *</label>
                                                <input formControlName="warehouseName" pInputText pSize="large" class="w-full" placeholder="Lynden International Logistics Co.">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Address</label>
                                                <textarea formControlName="address" pInputText pSize="large" class="w-full" rows="2" placeholder="10 Corrine Ct., Vaughan, ON L4K 4T7"></textarea>
                                            </div>
                                            
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Facility Licences</label>
                                                <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-del-{{ section.id }}"
                                                            formControlName="del"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-del-{{ section.id }}" class="text-sm">DEL</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-nhp-{{ section.id }}"
                                                            formControlName="nhpSiteLicence"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-nhp-{{ section.id }}" class="text-sm">NHP Site Licence</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-mdel-{{ section.id }}"
                                                            formControlName="mdel"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-mdel-{{ section.id }}" class="text-sm">MDEL</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-dealers-{{ section.id }}"
                                                            formControlName="dealersLicence"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-dealers-{{ section.id }}" class="text-sm">Dealer's Licence</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <div class="flex items-center gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-annex-{{ section.id }}"
                                                            formControlName="clientImporterDELAnnex"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-annex-{{ section.id }}" class="text-sm font-medium text-gray-700">On Client/Importer's DEL (warehouse annex)</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Quality Management System</label>
                                                <div class="flex gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-own-qms-{{ section.id }}"
                                                            formControlName="hasOwnQMS"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-own-qms-{{ section.id }}" class="text-sm">Has their own Quality Management System</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="warehouse-qnc-qms-{{ section.id }}"
                                                            formControlName="usesQnCQMS"
                                                            [binary]="true"
                                                        />
                                                        <label for="warehouse-qnc-qms-{{ section.id }}" class="text-sm">Uses Q&C's Quality Management System</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Temperature Monitoring</label>
                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label class="block text-sm font-medium text-gray-700 mb-2">Vendor</label>
                                                        <input formControlName="tempMonitoringVendor" pInputText pSize="large" class="w-full" placeholder="Amphenol Advanced Sensors">
                                                    </div>
                                                    <div>
                                                        <label class="block text-sm font-medium text-gray-700 mb-2">Report Frequency</label>
                                                        <select formControlName="tempMonitoringReportFrequency" pInputText pSize="large" class="w-full">
                                                            <option value="">Select frequency</option>
                                                            <option value="Weekly">Weekly</option>
                                                            <option value="Monthly">Monthly</option>
                                                            <option value="Annually">Annually</option>
                                                        </select>
                                                    </div>
                                                    <div class="md:col-span-2">
                                                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                            <div class="flex items-center gap-2">
                                                                <p-checkbox
                                                                    inputId="warehouse-automated-{{ section.id }}"
                                                                    formControlName="tempMonitoringAutomatedAlerts"
                                                                    [binary]="true"
                                                                />
                                                                <label for="warehouse-automated-{{ section.id }}" class="text-sm">Automated reports with alerts & alarms emailed</label>
                                                            </div>
                                                            <div class="flex items-center gap-2">
                                                                <p-checkbox
                                                                    inputId="warehouse-downloads-{{ section.id }}"
                                                                    formControlName="tempMonitoringClientDownloads"
                                                                    [binary]="true"
                                                                />
                                                                <label for="warehouse-downloads-{{ section.id }}" class="text-sm">Client downloads and sends</label>
                                                            </div>
                                                            <div class="flex items-center gap-2">
                                                                <p-checkbox
                                                                    inputId="warehouse-self-inspection-{{ section.id }}"
                                                                    formControlName="tempMonitoringSelfInspection"
                                                                    [binary]="true"
                                                                />
                                                                <label for="warehouse-self-inspection-{{ section.id }}" class="text-sm">Reviewed during Self Inspection</label>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Sanitation</label>
                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label class="block text-sm font-medium text-gray-700 mb-2">Performed By</label>
                                                        <input formControlName="sanitationPerformedBy" pInputText pSize="large" class="w-full" placeholder="Warehouse staff">
                                                    </div>
                                                    <div>
                                                        <label class="block text-sm font-medium text-gray-700 mb-2">Self Inspection Frequency</label>
                                                        <select formControlName="sanitationSelfInspectionFreq" pInputText pSize="large" class="w-full">
                                                            <option value="">Select frequency</option>
                                                            <option value="Monthly">Monthly</option>
                                                            <option value="Annually">Annually</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Pest Control</label>
                                                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label class="block text-sm font-medium text-gray-700 mb-2">Vendor</label>
                                                        <input formControlName="pestControlVendor" pInputText pSize="large" class="w-full" placeholder="Orkin">
                                                    </div>
                                                    <div>
                                                        <label class="block text-sm font-medium text-gray-700 mb-2">Self Inspection Frequency</label>
                                                        <select formControlName="pestControlSelfInspectionFreq" pInputText pSize="large" class="w-full">
                                                            <option value="">Select frequency</option>
                                                            <option value="Weekly">Weekly</option>
                                                            <option value="Bimonthly">Bimonthly</option>
                                                            <option value="Monthly">Monthly</option>
                                                            <option value="Reviewed during Self Inspection">Reviewed during Self Inspection</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="3" placeholder="Lynden provides short-dated report on a monthly basis to Jazz Canada. Lynden has a Jazz Client Manual that supplements their SOPs..."></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Shipping Form -->
                                    <div *ngSwitchCase="'shipping'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Direction *</label>
                                                <select formControlName="direction" pInputText pSize="large" class="w-full">
                                                    <option value="">Select direction</option>
                                                    <option value="Inbound">Inbound Shipping</option>
                                                    <option value="Outbound">Outbound Shipping</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Transportation Provider</label>
                                                <input formControlName="transportationProviderName" pInputText pSize="large" class="w-full" placeholder="ATS, DHL Global Forwarding, FedEx Custom Critical">
                                            </div>
                                            
                                            <div class="md:col-span-2">
                                                <div class="flex items-center gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="shipping-controlled-temp-{{ section.id }}"
                                                            formControlName="controlledTempShippingUsed"
                                                            [binary]="true"
                                                        />
                                                        <label for="shipping-controlled-temp-{{ section.id }}" class="text-sm font-medium text-gray-700">Controlled Temperature Shipping Used</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Container/Vehicle Type</label>
                                                <input formControlName="containerOrVehicleType" pInputText pSize="large" class="w-full" placeholder="Credo Cubes (validated) or temperature-controlled vehicle">
                                            </div>

                                            <div class="md:col-span-2">
                                                <div class="flex items-center gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="shipping-data-loggers-{{ section.id }}"
                                                            formControlName="tempDataLoggersUsed"
                                                            [binary]="true"
                                                        />
                                                        <label for="shipping-data-loggers-{{ section.id }}" class="text-sm font-medium text-gray-700">Temperature Data Loggers Used</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Logger Type</label>
                                                <input formControlName="loggerType" pInputText pSize="large" class="w-full" placeholder="LIBERO CB V4.32, Sensitech TempTale Ultra">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Logger Location</label>
                                                <select formControlName="loggerLocation" pInputText pSize="large" class="w-full">
                                                    <option value="">Select location</option>
                                                    <option value="Internal">Internal (inside container)</option>
                                                    <option value="External">External (outside container)</option>
                                                </select>
                                            </div>

                                            <div class="md:col-span-2">
                                                <div class="flex items-center gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="shipping-heated-{{ section.id }}"
                                                            formControlName="heatedServiceRequired"
                                                            [binary]="true"
                                                        />
                                                        <label for="shipping-heated-{{ section.id }}" class="text-sm font-medium text-gray-700">Heated Service Required</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="shipping-protect-freezing-{{ section.id }}"
                                                            formControlName="protectFromFreezingRequired"
                                                            [binary]="true"
                                                        />
                                                        <label for="shipping-protect-freezing-{{ section.id }}" class="text-sm font-medium text-gray-700">Protect from Freezing Required</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Heated Service Date Range</label>
                                                <input formControlName="heatedServiceDateRange" pInputText pSize="large" class="w-full" placeholder="November - March">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Logistics Contact Email</label>
                                                <input formControlName="logisticsContactEmail" pInputText pSize="large" class="w-full" placeholder="thusyk@lynden.com">
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Additional shipping notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Mandatory Problem Reporting Form -->
                                    <div *ngSwitchCase="'mandatory-problem-reporting'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Assessment Organization</label>
                                                <input formControlName="assessmentOrganization" pInputText pSize="large" class="w-full" placeholder="Jazz Pharmaceuticals">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Assessment Email</label>
                                                <input formControlName="assessmentEmail" pInputText pSize="large" class="w-full" placeholder="assessment@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Reporting to HC Organization</label>
                                                <input formControlName="reportingToHCOrganization" pInputText pSize="large" class="w-full" placeholder="Q&C">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Reporting to HC Email</label>
                                                <input formControlName="reportingToHCEmail" pInputText pSize="large" class="w-full" placeholder="hc.reports@qccompany.com">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="2" placeholder="Additional reporting notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Recall Process Form -->
                                    <div *ngSwitchCase="'recall'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Emergency Contact 1 Name</label>
                                                <input formControlName="emergencyContact1Name" pInputText pSize="large" class="w-full" placeholder="John Smith">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Emergency Contact 1 Email</label>
                                                <input formControlName="emergencyContact1Email" pInputText pSize="large" class="w-full" placeholder="john.smith@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Emergency Contact 2 Name</label>
                                                <input formControlName="emergencyContact2Name" pInputText pSize="large" class="w-full" placeholder="Jane Doe">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Emergency Contact 2 Email</label>
                                                <input formControlName="emergencyContact2Email" pInputText pSize="large" class="w-full" placeholder="jane.doe@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Reporting to HC Name</label>
                                                <input formControlName="reportingToHCName" pInputText pSize="large" class="w-full" placeholder="Q&C Representative">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Reporting to HC Email</label>
                                                <input formControlName="reportingToHCEmail" pInputText pSize="large" class="w-full" placeholder="hc.reports@qccompany.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Follow-up to HC Name</label>
                                                <input formControlName="followUpToHCName" pInputText pSize="large" class="w-full" placeholder="Follow-up Contact">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Follow-up to HC Email</label>
                                                <input formControlName="followUpToHCEmail" pInputText pSize="large" class="w-full" placeholder="followup@qccompany.com">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Quality Management System</label>
                                                <div class="flex gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="recall-own-qms-{{ section.id }}"
                                                            formControlName="hasOwnQMS"
                                                            [binary]="true"
                                                        />
                                                        <label for="recall-own-qms-{{ section.id }}" class="text-sm">Has their own Quality Management System</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="recall-qnc-qms-{{ section.id }}"
                                                            formControlName="usesQnCQMS"
                                                            [binary]="true"
                                                        />
                                                        <label for="recall-qnc-qms-{{ section.id }}" class="text-sm">Uses Q&C's Quality Management System</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">SOP Numbers</label>
                                                <input formControlName="sopNumbers" pInputText pSize="large" class="w-full" placeholder="JV-QDOC-100123, JV-QDOC-100124">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="3" placeholder="Emergency contact procedures and additional notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Temperature Excursion Form -->
                                    <div *ngSwitchCase="'temp-excursion'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">How Event Logged</label>
                                                <input formControlName="howEventLogged" pInputText pSize="large" class="w-full" placeholder="Email, System Alert, Manual Report">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Intake Organization</label>
                                                <input formControlName="intakeOrganization" pInputText pSize="large" class="w-full" placeholder="Lynden">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Intake Email</label>
                                                <input formControlName="intakeEmail" pInputText pSize="large" class="w-full" placeholder="tempexcursion@lynden.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Temperature Data Logger Email</label>
                                                <input formControlName="tempDataLoggerEmail" pInputText pSize="large" class="w-full" placeholder="data.logger@client.com">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Temperature Data Logger CC</label>
                                                <input formControlName="tempDataLoggerCC" pInputText pSize="large" class="w-full" placeholder="cc@client.com">
                                            </div>
                                            <div class="md:col-span-2">
                                                <div class="flex items-center gap-2 mb-4">
                                                    <p-checkbox
                                                        inputId="temp-excursion-qco-{{ section.id }}"
                                                        formControlName="qcoQualityAssessment"
                                                        [binary]="true"
                                                    />
                                                    <label for="temp-excursion-qco-{{ section.id }}" class="text-sm font-medium text-gray-700">QCO Quality Assessment Required</label>
                                                </div>
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="3" placeholder="Temperature excursion handling notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Warehouse Management Form -->
                                    <div *ngSwitchCase="'warehouse-management'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Status Control Primary</label>
                                                <input formControlName="statusControlPrimary" pInputText pSize="large" class="w-full" placeholder="Product Status">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">WMS System Name</label>
                                                <input formControlName="wmsSystemName" pInputText pSize="large" class="w-full" placeholder="Manhattan WMS">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Placard Control Reference</label>
                                                <input formControlName="placardControlRef" pInputText pSize="large" class="w-full" placeholder="Jazz Client Manual 3.9">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">New Product Setup Process</label>
                                                <input formControlName="newProductSetupProcess" pInputText pSize="large" class="w-full" placeholder="Jazz Client Manual 3.2">
                                            </div>
                                            
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Storage Types Available</label>
                                                <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-ambient-15-30-{{ section.id }}"
                                                            formControlName="storageAmbient15_30C"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-ambient-15-30-{{ section.id }}" class="text-sm">Ambient (15-30°C)</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-ambient-15-25-{{ section.id }}"
                                                            formControlName="storageAmbient15_25C"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-ambient-15-25-{{ section.id }}" class="text-sm">Ambient (15-25°C)</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-cold-chain-{{ section.id }}"
                                                            formControlName="storageColdChain2_8C"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-cold-chain-{{ section.id }}" class="text-sm">Cold Chain (2-8°C)</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-aerosol-{{ section.id }}"
                                                            formControlName="storageAerosolCage"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-aerosol-{{ section.id }}" class="text-sm">Aerosol Cage</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-controlled-drug-{{ section.id }}"
                                                            formControlName="storageControlledDrugCage"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-controlled-drug-{{ section.id }}" class="text-sm">Controlled Drug Cage</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Other Storage Description</label>
                                                <input formControlName="storageOtherDesc" pInputText pSize="large" class="w-full" placeholder="Describe other storage types">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Product Tracking Unit</label>
                                                <select formControlName="productTrackingUnit" pInputText pSize="large" class="w-full">
                                                    <option value="">Select tracking unit</option>
                                                    <option value="Case">Case</option>
                                                    <option value="Pallet">Pallet</option>
                                                    <option value="Unit">Unit</option>
                                                    <option value="Lot">Lot</option>
                                                </select>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">WMS Screenshots</label>
                                                <div class="flex gap-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-screenshot-receipt-{{ section.id }}"
                                                            formControlName="wmsScreenshotOnReceipt"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-screenshot-receipt-{{ section.id }}" class="text-sm">Screenshot on Receipt</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="wms-screenshot-disposition-{{ section.id }}"
                                                            formControlName="wmsScreenshotOnDisposition"
                                                            [binary]="true"
                                                        />
                                                        <label for="wms-screenshot-disposition-{{ section.id }}" class="text-sm">Screenshot on Disposition</label>
                                                    </div>
                                                </div>
                                            </div>

                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="3" placeholder="Additional warehouse management notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Medical Device Release Form -->
                                    <div *ngSwitchCase="'medical-device-release'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Device Class</label>
                                                <select formControlName="deviceClass" pInputText pSize="large" class="w-full">
                                                    <option value="">Select device class</option>
                                                    <option value="Class I">Class I</option>
                                                    <option value="Class II">Class II</option>
                                                    <option value="Class III">Class III</option>
                                                    <option value="Class IV">Class IV</option>
                                                </select>
                                            </div>
                                            <div class="md:col-span-2">
                                                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="device-quarantine-{{ section.id }}"
                                                            formControlName="receivedIntoQuarantine"
                                                            [binary]="true"
                                                        />
                                                        <label for="device-quarantine-{{ section.id }}" class="text-sm">Received into Quarantine</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="device-verification-{{ section.id }}"
                                                            formControlName="verificationByQnCRequired"
                                                            [binary]="true"
                                                        />
                                                        <label for="device-verification-{{ section.id }}" class="text-sm">Verification by Q&C Required</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="device-destruction-{{ section.id }}"
                                                            formControlName="destructionApprovedByQnC"
                                                            [binary]="true"
                                                        />
                                                        <label for="device-destruction-{{ section.id }}" class="text-sm">Destruction Approved by Q&C</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Comments</label>
                                                <textarea formControlName="comments" pInputText pSize="large" class="w-full" rows="3" placeholder="Medical device release comments"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Returns Process Form -->
                                    <div *ngSwitchCase="'returns'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div class="md:col-span-2">
                                                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="returns-no-return-sterile-{{ section.id }}"
                                                            formControlName="noReturnPolicyForSterile"
                                                            [binary]="true"
                                                        />
                                                        <label for="returns-no-return-sterile-{{ section.id }}" class="text-sm">No Return Policy for Sterile Products</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="returns-allow-return-{{ section.id }}"
                                                            formControlName="allowReturnToStock"
                                                            [binary]="true"
                                                        />
                                                        <label for="returns-allow-return-{{ section.id }}" class="text-sm">Allow Return to Stock</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="returns-temp-excursion-{{ section.id }}"
                                                            formControlName="tempExcursionAssociated"
                                                            [binary]="true"
                                                        />
                                                        <label for="returns-temp-excursion-{{ section.id }}" class="text-sm">Temperature Excursion Associated</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="returns-damage-expired-{{ section.id }}"
                                                            formControlName="damageExpiredShortDated"
                                                            [binary]="true"
                                                        />
                                                        <label for="returns-damage-expired-{{ section.id }}" class="text-sm">Damage/Expired/Short-Dated</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Returns Form Used Reference</label>
                                                <input formControlName="returnsFormUsedRef" pInputText pSize="large" class="w-full" placeholder="Jazz Returns Form v2.1">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="3" placeholder="Returns process notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Destruction Process Form -->
                                    <div *ngSwitchCase="'destruction'" [formGroup]="section.form">
                                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-4">Approval Requirements</label>
                                                <div class="flex gap-4 mb-4">
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="destruction-qnc-only-{{ section.id }}"
                                                            formControlName="approvedByQnCOnly"
                                                            [binary]="true"
                                                        />
                                                        <label for="destruction-qnc-only-{{ section.id }}" class="text-sm">Approved by Q&C Only</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="destruction-qnc-client-{{ section.id }}"
                                                            formControlName="approvedByQnCAndClient"
                                                            [binary]="true"
                                                        />
                                                        <label for="destruction-qnc-client-{{ section.id }}" class="text-sm">Approved by Q&C and Client</label>
                                                    </div>
                                                    <div class="flex items-center gap-2">
                                                        <p-checkbox
                                                            inputId="destruction-certificate-{{ section.id }}"
                                                            formControlName="certificateOfDestructionReq"
                                                            [binary]="true"
                                                        />
                                                        <label for="destruction-certificate-{{ section.id }}" class="text-sm">Certificate of Destruction Required</label>
                                                    </div>
                                                </div>
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Warehouse Damage Report Reference</label>
                                                <input formControlName="warehouseDamageReportRef" pInputText pSize="large" class="w-full" placeholder="Damage Report Form v1.2">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Product on Hold Report Details</label>
                                                <input formControlName="productOnHoldReportDetails" pInputText pSize="large" class="w-full" placeholder="Hold Report Format">
                                            </div>
                                            <div>
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Short-Dated Report Details</label>
                                                <input formControlName="shortDatedReportDetails" pInputText pSize="large" class="w-full" placeholder="Short-Dated Report Format">
                                            </div>
                                            <div class="md:col-span-2">
                                                <label class="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                                                <textarea formControlName="notes" pInputText pSize="large" class="w-full" rows="3" placeholder="Destruction process notes"></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- Default Form for other types -->
                                    <div *ngSwitchDefault>
                                        <div class="text-center py-8 text-gray-500">
                                            <p>Form configuration for {{ section.type }} will be implemented here</p>
                                            <p class="text-sm mt-2">This section would contain specific fields for {{ section.type }} configuration</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Add Configuration Section Button -->
                    <div class="bg-white rounded-lg border-1 border-dashed border-gray-300 shadow-qc p-10 text-center hover:border-lime-300 hover:bg-lime-50 transition-all duration-300 cursor-pointer"
                         (click)="openAddSectionDialog()">
                        <div class="w-16 h-16 bg-lime-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg class="w-8 h-8 text-lime-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/>
                            </svg>
                        </div>
                        <h3 class="text-lg font-bold mb-2">Add Configuration Section</h3>
                        <p class="opacity-50">Add additional sections like Products, Organizations, Sites, Contacts, and more to customize your Client Information Record</p>
                    </div>
                </form>
            </div>

            <!-- Navigation Menu Component -->
            <qc-form-navigation 
                *ngIf="currentStep() === 'form'"
                [items]="navigationItems()"
                [topOffset]="107"
                (itemClick)="onNavigationClick($event)">
            </qc-form-navigation>
        </div>
    `,
})
export class ClientInformationRecordFormComponent implements OnInit, OnDestroy {
    clientForm!: FormGroup;
    clientRecord = signal<ClientRecordDetails | null>(null);
    licensableActivities = signal<LicensableActivity[]>([]);
    configurationSections = signal<ConfigurationSection[]>([]);
    dynamicSections = signal<DynamicFormSection[]>([]);
    navigationItems = signal<NavigationItem[]>([]);
    recordId = signal<number>(0);
    isNew = signal<boolean>(false);
    currentStep = signal<'selection' | 'form'>('selection');

    dragEnabled = true;
    private destroy$ = new Subject<void>();
    private observer?: IntersectionObserver;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private formBuilder: FormBuilder,
        private dialog: Dialog
    ) {
        this.initializeForm();
        this.initializeConfigurationSections();
    }

    ngOnInit(): void {
        this.route.params.subscribe(params => {
            if (params['id']) {
                const id = parseInt(params['id']);
                this.recordId.set(id);
                this.isNew.set(false);
                this.currentStep.set('form');
                this.loadClientRecord(id);
            } else {
                this.isNew.set(true);
                this.currentStep.set('selection');
                this.loadEmptyRecord();
            }
        });

        this.setupScrollListener();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
        if (this.observer) {
            this.observer.disconnect();
        }
    }

    private setupScrollListener(): void {
        setTimeout(() => {
            if (this.currentStep() === 'form') {
                this.updateNavigationItems();
                this.setupIntersectionObserver();
            }
        }, 100);
    }

    private updateNavigationItems(): void {
        const items: NavigationItem[] = [
            {
                id: 'section-basic-information',
                title: 'Basic Information',
                isActive: false
            },
            {
                id: 'section-services-overview',
                title: 'Services & Overview',
                isActive: false
            },
            {
                id: 'section-licensable-activities',
                title: 'Licensable Activities',
                isActive: false
            }
        ];

        this.dynamicSections().forEach(section => {
            items.push({
                id: `section-${section.id}`,
                title: section.title,
                isActive: false
            });
        });

        this.navigationItems.set(items);
    }

    private setupIntersectionObserver(): void {
        if (this.observer) {
            this.observer.disconnect();
        }

        const options = {
            root: null,
            rootMargin: '-80px 0px -70% 0px',
            threshold: 0.1
        };

        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.updateActiveSection(entry.target.id);
                }
            });
        }, options);

        setTimeout(() => {
            this.navigationItems().forEach(navItem => {
                const element = document.getElementById(navItem.id);
                if (element && this.observer) {
                    this.observer.observe(element);
                }
            });
        }, 200);
    }

    private updateActiveSection(sectionId: string): void {
        const items = this.navigationItems();
        items.forEach(item => {
            item.isActive = item.id === sectionId;
        });
        this.navigationItems.set([...items]);
    }

    onNavigationClick(sectionId: string): void {
        const element = document.getElementById(sectionId);

        if (element) {
            const headerOffset = 100;
            const elementPosition = element.offsetTop;
            const offsetPosition = elementPosition - headerOffset;
            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
        }
    }

    selectImportFromPdf(): void {
        alert('PDF import functionality will be implemented in the future. This will allow you to upload an existing CIR PDF and automatically extract all the data using AI.');
        console.log('PDF import selected - functionality to be implemented');
    }

    selectManualEntry(): void {
        this.currentStep.set('form');
        setTimeout(() => {
            this.setupScrollListener();
        }, 100);
    }

    getHeaderTitle(): string {
        if (this.currentStep() === 'selection') {
            return 'Create Client Information Record';
        }
        return this.isNew() ? 'Create New Client Information Record' : 'Edit Client Information Record';
    }

    private initializeForm(): void {
        this.clientForm = this.formBuilder.group({
            documentNumber: ['', Validators.required],
            clientName: ['', Validators.required],
            clientAddress: [''],
            clientWebsite: [''],
            asOfDate: ['', Validators.required],
            servicesProvidedByQC: [''],
            generalOverviewNotes: [''],
            qualityManualRef: ['']
        });
    }

    private initializeConfigurationSections(): void {
        this.configurationSections.set([
            {
                id: 'products',
                title: 'Products',
                description: 'Pharmaceutical product information',
                icon: 'medication',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'organizations',
                title: 'Organizations',
                description: 'Importers, MAH, distributors, 3PL',
                icon: 'business',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'sites',
                title: 'Manufacturing Sites',
                description: 'Fabricators, packagers, testers',
                icon: 'factory',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'contacts',
                title: 'Key Contacts',
                description: 'Personnel information',
                icon: 'contacts',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'disposition',
                title: 'Disposition Process',
                description: 'Lot release and approval workflows',
                icon: 'check_circle',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'hc-lot-release',
                title: 'Health Canada Lot Release',
                description: 'HC submission requirements',
                icon: 'flag',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'complaints',
                title: 'Complaints Process',
                description: 'Intake and investigation procedures',
                icon: 'report_problem',
                hasData: false,
                count: 0,
                allowMultiple: false
            },
            {
                id: 'pharmacovigilance',
                title: 'Pharmacovigilance',
                description: 'Adverse event reporting',
                icon: 'health_and_safety',
                hasData: false,
                count: 0,
                allowMultiple: false
            },
            {
                id: 'mandatory-problem-reporting',
                title: 'Mandatory Problem Reporting',
                description: 'Problem reporting processes',
                icon: 'campaign',
                hasData: false,
                count: 0,
                allowMultiple: false
            },
            {
                id: 'recall',
                title: 'Recall Process',
                description: 'Emergency contacts and procedures',
                icon: 'emergency',
                hasData: false,
                count: 0,
                allowMultiple: false
            },
            {
                id: 'temp-excursion',
                title: 'Temperature Excursion',
                description: 'Post-release temperature handling',
                icon: 'thermostat',
                hasData: false,
                count: 0,
                allowMultiple: false
            },
            {
                id: 'warehouse',
                title: 'Warehouse Details',
                description: '3PL operations and monitoring',
                icon: 'warehouse',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'warehouse-management',
                title: 'Warehouse Product Management',
                description: 'WMS and product tracking',
                icon: 'inventory_2',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'medical-device-release',
                title: 'Medical Device Release',
                description: 'Device verification processes',
                icon: 'medical_services',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'shipping',
                title: 'Shipping Config',
                description: 'Logistics and data loggers',
                icon: 'local_shipping',
                hasData: false,
                count: 0,
                allowMultiple: true
            },
            {
                id: 'returns',
                title: 'Returns Process',
                description: 'Product return handling',
                icon: 'keyboard_return',
                hasData: false,
                count: 0,
                allowMultiple: false
            },
            {
                id: 'destruction',
                title: 'Destruction Process',
                description: 'Product destruction procedures',
                icon: 'delete_forever',
                hasData: false,
                count: 0,
                allowMultiple: false
            }
        ]);
    }

    private createFormForType(type: string): FormGroup {
        switch (type) {
            case 'products':
                return this.formBuilder.group({
                    productName: ['', Validators.required],
                    alternateName: [''],
                    approvalLaunchNotes: [''],
                    discontinuationNotes: ['']
                });
            case 'organizations':
                return this.formBuilder.group({
                    organizationName: ['', Validators.required],
                    organizationType: ['', Validators.required],
                    address: [''],
                    delNumber: [''],
                    nhpSiteLicence: [''],
                    mdelNumber: [''],
                    dealersLicence: [''],
                    notes: ['']
                });
            case 'sites':
                return this.formBuilder.group({
                    siteName: ['', Validators.required],
                    address: [''],
                    country: [''],
                    del: [false],
                    nhpSiteLicence: [false],
                    mdel: [false],
                    controlledDrugNarcoticLicence: [false],
                    precursor: [false],
                    isMRA: [false],
                    testingServiceAPI: [false],
                    testingServiceID: [false],
                    testingServiceConfirmatory: [false],
                    confirmatoryTestReleaseHold: [false],
                    specialLabNotes: [''],
                    notes: ['']
                });
            case 'contacts':
                return this.formBuilder.group({
                    fullName: ['', Validators.required],
                    positionTitle: [''],
                    email: ['', Validators.email],
                    phone: [''],
                    context: [''],
                    roleDescription: ['']
                });
            case 'disposition':
                return this.formBuilder.group({
                    samplingRequired: [false],
                    samplingNotes: [''],
                    packagingInspectionByQnC: [false],
                    testSampleRequiresDatalogger: [false],
                    sampleRequestEmailTo: [''],
                    sampleRequestEmailCC: [''],
                    releaseNotificationFormat: [''],
                    approvalEmailTo: [''],
                    approvalEmailCC: [''],
                    assessmentNotes: ['']
                });
            case 'hc-lot-release':
                return this.formBuilder.group({
                    productName: ['', Validators.required],
                    submittedBy: ['', Validators.required],
                    submissionEmailTo: [''],
                    groupNumber: [''],
                    notes: ['']
                });
            case 'complaints':
                return this.formBuilder.group({
                    intakeReportOrganization: [''],
                    intakeReportEmail: [''],
                    intakeReportPhone: [''],
                    firstProvidedToEmail: [''],
                    qncReceivesFromEmail: [''],
                    qncSendsToEmail: [''],
                    reconciliationRequired: [false],
                    reconciliationFrequency: [''],
                    investigationReportFrom: [''],
                    sopNumber: [''],
                    sopRevision: [''],
                    sopTitle: [''],
                    notes: ['']
                });
            case 'pharmacovigilance':
                return this.formBuilder.group({
                    aeAssessmentOrganization: [''],
                    aeReportingEmail: [''],
                    pmsOrganization: [''],
                    pmsEmail: [''],
                    literatureSearchOrganization: [''],
                    sopNumber: [''],
                    sopRevision: [''],
                    sopTitle: [''],
                    notes: ['']
                });
            case 'mandatory-problem-reporting':
                return this.formBuilder.group({
                    assessmentOrganization: [''],
                    assessmentEmail: [''],
                    reportingToHCOrganization: [''],
                    reportingToHCEmail: [''],
                    notes: ['']
                });
            case 'recall':
                return this.formBuilder.group({
                    emergencyContact1Name: [''],
                    emergencyContact1Email: [''],
                    emergencyContact2Name: [''],
                    emergencyContact2Email: [''],
                    reportingToHCName: [''],
                    reportingToHCEmail: [''],
                    followUpToHCName: [''],
                    followUpToHCEmail: [''],
                    hasOwnQMS: [false],
                    usesQnCQMS: [false],
                    sopNumbers: [''],
                    notes: ['']
                });
            case 'temp-excursion':
                return this.formBuilder.group({
                    howEventLogged: [''],
                    intakeOrganization: [''],
                    intakeEmail: [''],
                    tempDataLoggerEmail: [''],
                    tempDataLoggerCC: [''],
                    qcoQualityAssessment: [false],
                    notes: ['']
                });
            case 'warehouse':
                return this.formBuilder.group({
                    warehouseName: ['', Validators.required],
                    address: [''],
                    del: [false],
                    nhpSiteLicence: [false],
                    mdel: [false],
                    dealersLicence: [false],
                    clientImporterDELAnnex: [false],
                    hasOwnQMS: [false],
                    usesQnCQMS: [false],
                    tempMonitoringVendor: [''],
                    tempMonitoringReportFrequency: [''],
                    tempMonitoringAutomatedAlerts: [false],
                    tempMonitoringClientDownloads: [false],
                    tempMonitoringSelfInspection: [false],
                    sanitationPerformedBy: [''],
                    sanitationSelfInspectionFreq: [''],
                    pestControlVendor: [''],
                    pestControlSelfInspectionFreq: [''],
                    notes: ['']
                });
            case 'warehouse-management':
                return this.formBuilder.group({
                    statusControlPrimary: [''],
                    wmsSystemName: [''],
                    placardControlRef: [''],
                    newProductSetupProcess: [''],
                    storageAmbient15_30C: [false],
                    storageAmbient15_25C: [false],
                    storageColdChain2_8C: [false],
                    storageAerosolCage: [false],
                    storageControlledDrugCage: [false],
                    storageOtherDesc: [''],
                    productTrackingUnit: [''],
                    wmsScreenshotOnReceipt: [false],
                    wmsScreenshotOnDisposition: [false],
                    notes: ['']
                });
            case 'medical-device-release':
                return this.formBuilder.group({
                    deviceClass: [''],
                    receivedIntoQuarantine: [false],
                    verificationByQnCRequired: [false],
                    destructionApprovedByQnC: [false],
                    comments: ['']
                });
            case 'shipping':
                return this.formBuilder.group({
                    direction: ['', Validators.required],
                    controlledTempShippingUsed: [false],
                    containerOrVehicleType: [''],
                    tempDataLoggersUsed: [false],
                    loggerType: [''],
                    loggerLocation: [''],
                    heatedServiceRequired: [false],
                    heatedServiceDateRange: [''],
                    protectFromFreezingRequired: [false],
                    transportationProviderName: [''],
                    logisticsContactEmail: [''],
                    notes: ['']
                });
            case 'returns':
                return this.formBuilder.group({
                    noReturnPolicyForSterile: [false],
                    allowReturnToStock: [false],
                    returnsFormUsedRef: [''],
                    tempExcursionAssociated: [false],
                    damageExpiredShortDated: [false],
                    notes: ['']
                });
            case 'destruction':
                return this.formBuilder.group({
                    approvedByQnCOnly: [false],
                    approvedByQnCAndClient: [false],
                    warehouseDamageReportRef: [''],
                    productOnHoldReportDetails: [''],
                    shortDatedReportDetails: [''],
                    certificateOfDestructionReq: [false],
                    notes: ['']
                });
            default:
                return this.formBuilder.group({
                    notes: ['']
                });
        }
    }

    openAddSectionDialog(): void {
        const dialogRef = this.dialog.open(AddConfigurationSectionDialogComponent, {
            width: '900px',
            data: {
                configurationSections: this.configurationSections()
            }
        });

        dialogRef.closed.subscribe((result: unknown) => {
            const selectedSectionId = result as string | undefined;
            if (selectedSectionId) {
                this.addConfigurationSection(selectedSectionId);
            }
        });
    }

    addConfigurationSection(type: string): void {
        const section = this.configurationSections().find(s => s.id === type);
        if (!section) return;

        if (!section.allowMultiple && section.count > 0) {
            return;
        }

        const sectionCount = this.dynamicSections().filter(s => s.type === type).length + 1;
        const newSection: DynamicFormSection = {
            id: `${type}_${Date.now()}`,
            type: type,
            title: `${section.title} #${sectionCount}`,
            form: this.createFormForType(type),
            isExpanded: true
        };

        this.dynamicSections.update(sections => [...sections, newSection]);
        this.updateConfigurationCounts();
        this.updateNavigationItems();

        setTimeout(() => {
            this.setupIntersectionObserver();
            const newSectionElement = document.getElementById(`section-${newSection.id}`);
            if (newSectionElement) {
                this.onNavigationClick(`section-${newSection.id}`);
                newSectionElement.classList.add('section-highlight');
                setTimeout(() => {
                    newSectionElement.classList.remove('section-highlight');
                }, 2000);
            }
        }, 100);
    }

    removeSection(index: number): void {
        if (confirm('Are you sure you want to remove this section?')) {
            this.dynamicSections.update(sections => sections.filter((_, i) => i !== index));
            this.updateConfigurationCounts();
            this.updateNavigationItems();
            setTimeout(() => {
                this.setupIntersectionObserver();
            }, 100);
        }
    }

    toggleSection(index: number): void {
        this.dynamicSections.update(sections => {
            const updated = [...sections];
            updated[index].isExpanded = !updated[index].isExpanded;
            return updated;
        });
    }

    private updateConfigurationCounts(): void {
        const sections = this.configurationSections();
        const dynamicSections = this.dynamicSections();

        sections.forEach(section => {
            const count = dynamicSections.filter(ds => ds.type === section.id).length;
            section.count = count;
            section.hasData = count > 0;
        });

        this.configurationSections.set([...sections]);
    }

    private loadClientRecord(id: number): void {
        this.clientRecord.set(mockClientRecordDetails);
        this.licensableActivities.set([...mockLicensableActivities]);
        this.populateForm(mockClientRecordDetails);
        this.loadExistingDataAsSections();
    }

    private loadExistingDataAsSections(): void {
        const record = this.clientRecord();
        if (!record) return;

        const sections: DynamicFormSection[] = [];

        record.products.forEach((product, index) => {
            const form = this.createFormForType('products');
            form.patchValue(product);
            sections.push({
                id: `products_${product.productId}`,
                type: 'products',
                title: `Product #${index + 1} - ${product.productName}`,
                form: form,
                isExpanded: false
            });
        });

        record.organizations.forEach((org, index) => {
            const form = this.createFormForType('organizations');
            form.patchValue(org);
            sections.push({
                id: `organizations_${org.organizationId}`,
                type: 'organizations',
                title: `Organization #${index + 1} - ${org.organizationName}`,
                form: form,
                isExpanded: false
            });
        });

        record.contacts.forEach((contact, index) => {
            const form = this.createFormForType('contacts');
            form.patchValue(contact);
            sections.push({
                id: `contacts_${contact.contactId}`,
                type: 'contacts',
                title: `Contact #${index + 1} - ${contact.fullName}`,
                form: form,
                isExpanded: false
            });
        });

        if (record.dispositionConfig) {
            const form = this.createFormForType('disposition');
            form.patchValue(record.dispositionConfig);
            sections.push({
                id: `disposition_${record.dispositionConfig.dispositionConfigId}`,
                type: 'disposition',
                title: 'Disposition Process Configuration',
                form: form,
                isExpanded: false
            });
        }

        this.dynamicSections.set(sections);
        this.updateConfigurationCounts();
        this.updateNavigationItems();
    }

    private loadEmptyRecord(): void {
        this.clientRecord.set(null);
        this.licensableActivities.set([
            {
                recordActivityId: 0,
                recordId: 0,
                activityType: 'Importer',
                isSelected: false,
                productStorageDetail: ''
            },
            {
                recordActivityId: 0,
                recordId: 0,
                activityType: 'OTC Drug',
                isSelected: false,
                productStorageDetail: ''
            },
            {
                recordActivityId: 0,
                recordId: 0,
                activityType: 'Prescription Drug',
                isSelected: false,
                productStorageDetail: ''
            },
            {
                recordActivityId: 0,
                recordId: 0,
                activityType: 'Controlled Drug',
                isSelected: false,
                productStorageDetail: ''
            },
            {
                recordActivityId: 0,
                recordId: 0,
                activityType: 'Medical Device',
                isSelected: false,
                productStorageDetail: ''
            },
            {
                recordActivityId: 0,
                recordId: 0,
                activityType: 'Natural Health Product',
                isSelected: false,
                productStorageDetail: ''
            }
        ]);
    }

    private populateForm(record: ClientRecordDetails): void {
        this.clientForm.patchValue({
            documentNumber: record.documentNumber,
            clientName: record.clientName,
            clientAddress: record.clientAddress,
            clientWebsite: record.clientWebsite,
            asOfDate: record.asOfDate,
            servicesProvidedByQC: record.servicesProvidedByQC,
            generalOverviewNotes: record.generalOverviewNotes,
            qualityManualRef: record.qualityManualRef
        });
    }

    saveRecord(): void {
        if (this.clientForm.valid) {
            const formData = this.clientForm.value;
            const selectedActivities = this.licensableActivities().filter(a => a.isSelected);
            const dynamicSectionData = this.dynamicSections().map(section => ({
                type: section.type,
                data: section.form.value
            }));

            console.log('Saving client record:', {
                ...formData,
                licensableActivities: selectedActivities,
                configurationSections: dynamicSectionData
            });

            alert(`Client Information Record saved successfully! Saved ${this.dynamicSections().length} configuration sections.`);

            if (this.isNew()) {
                this.router.navigate(['/clients/records']);
            } else {
                this.router.navigate(['/clients/records', this.recordId()]);
            }
        } else {
            this.markFormGroupTouched();
        }
    }

    cancelEdit(): void {
        if (this.isNew()) {
            this.router.navigate(['/clients/records']);
        } else {
            this.router.navigate(['/clients/records', this.recordId()]);
        }
    }

    private markFormGroupTouched(): void {
        Object.keys(this.clientForm.controls).forEach(key => {
            const control = this.clientForm.get(key);
            control?.markAsTouched();
        });
    }

    toggleActivity(index: number, event: CheckboxChangeEvent): void {
        const activities = this.licensableActivities();
        activities[index].isSelected = event.checked;
        if (!event.checked) {
            activities[index].productStorageDetail = '';
        }
        this.licensableActivities.set([...activities]);
    }

    updateStorageDetail(index: number, event: Event): void {
        const target = event.target as HTMLSelectElement;
        const activities = this.licensableActivities();
        activities[index].productStorageDetail = target.value;
        this.licensableActivities.set([...activities]);
    }

    drop(event: CdkDragDrop<DynamicFormSection[]>): void {
        const sections = this.dynamicSections();
        moveItemInArray(sections, event.previousIndex, event.currentIndex);
        this.dynamicSections.set([...sections]);
        this.updateNavigationItems();
        setTimeout(() => {
            this.setupIntersectionObserver();
        }, 100);
    }
}