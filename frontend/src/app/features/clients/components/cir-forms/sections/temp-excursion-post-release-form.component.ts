import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { DropdownModule } from 'primeng/dropdown';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { OrganizationSelectorComponent } from '../../../../../shared/components/entity-selection';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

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
        DropdownModule,
        OrganizationSelectorComponent,
    ],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <!-- Event Logging -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Event Logging</h4>

                    <div class="form-field">
                        <label class="block text-sm mb-1">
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
                            [disabled]="isReadOnly"
                        >
                        </p-dropdown>
                        <div class="text-xs text-gray-500 mt-1">
                            Choose whether temperature excursions are logged as complaints or deviations
                        </div>
                    </div>
                </div>

                <!-- Intake Organization -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Intake Organization</h4>

                    <qc-organization-selector
                        label="Intake Organization"
                        [disabled]="isReadOnly"
                        [useInlineForm]="true"
                        [showCreateButton]="true"
                        [initialValue]="initialOrganization"
                        (organizationSelected)="onOrganizationSelected($event)"
                        (organizationCleared)="onOrganizationCleared()"
                        (organizationCreated)="onOrganizationSelected($event)"
                    />
                </div>

                <!-- Client QA Contact -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Client QA Contact</h4>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Client QA Contact Email </label>
                        <input
                            pInputText
                            formControlName="clientQaContactEmail"
                            type="email"
                            placeholder="client.qa@example.com"
                            class="w-full"
                            [class.border-red-500]="hasFieldError('clientQaContactEmail')"
                            [readonly]="isReadOnly"
                        />
                        <div *ngIf="getFieldError('clientQaContactEmail')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('clientQaContactEmail') }}
                        </div>
                        <div class="text-xs text-gray-500 mt-1">
                            Email address for client QA team to receive excursion notifications
                        </div>
                    </div>
                </div>

                <!-- Client Procedure -->
                <div class="border-b border-b-gray-200 pb-6">
                    <h4 class="text-lg font-medium text-gray-800 mb-4">Client Procedure</h4>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Client Procedure Reference </label>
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
                    <label class="block text-sm mb-1"> Process Notes </label>
                    <textarea
                        pTextarea
                        formControlName="notes"
                        placeholder="Additional notes about temperature excursion post-release process (e.g., '3PL deviations and CAPA process', specific procedures, or special considerations)"
                        rows="4"
                        class="w-full"
                        [readonly]="isReadOnly"
                    >
                    </textarea>
                </div>
            </form>
        </div>
    `,
})
export class TempExcursionPostReleaseFormComponent extends BaseFormComponent implements OnInit, OnDestroy {
    sectionId = FormSectionType.TEMP_EXCURSION_POST_RELEASE;

    protected override destroy$ = new Subject<void>();

    eventLoggingOptions = [
        { label: 'Complaint', value: 'Complaint' },
        { label: 'Deviation', value: 'Deviation' },
    ];

    createForm(): FormGroup {
        return this.fb.group({
            howEventLogged: [''],
            intakeOrganizationId: [''],
            clientQaContactEmail: ['', [Validators.email]],
            clientProcedureRef: [''],
            notes: [''],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }

    override ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    get initialOrganization(): any {
        const organizationId = this.initialData?.intakeOrganizationId;
        if (organizationId) {
            if (this.initialData?.intakeOrganization) {
                // Full organization object available
                return {
                    id: organizationId,
                    organizationName: this.initialData.intakeOrganization.organizationName,
                    organizationType: this.initialData.intakeOrganization.organizationType,
                    address: this.initialData.intakeOrganization.address,
                };
            } else {
                // Only ID available - organization selector will load it
                return { id: organizationId };
            }
        }
        return null;
    }

    onOrganizationSelected(organization: any): void {
        console.log('Organization selected:', organization);
        this.form.patchValue({
            intakeOrganizationId: organization.id,
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }

    onOrganizationCleared(): void {
        console.log('Organization cleared');
        this.form.patchValue({
            intakeOrganizationId: '',
        });
        this.formChange.emit(this.form.value);
        this.validationChange.emit(this.isValid);
    }
}
