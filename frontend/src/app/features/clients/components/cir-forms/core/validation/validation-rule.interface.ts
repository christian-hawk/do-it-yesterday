export interface ValidationResult {
    isValid: boolean;
    errors: ValidationError[];
}

export interface ValidationError {
    code: string;
    message: string;
    params?: Record<string, any>;
}

export interface ValidationRule {
    readonly type: string;
    validate(value: any, context?: ValidationContext): ValidationResult;
}

export interface AsyncValidationRule extends ValidationRule {
    validateAsync(value: any, context?: ValidationContext): Promise<ValidationResult>;
}

export interface ValidationContext {
    fieldName: string;
    formValue: any;
    originalValue?: any;
}

export interface FieldValidationConfig {
    fieldName: string;
    label: string;
    isRequired: boolean;
    rules: ValidationRule[];
    asyncRules?: AsyncValidationRule[];
}

export interface FormValidationConfig {
    formId: string;
    fields: FieldValidationConfig[];
    crossFieldRules?: ValidationRule[];
} 