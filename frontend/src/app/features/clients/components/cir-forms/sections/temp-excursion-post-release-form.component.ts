import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DropdownModule } from 'primeng/dropdown';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

interface TempExcursionPostReleaseConfig {
    howEventLogged: string;
    intakeOrganizationId: string;
    clientQaContactEmail: string;
    clientProcedureRef: string;
    notes: string;
}

@Component({
    selector: 'qc-temp-excursion-post-release-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule,
        TextareaModule,
        DropdownModule
    ],
    template: `
        <div class="space-y-6">

                    <form [formGroup]="form" class="space-y-6">
                        <!-- Event Logging -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Event Logging</h4>
                            
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    How Event is Logged
                                    <span class="text-red-500">*</span>
                                </label>
                                <p-dropdown
                                    formControlName="howEventLogged"
                                    [options]="eventLoggingOptions"
                                    optionLabel="label"
                                    optionValue="value"
                                    placeholder="Select how the event is logged"
                                    class="w-full"
                                    [disabled]="isReadOnly">
                                </p-dropdown>
                                <div class="text-xs text-gray-500 mt-1">
                                    Choose whether temperature excursions are logged as complaints or deviations
                                </div>
                            </div>
                        </div>

                        <!-- Intake Organization -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Intake Organization</h4>
                            
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    Intake Organization
                                </label>
                                <input
                                    pInputText
                                    formControlName="intakeOrganizationId"
                                    placeholder="Organization ID responsible for intake"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                                <div class="text-xs text-gray-500 mt-1">
                                    This will be linked to organizations when they are created
                                </div>
                            </div>
                        </div>

                        <!-- Client QA Contact -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Client QA Contact</h4>
                            
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    Client QA Contact Email
                                </label>
                                <input
                                    pInputText
                                    formControlName="clientQaContactEmail"
                                    type="email"
                                    placeholder="client.qa@example.com"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('clientQaContactEmail')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('clientQaContactEmail')" class="error-message">
                                    {{ getFieldError('clientQaContactEmail') }}
                                </div>
                                <div class="text-xs text-gray-500 mt-1">
                                    Email address for client QA team to receive excursion notifications
                                </div>
                            </div>
                        </div>

                        <!-- Client Procedure -->
                        <div class="border-b pb-6">
                            <h4 class="text-lg font-medium text-gray-800 mb-4">Client Procedure</h4>
                            
                            <div class="form-field">
                                <label class="block  font-medium text-gray-700 mb-1">
                                    Client Procedure Reference
                                </label>
                                <input
                                    pInputText
                                    formControlName="clientProcedureRef"
                                    placeholder="e.g., ACME-QA-SOP-123"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                                <div class="text-xs text-gray-500 mt-1">
                                    Reference to client's internal procedure for handling temperature excursions
                                </div>
                            </div>
                        </div>

                        <!-- Notes -->
                        <div class="form-field">
                            <label class="block  font-medium text-gray-700 mb-1">
                                Process Notes
                            </label>
                            <textarea
                                pTextarea
                                formControlName="notes"
                                placeholder="Additional notes about temperature excursion post-release process (e.g., '3PL deviations and CAPA process', specific procedures, or special considerations)"
                                rows="4"
                                class="w-full"
                                [readonly]="isReadOnly">
                            </textarea>
                        </div>

                    </form>
        </div>
    `,
    styles: [`
        .form-field > * + * {
            margin-top: 0.25rem;
        }
        
        .error-message {
            color: #f43f5e;
            font-size: 0.75rem;
            margin-top: 0.25rem;
        }
    `]
})
export class TempExcursionPostReleaseFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.TEMP_EXCURSION_POST_RELEASE;

    eventLoggingOptions = [
        { label: 'Complaint', value: 'Complaint' },
        { label: 'Deviation', value: 'Deviation' }
    ];

    createForm(): FormGroup {
        return this.fb.group({
            howEventLogged: [''],
            intakeOrganizationId: [''],
            clientQaContactEmail: ['', [Validators.email]],
            clientProcedureRef: [''],
            notes: ['']
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 