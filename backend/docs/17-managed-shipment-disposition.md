## Managed Shipment Disposition (Checklist) – Implementation Spec

### Implementation Status: ✅ COMPLETED (Phase 1 & 2)

This document outlines the **as-implemented** shipment disposition feature, including all architectural decisions, database schema, API contracts, and workflow.

---

## Table of Contents
1. [Overview & Goals](#overview--goals)
2. [What We Built](#what-we-built)
3. [User Workflow](#user-workflow)
4. [Database Schema](#database-schema)
5. [API Endpoints](#api-endpoints)
6. [Frontend Implementation](#frontend-implementation)
7. [Document Processing](#document-processing)
8. [Progress Tracking](#progress-tracking)
9. [Data Models & Expected Templates](#data-models--expected-templates)
10. [Known Limitations & Future Work](#known-limitations--future-work)

---

## Overview & Goals

### Primary Goals
- **Unify** shipment disposition data into a consistent, auditable JSON output
- **Guide** users to upload documents with an explicit document type
- **Track** progress through a visual checklist system
- **Provide** human-in-the-loop review for AI-extracted data
- **Enable** CSV export when all required documents are reviewed
- **Persist** normalized results in a relational schema with provenance

### Core Principles
- **Flexibility**: Support varying business logic through configurable checklists
- **Traceability**: Track original AI-extracted values, confidence scores, and human-accepted values
- **Progressive Disclosure**: Allow shipment creation with minimal data, populate from documents
- **Human Review**: Require explicit acceptance of parsed data before finalization

---

## What We Built

### ✅ Implemented Features

1. **Shipment Creation Flow**
   - Minimal required fields: `customer`, `assignees` (consultants), and `lotNumbers` or `shipmentRef`
   - All other data populated from ingested documents
   - Draft mode by default with 0% progress

2. **Document Upload & Management**
   - 14 document types supported (certificates, batch records, lab reports, deviations, etc.)
   - Archive-only documents (don't require parsing): Executed Batch Record, Physical Inspection Photos, Data Logger Reports, Certificate of Calibration
   - Visual checklist showing required vs optional documents with status indicators

3. **Mock Document Processing**
   - AI-extracted field simulation with confidence scores (0.85-0.99 range)
   - Type-specific templates for each document type
   - EAV (Entity-Attribute-Value) storage for flexibility

4. **Human Review Interface**
   - Tabbed UI: Overview, Documents, Review Parsed Data, Disposition Summary, Validation & Deviations
   - Editable fields with "Accept All" → "Update" workflow
   - Confidence score badges (red < 70%, yellow 70-90%, green ≥ 90%)
   - Per-document acceptance tracking with change detection

5. **Progress Tracking**
   - Automatic progress calculation: 70% weight for required documents, 30% for optional
   - Visual progress bar on shipment list and detail pages
   - Status indicators: Draft, In Progress, Complete

6. **CSV Export**
   - Enabled when progress reaches 100%
   - Exports all accepted field values in flat CSV format
   - Includes document sources and field metadata

7. **Audit Trail**
   - All actions logged via `AuditLogService`
   - Tracks shipment creation, document uploads, field acceptances

---

## User Workflow

### 1. Create Shipment
```
User → Frontend: Fill form (customer, lot numbers, assignees)
Frontend → API: POST /shipments
API → Database: Create shipment record with isDraft=true, progressPercent=0
API → Database: Seed checklist items (required & optional documents)
API ← Database: Return shipment with ID
```

### 2. Upload Documents
```
User → Frontend: Select document type + file
Frontend → API: POST /shipments/{id}/documents (multipart)
API → S3/Storage: Upload file
API → Database: Create shipment_document record
API → Mock Service: Generate parsed fields based on document type
API → Database: Store parsed fields with confidence scores
API → Database: Update checklist item status to "Parsed"
API → Database: Recalculate progress percentage
API ← Database: Return document with parsed data
```

### 3. Review & Accept Data
```
User → Frontend: View "Review Parsed Data" tab
Frontend ← API: GET /shipments/{id} (includes all parsed fields, single call)
User → Frontend: Edit field values if needed
User → Frontend: Click "Accept All" button
Frontend → API: POST /shipments/{id}/documents/{docId}/fields/bulk-update-and-accept
              Body: { fields: [{ fieldKey, valueText/Number/Boolean/Date }...] }
API → Database: Update all fields with accepted values, set isAccepted=true
API → Database: Update checklist item status to "Reviewed"
API → Database: Recalculate progress
API ← Database: Return acceptance confirmation
```

### 4. Export Disposition
```
User → Frontend: Navigate to "Validation & Deviations" tab
Frontend: Check if progressPercent === 100
User → Frontend: Click "Export CSV" (enabled when 100%)
Frontend → API: GET /shipments/{id}/export
API → Database: Verify progress is 100%
API → Database: Fetch all accepted field values across all documents
API: Build CSV with columns: Document Type | Field Key | Value | Confidence | Document ID
API ← Database: Return CSV content
User ← Frontend: Download CSV file
```

---

## Database Schema

### Core Tables (Implemented)

```sql
-- 1. SHIPMENTS (top-level record)
CREATE TABLE shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id TEXT,
  project_title TEXT,
  project_status TEXT,                    -- 'Draft', 'InReview', 'Completed', etc.
  project_due_date DATE,
  assignee_name TEXT,
  assignee_title TEXT,
  
  customer TEXT NOT NULL,                 -- Required at creation
  product_id UUID,
  product_name_and_size TEXT,
  fabricator TEXT,
  shipment_ref TEXT,
  
  receiving_date DATE,
  receiving_number TEXT,
  warehouse TEXT,
  is_direct_shipment BOOLEAN,
  regulatory_scope TEXT,
  
  -- Progress tracking
  is_draft BOOLEAN DEFAULT true,          -- System-managed
  progress_percent INT DEFAULT 0,         -- Auto-calculated: 70% required + 30% optional
  csv_export_uri TEXT,                    -- Stores export location
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_shipments_status ON shipments(project_status);

-- 2. LOTS (multi-lot support enabled)
CREATE TABLE lots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  lot_number TEXT NOT NULL UNIQUE,        -- Globally unique
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- 3. SHIPMENT ASSIGNEES (many-to-many with users)
CREATE TABLE shipment_assignees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,                     -- 'consultant', 'reviewer', etc.
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_shipment_assignees_shipment ON shipment_assignees(shipment_id);
CREATE INDEX idx_shipment_assignees_user ON shipment_assignees(user_id);
CREATE UNIQUE INDEX uq_shipment_user_role ON shipment_assignees(shipment_id, user_id, role);

-- 4. SHIPMENT DOCUMENTS (uploaded files)
CREATE TABLE shipment_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  type TEXT NOT NULL,                     -- document_type enum
  filename TEXT NOT NULL,
  mime_type TEXT,
  storage_uri TEXT,
  sha256 TEXT,
  uploaded_at TIMESTAMPTZ DEFAULT now(),
  parsed_at TIMESTAMPTZ,                  -- When parsing completed
  parse_status TEXT,                      -- 'Pending', 'Parsing', 'Parsed', 'Failed', 'Archived'
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE INDEX idx_docs_shipment ON shipment_documents(shipment_id);
CREATE INDEX idx_docs_type ON shipment_documents(type);

-- 5. DOCUMENT PARSED FIELDS (EAV pattern for flexibility)
CREATE TABLE document_parsed_fields (
  document_id UUID NOT NULL REFERENCES shipment_documents(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  
  -- AI-extracted values (original)
  value_text TEXT,
  value_number DOUBLE PRECISION,
  value_boolean BOOLEAN,
  value_date DATE,
  confidence NUMERIC(4,3),                -- 0.000 to 1.000
  page INT,                               -- Source page in document
  bbox NUMERIC[],                         -- Bounding box coordinates
  
  -- Human-accepted values (may differ from AI)
  is_accepted BOOLEAN,                    -- User reviewed and accepted
  accepted_value_text TEXT,
  accepted_value_number DOUBLE PRECISION,
  accepted_value_boolean BOOLEAN,
  accepted_value_date DATE,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  PRIMARY KEY (document_id, field_key)
);

-- 6. DOCUMENT TABLES (parsed tabular data)
CREATE TABLE document_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES shipment_documents(id) ON DELETE CASCADE,
  name TEXT,                              -- e.g., "CoA Results Table"
  rows JSONB,                             -- Array of row objects
  page INT,
  confidence NUMERIC(4,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- 7. SHIPMENT CHECKLIST ITEMS (tracks required vs optional documents)
CREATE TABLE shipment_checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,            -- Links to uploaded document type
  label TEXT NOT NULL,                    -- Human-readable name
  is_required BOOLEAN DEFAULT false,      -- Required for 100% progress
  is_archive_only BOOLEAN DEFAULT false,  -- Archive, no parsing needed
  status TEXT DEFAULT 'Pending',          -- 'Pending', 'Uploaded', 'Parsed', 'Reviewed'
  document_id UUID REFERENCES shipment_documents(id), -- Link when uploaded
  item_order INT NOT NULL,                -- Display order
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_checklist_shipment ON shipment_checklist_items(shipment_id);
CREATE INDEX idx_checklist_status ON shipment_checklist_items(status);

-- 8. SHIPMENT STEPS (optional workflow tracking)
-- Note: Steps are tracked but NOT required for export (export checks progress instead)
CREATE TABLE shipment_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,                     -- 'Documents', 'Parsing', 'Review', 'Validation', 'CSV'
  status TEXT NOT NULL DEFAULT 'Pending', -- 'Pending', 'Completed', 'Skipped'
  step_order INT NOT NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_steps_shipment ON shipment_steps(shipment_id);

-- 9-13. DISPOSITION DATA TABLES (for future structured data)
-- These tables exist but are not yet fully utilized in Phase 1/2
CREATE TABLE quality_reviews (
  shipment_id UUID PRIMARY KEY REFERENCES shipments(id) ON DELETE CASCADE,
  is_prev_reviewed BOOLEAN,
  previous_review_reference TEXT,
  fabricator_deviation_number TEXT,
  fabricator_rework_number TEXT,
  is_fab_coa_acceptable BOOLEAN,
  is_fab_coc_acceptable BOOLEAN,
  is_batch_certificate_acceptable BOOLEAN,
  is_executed_batch_record_acceptable BOOLEAN,
  are_warehouse_reports_acceptable BOOLEAN,
  are_temp_data_loggers_acceptable BOOLEAN,
  is_exempt_from_testing BOOLEAN,
  is_full_testing_required BOOLEAN,
  is_annual_confirmatory_required BOOLEAN,
  is_identity_testing_required BOOLEAN,
  is_packaging_inspection_acceptable BOOLEAN,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE expiry_verifications (
  shipment_id UUID PRIMARY KEY REFERENCES shipments(id) ON DELETE CASCADE,
  date_of_manufacture DATE,
  shelf_life_value INT,
  shelf_life_unit TEXT,
  calculated_expiry_date DATE,
  product_label_expiry_date TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE final_dispositions (
  shipment_id UUID PRIMARY KEY REFERENCES shipments(id) ON DELETE CASCADE,
  status TEXT,
  qty_value INT,
  qty_unit TEXT,
  internal_deviation_number TEXT,
  testing_lab_deviation_number TEXT,
  comments_raw TEXT,
  total_units_received INT,
  units_for_inspection INT,
  units_for_retains INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE deviations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
  source TEXT,                            -- 'Fabricator', 'Lab', 'Internal'
  deviation_number TEXT,
  title TEXT,
  description TEXT,
  status TEXT,
  opened_at DATE,
  closed_at DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
```

### Key Design Decisions

1. **EAV Pattern for Parsed Fields**: Allows flexibility for varying field structures per document type without schema migrations
2. **Dual Value Storage**: Both AI-extracted (`value_*`) and human-accepted (`accepted_value_*`) values stored for audit trail
3. **Checklist-Based Progress**: Progress calculated from checklist completion (70% required, 30% optional) rather than workflow steps
4. **Archive Documents**: Documents marked `is_archive_only` update checklist to "Uploaded" without parsing
5. **Multi-Lot Support**: `lots` table activated with unique lot numbers across system
6. **Soft Deletes**: All tables include `deleted_at` for audit trail

---

## API Endpoints

### Shipment Management

```typescript
// Create shipment (minimal data)
POST /shipments
Body: {
  customer: string,              // Required
  lotNumbers?: string[],         // Required if no shipmentRef
  shipmentRef?: string,          // Required if no lotNumbers
  assignees: Array<{             // Required (at least one)
    userId: string,
    role: string
  }>
}
Response: {
  id: string,
  customer: string,
  lotNumbers: string[],
  isDraft: boolean,
  progressPercent: number,
  createdAt: string
}

// Get all shipments (list view)
GET /shipments
Query: ?page=1&limit=10
Response: {
  data: Array<{
    id: string,
    customer: string,
    shipmentRef: string,
    lotNumbers: string[],
    assigneeName: string,
    isDraft: boolean,
    progressPercent: number,
    projectStatus: string,
    createdAt: string
  }>,
  meta: { total, page, limit }
}

// Get single shipment (detail view with ALL related data)
GET /shipments/{id}
Response: {
  // Shipment core data
  id, customer, shipmentRef, lotNumbers, assignees,
  isDraft, progressPercent, projectStatus, createdAt, updatedAt,
  
  // Related data (single query, no N+1)
  documents: Array<{
    id, type, filename, uploadedAt, parsedAt, parseStatus,
    fields: Array<{
      fieldKey, valueText/Number/Boolean/Date, confidence,
      isAccepted, acceptedValueText/Number/Boolean/Date
    }>,
    tables: Array<{ name, rows, page }>
  }>,
  
  checklist: Array<{
    id, documentType, label, isRequired, isArchiveOnly,
    status, documentId, itemOrder
  }>,
  
  steps: Array<{
    name, status, order, completedAt
  }>
}

// Get aggregated disposition record
GET /shipments/{id}/disposition
Response: {
  dispositionRecord: {
    projectDetails: { projectId, projectStatus, assignee, ... },
    productInformation: { customer, productName, lotNumber, fabricator, ... },
    receivingDetails: { receivingDate, receivingNumber, warehouse, ... },
    qualityReview: { regulatoryScope, documentation, testingRequirements, ... },
    expiryVerification: { dateOfManufacture, shelfLife, expiryDate, ... },
    finalDisposition: { status, quantity, deviations, comments, ... },
    documents: [ /* array of parsed documents */ ],
    validationSummary: { errors: [], warnings: [], info: [] }
  }
}
```

### Document Management

```typescript
// Upload document
POST /shipments/{id}/documents
Content-Type: multipart/form-data
Body: {
  file: File,
  type: string  // document_type enum value
}
Response: {
  documentId: string,
  documentType: string,
  filename: string,
  uploadedAt: string,
  parseStatus: string
}

// Get document fields
GET /shipments/{id}/documents/{docId}/fields
Response: {
  fields: Array<{
    fieldKey: string,
    valueText/Number/Boolean/Date: any,
    confidence: number,
    isAccepted: boolean,
    acceptedValue*: any
  }>
}

// Bulk update and accept all fields (single transaction)
POST /shipments/{id}/documents/{docId}/fields/bulk-update-and-accept
Body: {
  fields: Array<{
    fieldKey: string,
    valueText?: string,
    valueNumber?: number,
    valueBoolean?: boolean,
    valueDate?: string
  }>
}
Response: {
  accepted: number  // count of fields accepted
}
```

### Export

```typescript
// Export CSV (requires 100% progress)
GET /shipments/{id}/export
Response: {
  csv: string  // CSV content
}
Error (if progress < 100%): {
  statusCode: 400,
  message: "Export not available. Current progress: 85%. Please complete all required documents."
}
```

---

## Frontend Implementation

### Component Structure

```
app/features/release/
├── components/
│   ├── release-list.component.ts          // List view with progress bars
│   └── release-detail.component.ts        // Detail view with tabs
└── release-routing.module.ts
```

### Release Detail Tabs

1. **Overview Tab**
   - Shipment metadata (customer, lot numbers, assignees)
   - Overall progress bar (100% indicator)
   - Quick stats

2. **Documents Tab**
   - Upload form (document type selector + file picker)
   - Archive type warnings
   - Document checklist (required vs optional with status)
   - Checkmarks for received documents
   - Visual status indicators: ✓ for completed, ○ for pending

3. **Review Parsed Data Tab**
   - Per-document card view
   - Editable fields with type-appropriate inputs
   - Confidence score badges (color-coded)
   - "Accept All" / "Update" button (dynamic text)
     - Disabled until user makes changes (for new docs)
     - Changes to "Update" after first acceptance
     - Shows "● Unsaved changes" indicator when edited
     - Shows "✓ Reviewed" badge when accepted
   - Single API call per document (bulk accept)

4. **Disposition Summary Tab**
   - Aggregated view of all parsed data
   - Grouped by: Product Info, Receiving, Quality Review, Expiry, Final Disposition
   - Shows consolidated values from multiple documents
   - Document sources listed per section

5. **Validation & Deviations Tab**
   - Validation summary (errors, warnings, info)
   - Workflow steps tracker (optional, for visibility)
   - CSV Export button (enabled at 100% progress)
   - Export disabled message when incomplete

### State Management

```typescript
interface ShipmentDetail {
  // Core data
  shipment: Shipment;
  
  // Parsed fields with edit tracking
  parsedFields: Record<string, Array<{
    fieldKey: string;
    _edit: any;          // Current edit value
    _original: any;      // Original value for change detection
    isAccepted: boolean;
    confidence?: number;
  }>>;
  
  // Change tracking
  fieldsChanged: Record<string, boolean>;   // Per-document change flag
  fieldsAccepted: Record<string, boolean>;  // Per-document acceptance flag
}
```

### Key UX Features

- **Progressive Disclosure**: Start with minimal data, add as you go
- **Visual Feedback**: Progress bars, status badges, checkmarks
- **Validation Indicators**: Color-coded confidence scores
- **Change Detection**: Track edits, enable/disable buttons dynamically
- **Bulk Operations**: Accept all fields in one click
- **Archive Warnings**: Alert users when uploading non-parsed documents
- **Responsive Layout**: Tabs organize complex information

---

## Document Processing

### Mock Implementation (Current)

```typescript
// DocumentProcessingService
generateMockParsed(documentType: string): Record<string, any> {
  const templates = {
    CertificateOfAnalysis: {
      type: 'CertificateOfAnalysis',
      lotNumber: 'LOT-MOCK-123',
      productName: 'Test Product 500mg',
      fabricator: 'Almac Pharma Services',
      manufactureDate: '2024-06-15',
      expiryDate: '2026-06-15',
      // ... other fields
    },
    // ... templates for 14 document types
  };
  return templates[documentType] || {};
}
```

### Confidence Score Simulation

```typescript
// Random confidence between 0.85 and 0.99
const mockConfidence = 0.85 + Math.random() * 0.14;
```

### Future: Real AI Integration

```typescript
// When real AI service is ready:
async parseDocument(documentId: string, storageUri: string, template: any) {
  const response = await aiService.parse({
    documentUri: storageUri,
    expectedTemplate: template,
    options: { extractConfidence: true, extractBbox: true }
  });
  
  return {
    fields: response.fields,  // { key: { value, confidence, page, bbox } }
    tables: response.tables   // [{ name, rows, confidence }]
  };
}
```

---

## Progress Tracking

### Checklist Seeding

When a shipment is created, the system seeds these checklist items:

```typescript
// Required Documents (70% weight)
1. Warehouse Receiving Report
2. Certificate of Analysis
3. Certificate of Conformance
4. Certificate of Manufacture
5. Batch Certificate
6. Lab Report

// Optional Documents (30% weight)
1. Sample Request Form
2. Health Group Release Letter
3. Lab Deviation
4. Fabricator Deviation
5. Physical Inspection Label
6. Physical Inspection Photos (Archive)
7. Executed Batch Record (Archive)
8. Data Logger Report (Archive)
9. Certificate of Calibration (Archive)
```

### Progress Calculation

```typescript
async updateProgress(shipmentId: string): Promise<void> {
  // Get all checklist items
  const items = await query(`
    SELECT status, is_required 
    FROM shipment_checklist_items 
    WHERE shipment_id = $1
  `, [shipmentId]);
  
  // Separate required vs optional
  const required = items.filter(i => i.is_required);
  const optional = items.filter(i => !i.is_required);
  
  // Count completed (Parsed, Reviewed, or Uploaded for archives)
  const requiredCompleted = required.filter(i => 
    ['Parsed', 'Reviewed', 'Uploaded'].includes(i.status)
  ).length;
  
  const optionalCompleted = optional.filter(i =>
    ['Parsed', 'Reviewed', 'Uploaded'].includes(i.status)
  ).length;
  
  // Calculate weighted percentage
  const requiredPercent = required.length > 0 
    ? (requiredCompleted / required.length) * 70 
    : 70;
  
  const optionalPercent = optional.length > 0
    ? (optionalCompleted / optional.length) * 30
    : 0;
  
  const totalPercent = Math.round(requiredPercent + optionalPercent);
  
  // Update shipment
  await update('shipments', { progressPercent: totalPercent }, { id: shipmentId });
}
```

### Status Transitions

```
Pending → Uploaded (archive documents)
Pending → Parsed (parsed documents, auto after upload)
Parsed → Reviewed (after user accepts fields)
```

---

## Data Models & Expected Templates

### Supported Document Types (14 total)

1. **CertificateOfAnalysis** - Lab test results with specifications
2. **CertificateOfConformance** - Standards compliance certification
3. **CertificateOfManufacture** - Manufacturing details and site info
4. **BatchCertificate** - Batch release information
5. **ExecutedBatchRecord** - Manufacturing steps and yields (Archive)
6. **ReceivingInspectionForm** - Warehouse receiving details
7. **SampleRequestForm** - Sample allocation for testing/retains
8. **LabReport** - External lab testing results
9. **LabDeviation** - Laboratory deviation reports
10. **FabricatorDeviation** - Manufacturing deviation reports
11. **HealthGroupReleaseLetter** - Regulatory release authorization
12. **PhysicalInspectionPhoto** - Visual inspection photos (Archive)
13. **DataLoggerReport** - Temperature monitoring data (Archive)
14. **CertificateOfCalibration** - Equipment calibration records (Archive)

### Mock Template Example: Certificate of Analysis

```json
{
  "type": "CertificateOfAnalysis",
  "lotNumber": "LOT-MOCK-123",
  "productName": "Neupro 6mg Patch",
  "strengthOrSize": "6mg/24h",
  "fabricator": "Almac Pharma Services",
  "manufactureDate": "2024-06-15",
  "expiryDate": "2026-06-15",
  "conclusion": "Meets Specifications",
  "approvedBy": "Dr. Jane Smith, QA Manager",
  "approvalDate": "2024-06-16"
}
```

All templates follow a consistent structure with:
- `type` field matching document type
- Relevant domain fields (dates, numbers, text, booleans)
- Nested structures where appropriate (e.g., `quantityReleased: { value, unit }`)

---

## Known Limitations & Future Work

### Current Limitations

1. **Mock Parsing Only**
   - Real AI document parsing not yet integrated
   - Confidence scores are randomized (0.85-0.99)
   - No actual OCR or field extraction

2. **Limited Validation**
   - Cross-document validation not implemented
   - No lot number reconciliation across documents
   - No date arithmetic validation (manufacture + shelf life = expiry)
   - `validationSummary` returns empty arrays

3. **Disposition Tables Unused**
   - `quality_reviews`, `expiry_verifications`, `final_dispositions`, `deviations` tables exist but not populated
   - Aggregated disposition view shows only parsed fields, not structured disposition data

4. **No Alias Handling**
   - Field key and value aliases not implemented
   - No normalization of equivalent terms

5. **Workflow Steps Optional**
   - Steps table exists but not enforced
   - Export relies solely on progress percentage

### Planned Enhancements

**Phase 3: Real AI Integration**
- Connect to document parsing service (AWS Textract, Google Document AI, or custom model)
- Real confidence scores and bounding box extraction
- Page-level provenance tracking
- Table extraction for CoA results

**Phase 4: Advanced Validation**
- Cross-document lot number validation
- Date arithmetic validation (manufacture → expiry)
- Quantity reconciliation (received vs dispositioned)
- Product catalog integration (verify product names, DIN/NPN)
- Fabricator verification against approved manufacturers

**Phase 5: Structured Disposition**
- Populate `quality_reviews` table from parsed fields
- Calculate expiry verification automatically
- Build `final_dispositions` from aggregated data
- Normalize deviations from all sources

**Phase 6: Workflow Automation**
- Auto-advance workflow steps based on completion
- Email notifications for step completion
- Due date tracking and alerts
- Approval routing

**Phase 7: Reporting & Analytics**
- Disposition history by product/fabricator/customer
- Trending analysis (rejection rates, common issues)
- Export to external systems (ERP, QMS)

---

## Technical Architecture

### Backend Stack
- **Framework**: NestJS with TypeScript
- **ORM**: TypeORM
- **Database**: PostgreSQL 14+
- **File Storage**: S3-compatible storage
- **Authentication**: JWT via `JWTAuthGuard`
- **Authorization**: CASL for role-based access control
- **Audit**: Custom `AuditLogService`

### Frontend Stack
- **Framework**: Angular 17+
- **UI Library**: PrimeNG components (TabView, ProgressBar)
- **Styling**: Tailwind CSS
- **HTTP**: Angular HttpClient
- **Routing**: Angular Router

### Design Patterns
- **EAV Pattern**: Flexible field storage in `document_parsed_fields`
- **Repository Pattern**: Custom repositories extend `BaseRepository`
- **DTO Pattern**: Type-safe API contracts
- **Service Layer**: Business logic separated from controllers
- **Guard Pattern**: RBAC enforcement via `@CheckAbilities` decorator

### Performance Optimizations
- **Single Query Loading**: `getShipment` fetches all related data in one call (documents + fields + checklist + steps)
- **Bulk Operations**: Accept all document fields in single transaction
- **Indexed Queries**: Strategic indexes on foreign keys and status fields
- **Lazy Loading**: Disposition aggregation loaded separately (expensive query)

---

## Conclusion

This implementation provides a **solid foundation** for managing shipment dispositions with:
- ✅ Clear user workflow from creation to export
- ✅ Flexible data model supporting varying document structures
- ✅ Human-in-the-loop review ensuring data quality
- ✅ Automatic progress tracking and status management
- ✅ Comprehensive audit trail for compliance

The architecture is designed to be **extensible**, allowing future integration of:
- Real AI document parsing services
- Advanced cross-document validation
- Automated workflow routing
- External system integrations

All code follows established **coding standards** (see `00-DEVELOPMENT_GUIDELINES.md`) and is ready for production deployment with appropriate AI service integration.

---

## Related Documentation

- [Project Structure](02-project-structure.md)
- [Module Development](03-module-development.md)
- [Controllers](04-controllers.md)
- [Services](05-services.md)
- [Data Access](06-repositories-data-access.md)
- [Authentication & Authorization](10-authentication-authorization.md)
- [Error Handling](11-error-handling.md)
- [Coding Style & Conventions](14-coding-style-conventions.md)
