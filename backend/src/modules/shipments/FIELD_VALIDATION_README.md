# Field Validation System - Phase 1 Implementation

## Overview

This document describes the Phase 1 implementation of the Field Validation System, which enables cross-verification of parsed document fields against the Master Product Database and Client Information Records.

## Architecture

### Components

```
┌─────────────────────────────────────────────────────────────────┐
│                    Field Validation System                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────────────┐     ┌──────────────────────────┐     │
│  │ FieldValidationService│────▶│DocumentFieldValidations  │     │
│  │                       │     │Repository                │     │
│  └──────────────────────┘     └──────────────────────────┘     │
│            │                                                     │
│            │                                                     │
│            ▼                                                     │
│  ┌──────────────────────┐     ┌──────────────────────────┐     │
│  │ Fuzzy Matching Utils │     │ Validation Interfaces     │     │
│  │ - Levenshtein        │     │ - ValidationResult        │     │
│  │ - Similarity         │     │ - ValidationIssue         │     │
│  │ - Product Parsing    │     │ - ValidationType          │     │
│  └──────────────────────┘     └──────────────────────────┘     │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

### Database Schema

#### document_field_validations

Stores validation results for each parsed field:

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| document_id | UUID | FK to shipment_documents |
| field_key | TEXT | Field being validated (e.g., "metadata.product_name") |
| validation_type | VARCHAR(50) | Type of validation (enum) |
| is_valid | BOOLEAN | Whether validation passed |
| severity | VARCHAR(20) | "error", "warning", or "info" |
| confidence | VARCHAR(20) | "high", "medium", or "low" |
| message | TEXT | Human-readable validation message |
| expected_value | TEXT | Expected value from master data |
| actual_value | TEXT | Actual parsed value |
| auto_fixable | BOOLEAN | Whether issue can be auto-fixed |
| suggestions | JSONB | Array of suggestion strings |
| metadata | JSONB | Additional validation metadata |
| validated_at | TIMESTAMP | When validation was performed |
| created_at | TIMESTAMP | Record creation time |

**Indexes:**
- `idx_validations_document` on `document_id`
- `idx_validations_severity` on `severity`
- `idx_validations_type` on `validation_type`
- `idx_validations_field_key` on `field_key`
- `idx_validations_valid` on `is_valid`

#### shipments (extended)

New columns added for validation tracking:

| Column | Type | Description |
|--------|------|-------------|
| validation_errors_count | INT | Count of errors across all documents |
| validation_warnings_count | INT | Count of warnings across all documents |
| last_validated_at | TIMESTAMP | Last validation timestamp |

## Usage

### Basic Validation

```typescript
import { FieldValidationService } from './services/field-validation.service';
import { ValidationType } from './interfaces/validation.interface';

// In your service/controller
constructor(private validationService: FieldValidationService) {}

// Validate a product name
const result = await this.validationService.validateField(
  documentId,
  'metadata.product_name',
  'Neupro 6mg Patch',
  ValidationType.PRODUCT_NAME_MATCH
);

if (!result.isValid) {
  console.log('Validation failed:', result.issues);
  console.log('Suggestions:', result.suggestions);
}
```

### Validation Result Structure

```typescript
interface ValidationResult {
  isValid: boolean;           // Overall validation status
  confidence: 'high' | 'medium' | 'low';
  issues: ValidationIssue[];  // List of issues found
  suggestions: string[];      // Helpful suggestions
}

interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  field: string;
  message: string;
  expected?: any;    // What was expected
  actual?: any;      // What was found
  autoFixable: boolean;
}
```

### Check Before Accepting Document

```typescript
const { canAccept, reason } = await this.validationService.canAcceptDocument(documentId);

if (!canAccept) {
  throw new BadRequestException(reason);
}
```

### Check Before Export

```typescript
const { canExport, reason } = await this.validationService.canExportShipment(shipmentId);

if (!canExport) {
  throw new BadRequestException(reason);
}
```

### Get Validation Summary

```typescript
// For a single document
const summary = await this.validationService.getDocumentValidationSummary(documentId);
console.log(`Total validations: ${summary.totalValidations}`);
console.log(`Errors: ${summary.errorCount}`);
console.log(`Warnings: ${summary.warningCount}`);

// For entire shipment
const shipmentSummary = await this.validationService.getShipmentValidationSummary(shipmentId);
```

### Re-validate Document

```typescript
// Clear existing validations
await this.validationService.clearDocumentValidations(documentId);

// Run new validations
await this.validationService.validateField(
  documentId,
  'metadata.product_name',
  newProductName,
  ValidationType.PRODUCT_NAME_MATCH
);
```

## Fuzzy Matching Utilities

### String Similarity

```typescript
import { calculateSimilarity, fuzzyMatch } from './utils/fuzzy-matching.util';

// Calculate similarity (0-1 range)
const similarity = calculateSimilarity('Neupro 6mg', 'Neupro 6mg/24h');
// Returns: ~0.85

// Fuzzy match with threshold
const { isMatch, similarity } = fuzzyMatch('Neupro 6mg', 'Neupro 6mg/24h', 0.8);
// isMatch: true, similarity: 0.85
```

### Product Name Parsing

```typescript
import { parseProductName } from './utils/fuzzy-matching.util';

const components = parseProductName('Neupro 6mg/24h Transdermal Patch');
// Returns:
// {
//   name: 'Neupro',
//   strength: '6mg/24h',
//   form: 'Transdermal Patch'
// }
```

### Best Match Finding

```typescript
import { findBestMatch } from './utils/fuzzy-matching.util';

const candidates = [
  'Neupro 6mg/24h Transdermal Patch',
  'Neupro 4mg/24h Transdermal Patch',
  'Exelon 4.6mg Patch'
];

const result = findBestMatch('Neupro 6mg Patch', candidates, 0.8);
// Returns: { match: 'Neupro 6mg/24h Transdermal Patch', similarity: 0.92 }
```

## Validation Types (Phase 1)

### Implemented

- ✅ **PRODUCT_NAME_MATCH**: Validates product name against Master Product Database
  - Checks `productName`, `alternateName`, and `clientProductNumber`
  - Uses fuzzy matching with configurable thresholds
  - High confidence: ≥95% similarity
  - Medium confidence: 80-95% similarity
  - Low confidence: <80% similarity (validation fails)

### Planned (Phase 2+)

- ⏳ **FABRICATOR_MATCH**: Verify fabricator against approved list
- ⏳ **BATCH_SIZE_MATCH**: Check batch size against known sizes
- ⏳ **EXPIRY_DATE_CALCULATION**: Validate expiry = mfg date + shelf life
- ⏳ **DIN_NPN_MATCH**: Exact match of regulatory numbers
- ⏳ **WAREHOUSE_APPROVAL**: Verify warehouse is approved for client
- ⏳ **TESTING_REQUIREMENTS**: Check required tests were performed
- ⏳ **LOT_NUMBER_CONSISTENCY**: Cross-document lot number validation
- ⏳ **STORAGE_CONDITIONS**: Verify storage requirements match
- ⏳ **DOSAGE_FORM_MATCH**: Validate dosage form matches product
- ⏳ **ACTIVE_INGREDIENTS**: Verify active ingredients match

## Migration

### Running the Migration

```bash
# Run migrations
npm run migration:run

# Or if using TypeORM CLI directly
npx typeorm migration:run -d src/config/typeorm.config.ts
```

### Migration File

Location: `backend/src/migrations/generated/20251021000000-AddFieldValidationInfrastructure.ts`

This migration:
1. Creates `document_field_validations` table
2. Adds validation columns to `shipments` table
3. Creates all necessary indexes
4. Adds foreign key constraints

### Rollback

```bash
npm run migration:revert
```

## Integration Points

### 1. Post-ML Callback (Recommended)

After ML pipeline processes a document and stores fields:

```typescript
// In handleMLCallback method of ShipmentsService
async handleMLCallback(shipmentId: string, documentId: string, payload: any) {
  // ... existing ML processing code ...

  // Run validation on key fields
  const productNameField = await this.findFieldByKey(documentId, 'metadata.product_name');

  if (productNameField) {
    await this.validationService.validateField(
      documentId,
      'metadata.product_name',
      productNameField.valueText,
      ValidationType.PRODUCT_NAME_MATCH
    );
  }

  // Update shipment validation counts
  await this.updateShipmentValidationCounts(shipmentId);
}
```

### 2. Pre-Accept Check (Optional)

Before user accepts document fields:

```typescript
// In bulkUpdateAndAcceptFields method
async bulkUpdateAndAcceptFields(docId: string, fields: any[]) {
  // Check for blocking errors
  const { canAccept, reason } = await this.validationService.canAcceptDocument(docId);

  if (!canAccept) {
    throw new BadRequestException(reason);
  }

  // ... proceed with acceptance ...
}
```

### 3. Pre-Export Check (Required)

Before allowing CSV export:

```typescript
// In exportCsv method
async exportCsv(shipmentId: string) {
  // Existing progress check
  if (shipment.progressPercent < 100) {
    throw new BadRequestException('...');
  }

  // New validation check
  const { canExport, reason } = await this.validationService.canExportShipment(shipmentId);

  if (!canExport) {
    throw new BadRequestException(reason);
  }

  // ... proceed with export ...
}
```

## Testing

### Unit Tests

```bash
npm run test -- field-validation.service.spec
```

### Manual Testing

1. Create a shipment with a product linked
2. Upload a CoA document
3. After ML processing, check validation results:

```bash
# Query validations for a document
SELECT * FROM document_field_validations WHERE document_id = 'your-doc-id';

# Check shipment validation counts
SELECT validation_errors_count, validation_warnings_count, last_validated_at
FROM shipments WHERE id = 'your-shipment-id';
```

## Configuration

### Similarity Thresholds

Thresholds can be adjusted in the validation service:

```typescript
// Current defaults
HIGH_CONFIDENCE_THRESHOLD = 0.95;  // 95% similarity
MEDIUM_CONFIDENCE_THRESHOLD = 0.80; // 80% similarity
```

### Validation Rules

Validation behavior can be customized via `ValidationOptions`:

```typescript
interface ValidationOptions {
  skipAutoFixable?: boolean;  // Skip auto-fixable validations
  strictMode?: boolean;       // Fail on warnings too
  clientId?: string;          // Client-specific rules
  productId?: string;         // Product-specific rules
}
```

## Performance Considerations

### Database Indexes

All critical query patterns are indexed:
- Lookup by document ID
- Filter by severity
- Filter by validation type
- Shipment-level aggregations

### Caching (Future Enhancement)

Consider caching:
- Product data during batch validation
- Validation rule configurations
- Frequently accessed master data

### Batch Operations

For bulk validation:

```typescript
// Validate multiple fields in one transaction
const fields = await this.getDocumentFields(documentId);

for (const field of fields) {
  if (shouldValidate(field)) {
    await this.validationService.validateField(
      documentId,
      field.fieldKey,
      field.valueText,
      getValidationType(field.fieldKey)
    );
  }
}
```

## Troubleshooting

### High False Positive Rate

If validation incorrectly flags valid data:
1. Check similarity thresholds
2. Verify master data accuracy
3. Review product name aliases
4. Consider adding to `alternateName` field

### Missing Validations

If validations aren't running:
1. Check that product is linked to shipment
2. Verify ProductsModule is imported
3. Check migration was applied
4. Review logs for errors

### Performance Issues

If validation is slow:
1. Check database indexes are created
2. Review query execution plans
3. Consider caching product data
4. Batch validation calls

## Next Steps (Phase 2)

1. Implement remaining validation types
2. Add auto-fix capability for high-confidence issues
3. Build validation configuration UI
4. Add validation override mechanism with audit trail
5. Create validation accuracy reporting
6. Integrate with frontend review UI

## Support

For questions or issues:
- Review unit tests for usage examples
- Check logs for detailed error messages
- Refer to Phase 2 implementation plan for upcoming features
