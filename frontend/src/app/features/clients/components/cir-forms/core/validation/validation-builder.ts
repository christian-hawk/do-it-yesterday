import { 
    FieldValidationConfig, 
    FormValidationConfig, 
    ValidationRule, 
    AsyncValidationRule, 
    ValidationContext 
} from './validation-rule.interface';
import {
    RequiredRule,
    MinLengthRule,
    MaxLengthRule,
    EmailRule,
    PatternRule,
    NumericRangeRule,
    DateRangeRule,
    ConditionalRule,
    UniqueAsyncRule
} from './validation-rules';

export class FieldValidationBuilder {
    private config: Partial<FieldValidationConfig> = {
        rules: [],
        asyncRules: [],
        isRequired: false
    };
    private formBuilder: FormValidationBuilder | null = null;

    constructor(fieldName: string, label: string, formBuilder?: FormValidationBuilder) {
        this.config.fieldName = fieldName;
        this.config.label = label;
        this.formBuilder = formBuilder || null;
    }

    required(): this {
        this.config.isRequired = true;
        this.config.rules!.push(new RequiredRule());
        return this;
    }

    minLength(length: number): this {
        this.config.rules!.push(new MinLengthRule(length));
        return this;
    }

    maxLength(length: number): this {
        this.config.rules!.push(new MaxLengthRule(length));
        return this;
    }

    email(): this {
        this.config.rules!.push(new EmailRule());
        return this;
    }

    pattern(pattern: RegExp, message?: string): this {
        this.config.rules!.push(new PatternRule(pattern, message));
        return this;
    }

    numericRange(min?: number, max?: number): this {
        this.config.rules!.push(new NumericRangeRule(min, max));
        return this;
    }

    dateRange(minDate?: Date, maxDate?: Date): this {
        this.config.rules!.push(new DateRangeRule(minDate, maxDate));
        return this;
    }

    conditional(condition: (context: ValidationContext) => boolean, rule: ValidationRule): this {
        this.config.rules!.push(new ConditionalRule(condition, rule));
        return this;
    }

    uniqueAsync(
        checkUnique: (value: any, context?: ValidationContext) => Promise<boolean>,
        message?: string
    ): this {
        this.config.asyncRules!.push(new UniqueAsyncRule(checkUnique, message));
        return this;
    }

    custom(rule: ValidationRule): this {
        this.config.rules!.push(rule);
        return this;
    }

    customAsync(rule: AsyncValidationRule): this {
        this.config.asyncRules!.push(rule);
        return this;
    }

    build(): FormValidationBuilder {
        const fieldConfig = this.config as FieldValidationConfig;
        if (this.formBuilder) {
            this.formBuilder.config.fields!.push(fieldConfig);
            return this.formBuilder;
        }
        throw new Error('Cannot build field without form builder context');
    }

    buildFieldConfig(): FieldValidationConfig {
        return this.config as FieldValidationConfig;
    }
}

export class FormValidationBuilder {
    public config: Partial<FormValidationConfig> = {
        fields: [],
        crossFieldRules: []
    };

    constructor(formId: string) {
        this.config.formId = formId;
    }

    field(fieldName: string, label: string): FieldValidationBuilder {
        return new FieldValidationBuilder(fieldName, label, this);
    }

    crossFieldRule(rule: ValidationRule): this {
        this.config.crossFieldRules!.push(rule);
        return this;
    }

    build(): FormValidationConfig {
        return this.config as FormValidationConfig;
    }
}

export function createFieldValidation(fieldName: string, label: string): FieldValidationBuilder {
    return new FieldValidationBuilder(fieldName, label);
}

export function createFormValidation(formId: string): FormValidationBuilder {
    return new FormValidationBuilder(formId);
} 