import { Injectable } from '@angular/core';
import { AbstractControl, ValidationErrors, AsyncValidatorFn, ValidatorFn } from '@angular/forms';
import { Observable, of, timer } from 'rxjs';
import { map, switchMap, catchError, debounceTime } from 'rxjs/operators';
import { 
    ValidationRule, 
    AsyncValidationRule, 
    ValidationResult, 
    ValidationContext, 
    FieldValidationConfig, 
    FormValidationConfig 
} from './validation-rule.interface';

@Injectable({
    providedIn: 'root'
})
export class ValidationEngineService {
    
    executeRules(value: any, rules: ValidationRule[], context?: ValidationContext): ValidationResult {
        const errors = [];
        
        for (const rule of rules) {
            const result = rule.validate(value, context);
            if (!result.isValid) {
                errors.push(...result.errors);
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    async executeAsyncRules(value: any, rules: AsyncValidationRule[], context?: ValidationContext): Promise<ValidationResult> {
        const errors = [];
        
        for (const rule of rules) {
            try {
                const result = await rule.validateAsync(value, context);
                if (!result.isValid) {
                    errors.push(...result.errors);
                }
            } catch (error) {
                errors.push({ 
                    code: 'async_error', 
                    message: 'Validation failed due to an error',
                    params: { error: error instanceof Error ? error.message : String(error) }
                });
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    createAngularValidator(fieldConfig: FieldValidationConfig): ValidatorFn {
        return (control: AbstractControl): ValidationErrors | null => {
            const context: ValidationContext = {
                fieldName: fieldConfig.fieldName,
                formValue: control.parent?.value || {},
                originalValue: control.value
            };
            
            const result = this.executeRules(control.value, fieldConfig.rules, context);
            
            if (result.isValid) {
                return null;
            }
            
            const errors: ValidationErrors = {};
            result.errors.forEach(error => {
                errors[error.code] = {
                    message: error.message,
                    params: error.params
                };
            });
            
            return errors;
        };
    }
    
    createAngularAsyncValidator(fieldConfig: FieldValidationConfig): AsyncValidatorFn | null {
        if (!fieldConfig.asyncRules || fieldConfig.asyncRules.length === 0) {
            return null;
        }
        
        return (control: AbstractControl): Observable<ValidationErrors | null> => {
            if (!control.value) {
                return of(null);
            }
            
            const context: ValidationContext = {
                fieldName: fieldConfig.fieldName,
                formValue: control.parent?.value || {},
                originalValue: control.value
            };
            
            return timer(300).pipe(
                debounceTime(300),
                switchMap(() => this.executeAsyncRules(control.value, fieldConfig.asyncRules!, context)),
                map(result => {
                    if (result.isValid) {
                        return null;
                    }
                    
                    const errors: ValidationErrors = {};
                    result.errors.forEach(error => {
                        errors[error.code] = {
                            message: error.message,
                            params: error.params
                        };
                    });
                    
                    return errors;
                }),
                catchError(() => of({ 
                    async_error: { 
                        message: 'Validation failed due to an error' 
                    } 
                }))
            );
        };
    }
    
    getFieldErrorMessage(fieldConfig: FieldValidationConfig, errors: ValidationErrors): string | null {
        if (!errors) {
            return null;
        }
        
        const errorKeys = Object.keys(errors);
        if (errorKeys.length === 0) {
            return null;
        }
        
        const firstError = errors[errorKeys[0]];
        return firstError.message || `${fieldConfig.label} has an error`;
    }
    
    validateFormConfiguration(formConfig: FormValidationConfig): ValidationResult {
        const errors = [];
        
        for (const fieldConfig of formConfig.fields) {
            if (!fieldConfig.fieldName || !fieldConfig.label) {
                errors.push({
                    code: 'invalid_field_config',
                    message: 'Field configuration must have fieldName and label',
                    params: { fieldConfig }
                });
            }
        }
        
        if (formConfig.crossFieldRules) {
            for (const rule of formConfig.crossFieldRules) {
                if (!rule.type || typeof rule.validate !== 'function') {
                    errors.push({
                        code: 'invalid_cross_field_rule',
                        message: 'Cross-field rule must have type and validate function',
                        params: { rule }
                    });
                }
            }
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    validateField(fieldConfig: FieldValidationConfig, value: any, formValue: any): ValidationResult {
        const context: ValidationContext = {
            fieldName: fieldConfig.fieldName,
            formValue,
            originalValue: value
        };
        
        return this.executeRules(value, fieldConfig.rules, context);
    }
    
    async validateFieldAsync(fieldConfig: FieldValidationConfig, value: any, formValue: any): Promise<ValidationResult> {
        if (!fieldConfig.asyncRules || fieldConfig.asyncRules.length === 0) {
            return { isValid: true, errors: [] };
        }
        
        const context: ValidationContext = {
            fieldName: fieldConfig.fieldName,
            formValue,
            originalValue: value
        };
        
        return this.executeAsyncRules(value, fieldConfig.asyncRules, context);
    }
} 