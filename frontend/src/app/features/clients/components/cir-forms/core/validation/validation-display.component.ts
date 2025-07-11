import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl } from '@angular/forms';
import { ValidationEngineService } from './validation-engine.service';
import { FieldValidationConfig } from './validation-rule.interface';

@Component({
    selector: 'qc-validation-display',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="validation-container">
            <div class="field-label-container flex items-center gap-1">
                <label 
                    [for]="fieldId" 
                    class="block text-sm font-medium text-gray-700 mb-1"
                    [class.required]="isRequired"
                >
                    {{ label }}
                    <span *ngIf="isRequired" class="text-red-500 ml-1">*</span>
                </label>
            </div>
            
            <ng-content></ng-content>
            
            <div 
                *ngIf="hasError" 
                class="text-rose-500 text-sm mt-1"
                [attr.id]="fieldId + '-error'"
                role="alert"
            >
                {{ errorMessage }}
            </div>
            
            <div 
                *ngIf="showHint && hint" 
                class="hint-message text-gray-500 text-sm mt-1"
                [attr.id]="fieldId + '-hint'"
            >
                {{ hint }}
            </div>
        </div>
    `,
    styles: [`
        .validation-container {
            @apply space-y-1;
        }
        
        .field-label-container label.required {
            @apply font-medium;
        }
        

        
        .hint-message {
            @apply text-gray-500 text-sm;
        }
    `]
})
export class ValidationDisplayComponent {
    @Input() fieldControl!: FormControl;
    @Input() fieldConfig?: FieldValidationConfig;
    @Input() label: string = '';
    @Input() fieldId: string = '';
    @Input() hint?: string;
    @Input() showHint: boolean = true;

    private validationEngine = inject(ValidationEngineService);

    get isRequired(): boolean {
        return this.fieldConfig?.isRequired || false;
    }

    get hasError(): boolean {
        return !!(this.fieldControl?.errors && this.fieldControl?.touched);
    }

    get errorMessage(): string | null {
        if (!this.hasError) {
            return null;
        }

        if (this.fieldConfig) {
            return this.validationEngine.getFieldErrorMessage(this.fieldConfig, this.fieldControl.errors!);
        }

        return this.getLegacyErrorMessage();
    }

    private getLegacyErrorMessage(): string | null {
        if (!this.fieldControl?.errors) {
            return null;
        }

        const errors = this.fieldControl.errors;
        const fieldName = this.label || this.fieldId;

        if (errors['required']) return `${fieldName} is required`;
        if (errors['maxlength']) return `${fieldName} is too long`;
        if (errors['minlength']) return `${fieldName} is too short`;
        if (errors['email']) return `${fieldName} must be a valid email`;
        if (errors['pattern']) return `${fieldName} format is invalid`;
        if (errors['min']) return `${fieldName} value is too low`;
        if (errors['max']) return `${fieldName} value is too high`;
        if (errors['async_error']) return errors['async_error'].message || 'Validation failed';
        
        return `${fieldName} has an error`;
    }
} 