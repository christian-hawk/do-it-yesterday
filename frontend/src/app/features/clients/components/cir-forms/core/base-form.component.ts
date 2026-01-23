import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges, SimpleChanges } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, ValidationErrors } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FormFieldError, FormSectionComponent, FormValidationDetails } from './form-section.interface';

@Component({
    template: '',
})
export abstract class BaseFormComponent implements FormSectionComponent, OnInit, OnDestroy, OnChanges {
    @Input() initialData: any = null;
    @Input() isReadOnly: boolean = false;
    @Output() formChange = new EventEmitter<any>();
    @Output() validationChange = new EventEmitter<boolean>();
    @Output() validationDetailsChange = new EventEmitter<FormValidationDetails>();

    abstract sectionId: string;
    form: FormGroup;
    protected destroy$ = new Subject<void>();

    constructor(protected fb: FormBuilder) {
        this.form = this.createForm();
    }

    ngOnInit(): void {
        this.setupFormSubscriptions();
        this.setupGlobalValidationListener();
        this.initializeFormData();
        this.updateFormDisabledState();
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes['initialData'] && !changes['initialData'].firstChange) {
            this.initializeFormData();
        }
        if (changes['isReadOnly']) {
            this.updateFormDisabledState();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    get isValid(): boolean {
        return this.form.valid;
    }

    get isDirty(): boolean {
        return this.form.dirty;
    }

    abstract createForm(): FormGroup;

    validate(): boolean {
        this.form.markAllAsTouched();
        this.emitValidation();
        return this.form.valid;
    }

    getFormData(): any {
        return this.form.value;
    }

    resetForm(): void {
        this.form.reset();
        this.initializeFormData();
    }

    protected updateFormDisabledState(): void {
        if (this.isReadOnly) {
            this.form.disable();
        } else {
            this.form.enable();
        }
    }

    protected setupFormSubscriptions(): void {
        this.form.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value) => {
            this.formChange.emit(value);
        });

        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe((status) => {
            this.emitValidation();
        });
    }

    protected setupGlobalValidationListener(): void {
        const validateAllHandler = (event: CustomEvent) => {
            this.validate();
        };
        document.addEventListener('validateAllForms', validateAllHandler as EventListener);

        this.destroy$.subscribe(() => {
            document.removeEventListener('validateAllForms', validateAllHandler as EventListener);
        });
    }

    protected initializeFormData(): void {
        if (this.initialData && typeof this.initialData === 'object') {
            try {
                this.form.patchValue(this.initialData, { emitEvent: false });
            } catch (error) {
                console.warn('Error initializing form data:', error);
            }
        }

        this.emitValidation();
    }

    private emitValidation(): void {
        const details = this.buildValidationDetails();
        this.validationChange.emit(details.isValid);
        this.validationDetailsChange.emit(details);
    }

    private buildValidationDetails(): FormValidationDetails {
        return {
            isValid: this.form.valid,
            errors: this.collectControlErrors(this.form),
        };
    }

    private collectControlErrors(control: AbstractControl, path: string = ''): FormFieldError[] {
        if (control instanceof FormGroup) {
            const results: FormFieldError[] = [];
            for (const key of Object.keys(control.controls)) {
                const child = control.controls[key];
                const childPath = path ? `${path}.${key}` : key;
                results.push(...this.collectControlErrors(child, childPath));
            }
            return results;
        }

        if (control instanceof FormArray) {
            return control.controls.flatMap((child, index) => {
                const childPath = path ? `${path}[${index}]` : `[${index}]`;
                return this.collectControlErrors(child, childPath);
            });
        }

        if (control instanceof FormControl) {
            if (!control.touched || !control.errors) return [];
            return this.mapErrors(path, control.errors);
        }

        return [];
    }

    private mapErrors(fieldPath: string, errors: ValidationErrors): FormFieldError[] {
        const messages: string[] = [];

        if (errors['required']) messages.push('This field is required');
        if (errors['email']) messages.push('Must be a valid email');
        if (errors['minlength']) messages.push(`Must be at least ${errors['minlength']?.requiredLength} characters`);
        if (errors['maxlength']) messages.push(`Must be at most ${errors['maxlength']?.requiredLength} characters`);
        if (errors['min']) messages.push(`Must be at least ${errors['min']?.min}`);
        if (errors['max']) messages.push(`Must be at most ${errors['max']?.max}`);
        if (errors['pattern']) messages.push('Invalid format');
        if (errors['invalidEmail']) {
            const invalidValue = (errors['invalidEmail'] as any)?.value;
            messages.push(
                typeof invalidValue === 'string' && invalidValue.trim().length > 0
                    ? `Contains an invalid email: ${invalidValue}`
                    : 'Contains an invalid email',
            );
        }

        for (const [key, value] of Object.entries(errors)) {
            if (
                key === 'required' ||
                key === 'email' ||
                key === 'minlength' ||
                key === 'maxlength' ||
                key === 'min' ||
                key === 'max' ||
                key === 'pattern' ||
                key === 'invalidEmail'
            ) {
                continue;
            }

            if (typeof value === 'string') {
                messages.push(value);
            } else if (value && typeof value === 'object' && 'message' in (value as any)) {
                const maybeMessage = (value as any).message;
                if (typeof maybeMessage === 'string' && maybeMessage.trim().length > 0) {
                    messages.push(maybeMessage);
                }
            }
        }

        return Array.from(new Set(messages))
            .filter((m) => m.trim().length > 0)
            .map((message) => ({ field: fieldPath, message }));
    }

    getFieldError(fieldName: string): string | null {
        const field = this.form.get(fieldName);
        if (field && field.errors && field.touched) {
            const errors = field.errors;
            if (errors['required']) return `${fieldName} is required`;
            if (errors['maxlength']) return `${fieldName} is too long`;
            if (errors['email']) return `${fieldName} must be a valid email`;
            if (errors['pattern']) return `${fieldName} format is invalid`;
        }
        return null;
    }

    hasFieldError(fieldName: string): boolean {
        const field = this.form.get(fieldName);
        return !!(field && field.errors && field.touched);
    }
}
