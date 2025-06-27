import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-organizations-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Organization Name *
                                </label>
                                <input
                                    pInputText
                                    formControlName="organizationName"
                                    placeholder="Enter organization name"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('organizationName')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('organizationName')" class="error-message">
                                    {{ getFieldError('organizationName') }}
                                </div>
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Organization Type *
                                </label>
                                <select
                                    formControlName="organizationType"
                                    class="w-full border border-gray-300 rounded-md px-3 py-2"
                                    [class.ng-invalid]="hasFieldError('organizationType')"
                                    [disabled]="isReadOnly"
                                >
                                    <option value="">Select type</option>
                                    <option value="Importer">Importer</option>
                                    <option value="Distributor">Distributor</option>
                                    <option value="MAH">MAH</option>
                                    <option value="3PL">3PL</option>
                                    <option value="Client">Client</option>
                                </select>
                                <div *ngIf="getFieldError('organizationType')" class="error-message">
                                    {{ getFieldError('organizationType') }}
                                </div>
                            </div>

                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Address
                                </label>
                                <textarea
                                    pTextarea
                                    formControlName="address"
                                    placeholder="Complete address"
                                    rows="2"
                                    class="w-full"
                                    [readonly]="isReadOnly">
                                </textarea>
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    DEL Number
                                </label>
                                <input
                                    pInputText
                                    formControlName="delNumber"
                                    placeholder="Drug Establishment Licence Number"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    NHP Site Licence
                                </label>
                                <input
                                    pInputText
                                    formControlName="nhpSiteLicence"
                                    placeholder="Natural Health Product Site Licence"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    MDEL Number
                                </label>
                                <input
                                    pInputText
                                    formControlName="mdelNumber"
                                    placeholder="Medical Device Establishment Licence"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Dealer's Licence
                                </label>
                                <input
                                    pInputText
                                    formControlName="dealersLicence"
                                    placeholder="Dealer's licence number"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div class="md:col-span-2">
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Notes
                                </label>
                                <textarea
                                    pTextarea
                                    formControlName="notes"
                                    placeholder="Additional notes"
                                    rows="2"
                                    class="w-full"
                                    [readonly]="isReadOnly">
                                </textarea>
                            </div>
                        </div>
                    </form>
        </div>
    `,
    styles: [`
        .form-field > * + * {
            margin-top: 0.25rem;
        }
        
        
    `]
})
export class OrganizationsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.ORGANIZATIONS;

    createForm(): FormGroup {
        return this.fb.group({
            organizationName: ['', [Validators.required, Validators.maxLength(255)]],
            organizationType: ['', [Validators.required]],
            address: ['', [Validators.maxLength(500)]],
            delNumber: ['', [Validators.maxLength(100)]],
            nhpSiteLicence: ['', [Validators.maxLength(100)]],
            mdelNumber: ['', [Validators.maxLength(100)]],
            dealersLicence: ['', [Validators.maxLength(100)]],
            notes: ['', [Validators.maxLength(1000)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 