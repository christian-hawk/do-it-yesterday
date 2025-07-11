import { ValidationRule, ValidationResult, ValidationContext, AsyncValidationRule } from './validation-rule.interface';

export class RequiredRule implements ValidationRule {
    readonly type = 'required';

    validate(value: any): ValidationResult {
        const isValid =
            value !== null && value !== undefined && value !== '' && (!Array.isArray(value) || value.length > 0);

        return {
            isValid,
            errors: isValid ? [] : [{ code: 'required', message: 'This field is required' }],
        };
    }
}

export class MinLengthRule implements ValidationRule {
    readonly type = 'minLength';

    constructor(private minLength: number) {}

    validate(value: any): ValidationResult {
        const strValue = String(value || '');
        const isValid = strValue.length >= this.minLength;

        return {
            isValid,
            errors: isValid
                ? []
                : [
                      {
                          code: 'minLength',
                          message: `Must be at least ${this.minLength} characters`,
                          params: { minLength: this.minLength, actualLength: strValue.length },
                      },
                  ],
        };
    }
}

export class MaxLengthRule implements ValidationRule {
    readonly type = 'maxLength';

    constructor(private maxLength: number) {}

    validate(value: any): ValidationResult {
        const strValue = String(value || '');
        const isValid = strValue.length <= this.maxLength;

        return {
            isValid,
            errors: isValid
                ? []
                : [
                      {
                          code: 'maxLength',
                          message: `Must be no more than ${this.maxLength} characters`,
                          params: { maxLength: this.maxLength, actualLength: strValue.length },
                      },
                  ],
        };
    }
}

export class EmailRule implements ValidationRule {
    readonly type = 'email';
    private emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

    validate(value: any): ValidationResult {
        if (!value) {
            return { isValid: true, errors: [] };
        }

        const strValue = String(value);
        const isValid = this.emailPattern.test(strValue);

        return {
            isValid,
            errors: isValid ? [] : [{ code: 'email', message: 'Please enter a valid email address' }],
        };
    }
}

export class PatternRule implements ValidationRule {
    readonly type = 'pattern';

    constructor(
        private pattern: RegExp,
        private message: string = 'Invalid format',
    ) {}

    validate(value: any): ValidationResult {
        if (!value) {
            return { isValid: true, errors: [] };
        }

        const strValue = String(value);
        const isValid = this.pattern.test(strValue);

        return {
            isValid,
            errors: isValid
                ? []
                : [
                      {
                          code: 'pattern',
                          message: this.message,
                          params: { pattern: this.pattern.source },
                      },
                  ],
        };
    }
}

export class NumericRangeRule implements ValidationRule {
    readonly type = 'numericRange';

    constructor(
        private min?: number,
        private max?: number,
    ) {}

    validate(value: any): ValidationResult {
        if (!value && value !== 0) {
            return { isValid: true, errors: [] };
        }

        const numValue = Number(value);
        if (isNaN(numValue)) {
            return {
                isValid: false,
                errors: [{ code: 'numericRange', message: 'Must be a valid number' }],
            };
        }

        const errors = [];

        if (this.min !== undefined && numValue < this.min) {
            errors.push({
                code: 'numericRange',
                message: `Must be at least ${this.min}`,
                params: { min: this.min, value: numValue },
            });
        }

        if (this.max !== undefined && numValue > this.max) {
            errors.push({
                code: 'numericRange',
                message: `Must be no more than ${this.max}`,
                params: { max: this.max, value: numValue },
            });
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }
}

export class DateRangeRule implements ValidationRule {
    readonly type = 'dateRange';

    constructor(
        private minDate?: Date,
        private maxDate?: Date,
    ) {}

    validate(value: any): ValidationResult {
        if (!value) {
            return { isValid: true, errors: [] };
        }

        const date = value instanceof Date ? value : new Date(value);
        if (isNaN(date.getTime())) {
            return {
                isValid: false,
                errors: [{ code: 'dateRange', message: 'Must be a valid date' }],
            };
        }

        const errors = [];

        if (this.minDate && date < this.minDate) {
            errors.push({
                code: 'dateRange',
                message: `Date must be after ${this.minDate.toLocaleDateString()}`,
                params: { minDate: this.minDate, value: date },
            });
        }

        if (this.maxDate && date > this.maxDate) {
            errors.push({
                code: 'dateRange',
                message: `Date must be before ${this.maxDate.toLocaleDateString()}`,
                params: { maxDate: this.maxDate, value: date },
            });
        }

        return {
            isValid: errors.length === 0,
            errors,
        };
    }
}

export class ConditionalRule implements ValidationRule {
    readonly type = 'conditional';

    constructor(
        private condition: (context: ValidationContext) => boolean,
        private rule: ValidationRule,
    ) {}

    validate(value: any, context?: ValidationContext): ValidationResult {
        if (!context || !this.condition(context)) {
            return { isValid: true, errors: [] };
        }

        return this.rule.validate(value, context);
    }
}

export class UniqueAsyncRule implements AsyncValidationRule {
    readonly type = 'uniqueAsync';

    constructor(
        private checkUnique: (value: any, context?: ValidationContext) => Promise<boolean>,
        private message: string = 'This value already exists',
    ) {}

    validate(value: any): ValidationResult {
        return { isValid: true, errors: [] };
    }

    async validateAsync(value: any, context?: ValidationContext): Promise<ValidationResult> {
        if (!value) {
            return { isValid: true, errors: [] };
        }

        try {
            const isUnique = await this.checkUnique(value, context);
            return {
                isValid: isUnique,
                errors: isUnique ? [] : [{ code: 'uniqueAsync', message: this.message }],
            };
        } catch (error) {
            return {
                isValid: false,
                errors: [{ code: 'uniqueAsync', message: 'Unable to verify uniqueness' }],
            };
        }
    }
}
