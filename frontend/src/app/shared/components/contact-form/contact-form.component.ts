import { Component, OnInit, OnDestroy, inject, input, output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from 'primeng/button';
import { Subject, takeUntil } from 'rxjs';
import { ContactFormService } from '../../services/contact-form.service';
import { ContactWithRole, ContactFormData, ContactFormConfig } from '../../interfaces/contact.interface';

@Component({
    selector: 'qc-contact-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, Button],
    template: `
        <form [formGroup]="form" class="space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="form-field">
                    <label class="block text-sm mb-1">Full Name *</label>
                    <input
                        pInputText
                        formControlName="fullName"
                        placeholder="Enter full name"
                        class="w-full"
                        [class.border-red-500]="hasFieldError('fullName')"
                        [readonly]="readonly()"
                    />
                    <div *ngIf="getFieldError('fullName')" class="error-message">
                        {{ getFieldError('fullName') }}
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Position Title</label>
                    <input
                        pInputText
                        formControlName="positionTitle"
                        placeholder="Job title"
                        class="w-full"
                        [readonly]="readonly()"
                    />
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Email</label>
                    <input
                        pInputText
                        type="email"
                        formControlName="email"
                        placeholder="email@domain.com"
                        class="w-full"
                        [class.border-red-500]="hasFieldError('email')"
                        [readonly]="readonly()"
                    />
                    <div *ngIf="getFieldError('email')" class="error-message">
                        {{ getFieldError('email') }}
                    </div>
                </div>

                <div class="form-field">
                    <label class="block text-sm mb-1">Phone</label>
                    <input
                        pInputText
                        formControlName="phone"
                        placeholder="+1 (555) 123-4567"
                        class="w-full"
                        [readonly]="readonly()"
                    />
                </div>

                <div *ngIf="showContextField()" class="form-field">
                    <label class="block text-sm mb-1">Context</label>
                    <input
                        pInputText
                        formControlName="context"
                        placeholder="e.g., Emergency Contact, Brand Manager"
                        class="w-full"
                        [readonly]="readonly()"
                    />
                </div>

                <div *ngIf="showRoleFields()" class="form-field">
                    <label class="block text-sm mb-1">Role Description</label>
                    <input
                        pInputText
                        formControlName="roleDescription"
                        placeholder="Role in organization"
                        class="w-full"
                        [readonly]="readonly()"
                    />
                </div>
            </div>

            <div *ngIf="!readonly()" class="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <p-button
                    type="button"
                    severity="secondary"
                    variant="outlined"
                    (click)="cancel.emit()"
                    label="Cancel"
                    size="small"
                />
                <p-button
                    type="button"
                    severity="primary"
                    (click)="handleSave()"
                    [label]="isEditMode() ? 'Save Changes' : 'Save Contact'"
                    size="small"
                    [disabled]="!form.valid || saving()"
                />
            </div>
        </form>
    `,
    styles: [
        `
            .form-field > * + * {
                margin-top: 0.25rem;
            }

            .error-message {
                color: #f43f5e;
                font-size: 0.75rem;
                margin-top: 0.25rem;
            }

            .border-red-500 {
                border-color: #ef4444 !important;
            }
        `,
    ],
})
export class ContactFormComponent implements OnInit, OnDestroy {
    private contactFormService = inject(ContactFormService);
    private destroy$ = new Subject<void>();

    contact = input<ContactWithRole | null>(null);
    config = input<Partial<ContactFormConfig>>({});
    readonly = input<boolean>(false);

    save = output<ContactWithRole>();
    cancel = output<void>();
    validityChange = output<boolean>();

    form!: FormGroup;
    saving = signal<boolean>(false);

    isEditMode = computed(() => !!this.contact()?.id);
    showContextField = computed(() => this.finalConfig().showContextField);
    showRoleFields = computed(() => this.finalConfig().showRoleFields);

    private finalConfig = computed(() => ({
        showRoleFields: true,
        showContextField: true,
        requiredFields: ['fullName'],
        maxLengths: {
            fullName: 255,
            positionTitle: 255,
            email: 255,
            phone: 50,
            context: 255,
            roleDescription: 255,
        },
        ...this.config(),
    }));

    ngOnInit(): void {
        this.initializeForm();
        this.setupFormWatchers();
        this.populateFormData();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private initializeForm(): void {
        this.form = this.contactFormService.createContactForm(this.config());
    }

    private setupFormWatchers(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validityChange.emit(this.form.valid);
        });
    }

    private populateFormData(): void {
        const contact = this.contact();
        if (contact) {
            const formData = this.contactFormService.convertContactToFormData(contact);
            this.form.patchValue(formData);
        }
    }

    hasFieldError(fieldName: string): boolean {
        return this.contactFormService.hasFieldError(this.form, fieldName);
    }

    getFieldError(fieldName: string): string | null {
        return this.contactFormService.getFieldError(this.form, fieldName);
    }

    handleSave(): void {
        if (!this.form.valid || this.saving()) {
            return;
        }

        this.saving.set(true);
        const formData: ContactFormData = this.form.value;

        const operation = this.isEditMode()
            ? this.contactFormService.updateContact(formData.id!, formData)
            : this.contactFormService.createContact(formData);

        operation.pipe(takeUntil(this.destroy$)).subscribe({
            next: (result) => {
                this.saving.set(false);
                if (result.success && result.contact) {
                    this.save.emit(result.contact);
                } else {
                    console.error('Contact operation failed:', result.error);
                }
            },
            error: (error) => {
                console.error('Contact operation error:', error);
                this.saving.set(false);
            },
        });
    }
}
