# CIR Forms Validation System Guide

## Overview

The CIR Forms validation system provides a comprehensive, reusable, and type-safe approach to form validation following SOLID principles. It offers consistent error handling, declarative validation rules, and improved user experience through proper error display and required field indicators.

## Core Components

### 1. Validation Rules (`validation-rules.ts`)

Pre-built validation rules that can be composed together:

- **RequiredRule**: Validates required fields
- **MinLengthRule**: Validates minimum string length
- **MaxLengthRule**: Validates maximum string length
- **EmailRule**: Validates email format
- **PatternRule**: Validates against regex patterns
- **NumericRangeRule**: Validates numeric ranges
- **DateRangeRule**: Validates date ranges
- **ConditionalRule**: Applies validation based on conditions
- **UniqueAsyncRule**: Validates uniqueness asynchronously

### 2. Validation Builder (`validation-builder.ts`)

Fluent API for building validation configurations:

```typescript
const config = createFormValidation('basic-information')
    .field('legalName', 'Legal Name')
    .required()
    .maxLength(255)
    .build()
    .field('email', 'Email Address')
    .email()
    .build()
    .build();
```

### 3. Enhanced Base Form Component (`enhanced-base-form.component.ts`)

Base class that integrates validation with Angular reactive forms:

```typescript
export class MyFormComponent extends EnhancedBaseFormComponent {
    sectionId = 'my-form';

    override createForm(): FormGroup {
        return this.fb.group({
            legalName: [''],
            email: [''],
        });
    }

    protected override createValidationConfiguration(): FormValidationConfig {
        return this.cirValidationConfigs.getBasicInformationValidationConfig();
    }
}
```

### 4. Validation Display Component (`validation-display.component.ts`)

Reusable component for consistent error display:

```typescript
<qc-validation-display
    [fieldControl]="form.get('legalName')!"
    [fieldConfig]="getFieldConfig('legalName')"
    label="Legal Name"
    fieldId="legalName"
    hint="The legal name of the organization"
>
    <input
        pInputText
        id="legalName"
        formControlName="legalName"
        placeholder="Enter legal name"
        class="w-full"
        [class.border-red-500]="hasFieldError('legalName')"
    />
</qc-validation-display>
```

### 5. Pre-built Validation Configurations (`cir-validation-configs.service.ts`)

Service providing ready-to-use validation configurations for common CIR forms:

- `getBasicInformationValidationConfig()`
- `getOrganizationValidationConfig()`
- `getContactValidationConfig()`
- `getProductValidationConfig()`
- `getComplaintValidationConfig()`
- `getPharmacovigilanceValidationConfig()`
- `getMandatoryReportingValidationConfig()`

## Implementation Steps

### Step 1: Create Your Form Component

Extend `EnhancedBaseFormComponent` instead of `BaseFormComponent`:

```typescript
import { Component, OnInit, inject } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { EnhancedBaseFormComponent } from '../core/enhanced-base-form.component';
import { CirValidationConfigsService } from '../core/validation/cir-validation-configs.service';
import { FormValidationConfig } from '../core/validation/validation-rule.interface';

@Component({
    selector: 'qc-my-form',
    template: `...`,
})
export class MyFormComponent extends EnhancedBaseFormComponent implements OnInit {
    sectionId = 'my-form';

    private cirValidationConfigs = inject(CirValidationConfigsService);

    override createForm(): FormGroup {
        return this.fb.group({
            // Define your form controls
            legalName: [''],
            email: [''],
        });
    }

    protected override createValidationConfiguration(): FormValidationConfig {
        // Return a pre-built configuration or create a custom one
        return this.cirValidationConfigs.getBasicInformationValidationConfig();
    }

    getFieldConfig(fieldName: string) {
        return this.fieldValidationConfigs.get(fieldName);
    }
}
```

### Step 2: Update Your Template

Use the `qc-validation-display` component for consistent error display:

```html
<form [formGroup]="form" class="space-y-6">
    <qc-validation-display
        [fieldControl]="form.get('legalName')!"
        [fieldConfig]="getFieldConfig('legalName')"
        label="Legal Name"
        fieldId="legalName"
        hint="The legal name of the organization as registered"
    >
        <input
            pInputText
            id="legalName"
            formControlName="legalName"
            placeholder="Enter legal name"
            class="w-full"
            [class.border-red-500]="hasFieldError('legalName')"
            [readonly]="isReadOnly"
        />
    </qc-validation-display>

    <!-- Repeat for other fields -->
</form>
```

### Step 3: Add Required Imports

Import the validation components in your module:

```typescript
import { ValidationDisplayComponent } from '../core/validation/validation-display.component';

@Component({
    imports: [
        // Other imports
        ValidationDisplayComponent
    ]
})
```

## Creating Custom Validation Rules

### Simple Custom Rule

```typescript
export class CustomRule implements ValidationRule {
    readonly type = 'custom';

    constructor(private customLogic: (value: any) => boolean) {}

    validate(value: any): ValidationResult {
        const isValid = this.customLogic(value);
        return {
            isValid,
            errors: isValid
                ? []
                : [
                      {
                          code: 'custom',
                          message: 'Custom validation failed',
                      },
                  ],
        };
    }
}
```

### Async Custom Rule

```typescript
export class AsyncCustomRule implements AsyncValidationRule {
    readonly type = 'asyncCustom';

    constructor(private asyncCheck: (value: any) => Promise<boolean>) {}

    validate(value: any): ValidationResult {
        return { isValid: true, errors: [] };
    }

    async validateAsync(value: any): Promise<ValidationResult> {
        const isValid = await this.asyncCheck(value);
        return {
            isValid,
            errors: isValid
                ? []
                : [
                      {
                          code: 'asyncCustom',
                          message: 'Async validation failed',
                      },
                  ],
        };
    }
}
```

## Creating Custom Validation Configurations

### Using the Builder API

```typescript
const customConfig = createFormValidation('custom-form')
    .field('customField', 'Custom Field')
    .required()
    .custom(new CustomRule((value) => value !== 'forbidden'))
    .build()
    .field('asyncField', 'Async Field')
    .uniqueAsync(async (value) => {
        // Check uniqueness via API
        return await this.checkUniqueness(value);
    })
    .build()
    .build();
```

### Direct Configuration

```typescript
const customConfig: FormValidationConfig = {
    formId: 'custom-form',
    fields: [
        {
            fieldName: 'customField',
            label: 'Custom Field',
            isRequired: true,
            rules: [new RequiredRule(), new CustomRule((value) => value !== 'forbidden')],
        },
    ],
};
```

## Best Practices

### 1. Use Pre-built Configurations

Whenever possible, use the pre-built validation configurations from `CirValidationConfigsService`:

```typescript
// Good
protected override createValidationConfiguration(): FormValidationConfig {
    return this.cirValidationConfigs.getContactValidationConfig();
}

// Avoid recreating common patterns
```

### 2. Consistent Error Styling

Always use the `ValidationDisplayComponent` for consistent error display:

```html
<!-- Good -->
<qc-validation-display [fieldControl]="form.get('field')!" ...>
    <input formControlName="field" />
</qc-validation-display>

<!-- Avoid custom error handling -->
<div *ngIf="hasFieldError('field')" class="error">Error!</div>
```

### 3. Required Field Indicators

The `ValidationDisplayComponent` automatically shows required field indicators:

```html
<qc-validation-display
    [fieldControl]="form.get('requiredField')!"
    [fieldConfig]="getFieldConfig('requiredField')"
    label="Required Field"
    fieldId="requiredField"
>
    <!-- Input automatically gets required indicator (*) -->
</qc-validation-display>
```

### 4. Field Error Styling

Use consistent CSS classes for field error states:

```html
<input [class.border-red-500]="hasFieldError('fieldName')" formControlName="fieldName" />
```

### 5. Accessibility

The validation components include proper ARIA attributes:

- `role="alert"` for error messages
- `aria-describedby` linking inputs to error messages
- Proper labeling for screen readers

## Migration Guide

### From BaseFormComponent to EnhancedBaseFormComponent

1. **Change the import:**

```typescript
// Before
import { BaseFormComponent } from '../core/base-form.component';

// After
import { EnhancedBaseFormComponent } from '../core/enhanced-base-form.component';
```

2. **Update the class extension:**

```typescript
// Before
export class MyFormComponent extends BaseFormComponent {

// After
export class MyFormComponent extends EnhancedBaseFormComponent {
```

3. **Add validation configuration:**

```typescript
protected override createValidationConfiguration(): FormValidationConfig {
    return this.cirValidationConfigs.getAppropriateValidationConfig();
}
```

4. **Update templates to use ValidationDisplayComponent:**

```html
<!-- Before -->
<div class="form-field">
    <label for="field">Field Name *</label>
    <input formControlName="field" />
    <div *ngIf="getFieldError('field')" class="error-message">{{ getFieldError('field') }}</div>
</div>

<!-- After -->
<qc-validation-display
    [fieldControl]="form.get('field')!"
    [fieldConfig]="getFieldConfig('field')"
    label="Field Name"
    fieldId="field"
>
    <input formControlName="field" />
</qc-validation-display>
```

## Troubleshooting

### Common Issues

1. **ValidationDisplayComponent not showing errors**
    - Ensure `fieldControl` is properly passed
    - Check that `fieldConfig` is available
    - Verify form control is touched/dirty

2. **Custom rules not working**
    - Ensure the rule implements the correct interface
    - Check that the rule is properly added to the field configuration
    - Verify the validation logic is correct

3. **TypeScript errors**
    - Ensure all required imports are included
    - Check that interfaces are properly implemented
    - Verify generic types are correctly specified

### Debugging Tips

1. **Check validation configuration:**

```typescript
ngOnInit(): void {
    super.ngOnInit();
    console.log('Validation config:', this.fieldValidationConfigs);
}
```

2. **Monitor form state:**

```typescript
setupFormSubscriptions(): void {
    super.setupFormSubscriptions();
    this.form.statusChanges.subscribe(status => {
        console.log('Form status:', status);
        console.log('Form errors:', this.form.errors);
    });
}
```

3. **Test individual field validation:**

```typescript
testFieldValidation(fieldName: string): void {
    const fieldConfig = this.fieldValidationConfigs.get(fieldName);
    const fieldValue = this.form.get(fieldName)?.value;

    if (fieldConfig) {
        const result = this.validationEngine.validateField(
            fieldConfig,
            fieldValue,
            this.form.value
        );
        console.log(`${fieldName} validation result:`, result);
    }
}
```

## Summary

The CIR Forms validation system provides:

- **Consistent validation** across all forms
- **Type safety** with TypeScript interfaces
- **Reusable components** for error display
- **SOLID principles** compliance
- **Improved user experience** with proper error handling
- **Extensible architecture** for custom validation needs

By following this guide, you can implement robust, maintainable form validation that enhances the user experience while maintaining code consistency across the application.
