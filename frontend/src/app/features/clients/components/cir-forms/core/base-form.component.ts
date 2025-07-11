import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, OnChanges, SimpleChanges } from '@angular/core';
import { FormGroup, FormBuilder } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { FormSectionComponent } from './form-section.interface';

@Component({
    template: '',
})
export abstract class BaseFormComponent implements FormSectionComponent, OnInit, OnDestroy, OnChanges {
    @Input() initialData: any = null;
    @Input() isReadOnly: boolean = false;
    @Output() formChange = new EventEmitter<any>();
    @Output() validationChange = new EventEmitter<boolean>();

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
            this.validationChange.emit(status === 'VALID');
        });
    }

    protected setupGlobalValidationListener(): void {
        const validateAllHandler = (event: CustomEvent) => {
            console.log(`${this.sectionId} form received validateAllForms event:`, event.detail);
            
            // Trigger validation for this form
            console.log(`Triggering validation for ${this.sectionId} form`);
            this.validate();
        };

        // Listen for global validation events
        document.addEventListener('validateAllForms', validateAllHandler as EventListener);
        
        // Clean up listener on destroy
        this.destroy$.subscribe(() => {
            document.removeEventListener('validateAllForms', validateAllHandler as EventListener);
        });
    }

    protected initializeFormData(): void {
        if (this.initialData) {
            console.log(`[${this.sectionId}] Initializing form with data:`, this.initialData);
            this.form.patchValue(this.initialData);
        } else {
            console.log(`[${this.sectionId}] No initialData provided`);
        }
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
