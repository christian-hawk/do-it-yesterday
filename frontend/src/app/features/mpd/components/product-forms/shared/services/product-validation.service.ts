import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors } from '@angular/forms';

@Injectable()
export class ProductValidationService {
    /**
     * Checks if a form field has errors and should display error state
     */
    hasFieldError(field: AbstractControl | null): boolean {
        return field ? field.invalid && (field.dirty || field.touched) : false;
    }

    /**
     * Gets the error message for a form field
     */
    getFieldError(field: AbstractControl | null): string | null {
        if (!field?.errors || !field.touched) return null;

        if (field.errors['required']) return 'This field is required';
        if (field.errors['maxlength']) return `Maximum length is ${field.errors['maxlength'].requiredLength}`;
        if (field.errors['min']) return `Minimum value is ${field.errors['min'].min}`;
        if (field.errors['duplicate']) return field.errors['duplicate'];
        if (field.errors['email']) return 'Please enter a valid email address';
        if (field.errors['pattern']) return 'Please enter a valid format';

        return 'This field has an error';
    }

    /**
     * Custom validator for product names (no duplicates)
     */
    duplicateProductName(existingNames: string[]): (control: AbstractControl) => ValidationErrors | null {
        return (control: AbstractControl): ValidationErrors | null => {
            if (!control.value) return null;

            const isDuplicate = existingNames.some((name) => name.toLowerCase() === control.value.toLowerCase());

            return isDuplicate ? { duplicate: 'A product with this name already exists' } : null;
        };
    }

    /**
     * Validates DIN (Drug Identification Number) format
     */
    dinFormat(control: AbstractControl): ValidationErrors | null {
        if (!control.value) return null;

        const dinPattern = /^\d{8}$/;
        return dinPattern.test(control.value) ? null : { pattern: 'DIN must be 8 digits' };
    }

    /**
     * Validates NPN (Natural Product Number) format
     */
    npnFormat(control: AbstractControl): ValidationErrors | null {
        if (!control.value) return null;

        const npnPattern = /^\d{8}$/;
        return npnPattern.test(control.value) ? null : { pattern: 'NPN must be 8 digits' };
    }

    /**
     * Validates shelf life is reasonable (between 1 and 120 months)
     */
    shelfLifeRange(control: AbstractControl): ValidationErrors | null {
        if (!control.value) return null;

        const months = parseInt(control.value, 10);
        if (isNaN(months)) return { pattern: 'Must be a number' };

        if (months < 1 || months > 120) {
            return { range: 'Shelf life must be between 1 and 120 months' };
        }

        return null;
    }

    /**
     * Validates product size is positive
     */
    positiveSize(control: AbstractControl): ValidationErrors | null {
        if (!control.value) return null;

        const size = parseFloat(control.value);
        if (isNaN(size)) return { pattern: 'Must be a number' };

        if (size <= 0) {
            return { min: 'Size must be greater than 0' };
        }

        return null;
    }

    /**
     * Gets error message for field name (convenience method)
     */
    getFieldErrorByName(form: any, fieldName: string): string | null {
        const field = form.get(fieldName);
        return this.getFieldError(field);
    }

    /**
     * Checks if field has error by name (convenience method)
     */
    hasFieldErrorByName(form: any, fieldName: string): boolean {
        const field = form.get(fieldName);
        return this.hasFieldError(field);
    }

    /**
     * Marks all fields in form as touched to show validation errors
     */
    markAllFieldsAsTouched(form: any): void {
        if (form.markAllAsTouched) {
            form.markAllAsTouched();
        }
    }

    /**
     * Validates that at least one testing requirement field is filled
     */
    requireAtLeastOneTestingField(form: any): ValidationErrors | null {
        const testingRequirements = form.get('testingRequirements')?.value;
        const testingMethod = form.get('testingMethod')?.value;
        const acceptanceCriteria = form.get('acceptanceCriteria')?.value;

        if (!testingRequirements && !testingMethod && !acceptanceCriteria) {
            return { atLeastOne: 'At least one testing field must be filled' };
        }

        return null;
    }
}
