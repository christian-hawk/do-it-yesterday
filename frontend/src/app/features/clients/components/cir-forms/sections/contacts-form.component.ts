import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';

@Component({
    selector: 'qc-contacts-form',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        InputTextModule
    ],
    template: `
        <div class="space-y-6">
                    <form [formGroup]="form" class="space-y-6">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Full Name *
                                </label>
                                <input
                                    pInputText
                                    formControlName="fullName"
                                    placeholder="Enter full name"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('fullName')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('fullName')" class="error-message">
                                    {{ getFieldError('fullName') }}
                                </div>
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Position Title
                                </label>
                                <input
                                    pInputText
                                    formControlName="positionTitle"
                                    placeholder="Job title"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Email
                                </label>
                                <input
                                    pInputText
                                    type="email"
                                    formControlName="email"
                                    placeholder="email@domain.com"
                                    class="w-full"
                                    [class.ng-invalid]="hasFieldError('email')"
                                    [readonly]="isReadOnly"
                                />
                                <div *ngIf="getFieldError('email')" class="error-message">
                                    {{ getFieldError('email') }}
                                </div>
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Phone
                                </label>
                                <input
                                    pInputText
                                    formControlName="phone"
                                    placeholder="+1 (555) 123-4567"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Context
                                </label>
                                <input
                                    pInputText
                                    formControlName="context"
                                    placeholder="e.g., Emergency Contact, Brand Manager"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
                            </div>

                            <div>
                                <label class="block  font-medium text-gray-700 mb-2">
                                    Role Description
                                </label>
                                <input
                                    pInputText
                                    formControlName="roleDescription"
                                    placeholder="Role in organization"
                                    class="w-full"
                                    [readonly]="isReadOnly"
                                />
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
export class ContactsFormComponent extends BaseFormComponent implements OnInit {
    sectionId = FormSectionType.CONTACTS;

    createForm(): FormGroup {
        return this.fb.group({
            fullName: ['', [Validators.required, Validators.maxLength(255)]],
            positionTitle: ['', [Validators.maxLength(255)]],
            email: ['', [Validators.email, Validators.maxLength(255)]],
            phone: ['', [Validators.maxLength(50)]],
            context: ['', [Validators.maxLength(255)]],
            roleDescription: ['', [Validators.maxLength(255)]]
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
    }
} 