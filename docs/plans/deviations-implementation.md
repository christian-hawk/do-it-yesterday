# Deviations Feature — Implementation Plan

## Current State

### Three Disconnected Deviation Concepts

| Concept | DB Table | Module | Status |
|---------|----------|--------|--------|
| Product Deviations | `product_deviations` | Products | Full CRUD, manual entry only, tied to products |
| Shipment Deviations | `deviations` | Shipments | Entity exists, **no controller/service/repo, never populated** |
| AI Deviation Detection | `deviation_detections` | Shipments | Works (Gemini 2.5 Flash), results ephemeral, not persisted as records |

### Existing Database Schema

**`product_deviations` table** (the one we'll build on):
```sql
id              uuid PK DEFAULT uuid_generate_v4()
product_id      uuid NOT NULL FK -> products(id) ON DELETE CASCADE
deviation_number varchar(50) UNIQUE
description     text
reference_note  text
date_opened     date
date_closed     date
status          varchar(50)       -- 'Open', 'In Progress', 'Under Review', 'Closed', 'Cancelled'
impact          text
resolution      text
created_at      timestamp NOT NULL DEFAULT now()
updated_at      timestamp NOT NULL DEFAULT now()
deleted_at      timestamp         -- soft delete
-- Indexes: deviation_number (unique), product_id, status, date_opened
```

**`deviations` table** (unused, will be dropped):
```sql
id              uuid PK DEFAULT gen_random_uuid()
shipment_id     uuid NOT NULL FK -> shipments(id) ON DELETE CASCADE
source          text              -- 'Fabricator', 'Lab', 'Internal'
deviation_number text
title           text
description     text
status          text
opened_at       date
closed_at       date
created_at/updated_at/deleted_at timestamps
```

**`deviation_detections` table** (AI analysis, stays as-is):
```sql
id              uuid PK
shipment_id     uuid FK -> shipments(id) ON DELETE CASCADE
analysis_type   varchar(20)       -- 'mentions' | 'cross_document'
documents_hash  text              -- SHA-256 for cache invalidation
documents_analyzed  jsonb         -- [{id, type, filename}]
deviations_found    jsonb         -- DeviationDetectionResult[]
ai_summary      text
confidence      decimal(4,3)
status          varchar(20)       -- 'pending' | 'processing' | 'completed' | 'failed'
error_message   text
analyzed_at     timestamp
```

**Deviation fields scattered in other tables:**
- `quality_reviews.fabricator_deviation_number` (text)
- `quality_reviews.fabricator_rework_number` (text)
- `final_dispositions.internal_deviation_number` (text)
- `final_dispositions.testing_lab_deviation_number` (text)
- `document_provisions` JSONB on shipments: `fabricatorDeviationNumber`, `recordDeviationNumber`, `testingLabDeviationNumber`

### Existing Document Extraction Schemas

**Fabricator Deviation** (`api-schemas/fabricator-deviation.json`):
```
FabricatorDeviationExtraction:
  reportIdentification:
    deviationNumber: string
    dateInitiated: date
  productDetails:
    customerName, productName, itemNumber, customerLotNumber
  deviationSummary:
    eventDescription: string
    impactAssessment: string
  actionsTaken:
    correctiveActionSummary: string
    preventiveActionSummary: string
```

**Lab Deviation / OOS** (`api-schemas/lab-deviation.json`):
```
OosLabInvestigationExtraction:
  reportIdentification:
    investigationNumber: string
    reportDate: date
  productDetails:
    productName, lotNumbers: string[]
  oosDetails:
    testName, specification, result
  investigationConclusion:
    assignableCauseFound: boolean
    conclusionSummary: string
```

These schemas are mapped in `SchemaConverterService` and sent to the ML pipeline. Extracted data lands in `document_parsed_fields` (EAV table) but **never flows to any deviation table**.

### Existing Frontend

**Report page** (`/reports/products/deviations`) exists with:
- 4 summary cards: Total, Open (red), In Progress (amber), Closed (green)
- 2 charts: Doughnut "by Status" + Line "Over Time" (6 months)
- Filters: search, status dropdown, date range
- Table: Deviation #, Product, Description, Status tag, Opened, Closed, View button
- Export CSV button (inline pattern: builds array → escapes → Blob → download)
- Uses raw `HttpClient` calling `GET /deviations` directly (not `DeviationsService`)
- `viewDetails()` just shows a toast — no detail page or dialog

**Problems:**
- Backend `GET /deviations` doesn't join products → `productName` is always empty
- No `source` field to distinguish Fabricator vs Lab vs Internal
- No detail view
- Stats computed on frontend from raw data (no aggregation endpoint)

**Existing `DeviationsService`** (frontend, not exported from index.ts):
```typescript
getByProductId(productId)  // GET /products/:productId/deviations
create(data)               // POST /products/:productId/deviations
update(productId, id, data)// PATCH /products/:productId/deviations/:id
delete(productId, id)      // DELETE /products/:productId/deviations/:id
getAll()                   // GET /deviations
getById(id)                // GET /deviations/:id
```

**Existing `AddDeviationDialogComponent`** (used in product edit form):
- Fields: Deviation Number (required), Status dropdown, Date Opened, Date Closed, Description, Reference Note, Impact, Resolution
- Status options: Open, In Progress, Under Review, Closed, Cancelled
- No product selector (assumes product context from parent)
- No source field

---

## Goal

A unified Deviations feature where:
- Deviations are **created manually** or **auto-created from uploaded documents** during disposition
- Each deviation belongs to a **product** and optionally to a **shipment**
- A single report page shows all deviations with filtering, stats, drill-down, and CSV/PDF export
- Three deviation sources: **Fabricator Deviation**, **Test Lab Deviation (OOS)**, **Internal**
- Code checks permissions, not role names

---

## Data Model Changes

### Extended `product_deviations` table

```sql
-- New columns
ALTER TABLE product_deviations ADD COLUMN source varchar(20) DEFAULT 'Internal';
ALTER TABLE product_deviations ADD COLUMN shipment_id uuid;
ALTER TABLE product_deviations ADD COLUMN lot_number varchar(100);
ALTER TABLE product_deviations ADD COLUMN corrective_action text;
ALTER TABLE product_deviations ADD COLUMN preventive_action text;
ALTER TABLE product_deviations ADD COLUMN source_document_id uuid;

-- Constraints
ALTER TABLE product_deviations ADD CONSTRAINT fk_deviation_shipment
    FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE SET NULL;
ALTER TABLE product_deviations ADD CONSTRAINT fk_deviation_source_document
    FOREIGN KEY (source_document_id) REFERENCES shipment_documents(id) ON DELETE SET NULL;

-- Indexes
CREATE INDEX idx_product_deviations_shipment ON product_deviations(shipment_id);
CREATE INDEX idx_product_deviations_source ON product_deviations(source);

-- Drop unused table
DROP TABLE IF EXISTS deviations;
```

### Updated Entity

```typescript
@Entity('product_deviations')
export class DeviationsEntity {
    @PrimaryGeneratedColumn('uuid') id: string;

    // Core fields (existing)
    @Column({ type: 'varchar', length: 50, unique: true, name: 'deviation_number' })
    deviationNumber: string;

    @Column({ type: 'uuid', name: 'product_id' })
    productId: string;

    @ManyToOne(() => ProductEntity)
    @JoinColumn({ name: 'product_id' })
    product: ProductEntity;

    @Column({ type: 'text', nullable: true })
    description: string;

    @Column({ type: 'text', nullable: true, name: 'reference_note' })
    referenceNote: string;

    @Column({ type: 'date', nullable: true, name: 'date_opened' })
    dateOpened: Date;

    @Column({ type: 'date', nullable: true, name: 'date_closed' })
    dateClosed: Date;

    @Column({ type: 'varchar', length: 50, nullable: true })
    status: string; // Open, In Progress, Under Review, Closed, Cancelled

    @Column({ type: 'text', nullable: true })
    impact: string;

    @Column({ type: 'text', nullable: true })
    resolution: string;

    // New fields
    @Column({ type: 'varchar', length: 20, default: 'Internal' })
    source: string; // 'Fabricator', 'TestLab', 'Internal'

    @Column({ type: 'uuid', nullable: true, name: 'shipment_id' })
    shipmentId: string | null;

    @ManyToOne(() => ShipmentEntity, { nullable: true })
    @JoinColumn({ name: 'shipment_id' })
    shipment: ShipmentEntity;

    @Column({ type: 'varchar', length: 100, nullable: true, name: 'lot_number' })
    lotNumber: string | null;

    @Column({ type: 'text', nullable: true, name: 'corrective_action' })
    correctiveAction: string | null;

    @Column({ type: 'text', nullable: true, name: 'preventive_action' })
    preventiveAction: string | null;

    @Column({ type: 'uuid', nullable: true, name: 'source_document_id' })
    sourceDocumentId: string | null;

    // Timestamps (existing)
    @CreateDateColumn({ type: 'timestamp', name: 'created_at' }) createdAt: Date;
    @UpdateDateColumn({ type: 'timestamp', name: 'updated_at' }) updatedAt: Date;
    @DeleteDateColumn({ type: 'timestamp', nullable: true, name: 'deleted_at' }) deletedAt: Date | null;
}
```

---

## Backend Changes

### 1. `deviations.service.ts` — Enhanced findAll + Stats + Upsert

```typescript
// Enhanced findAll with product join and filters
async findAll(query: DeviationQueryDto): Promise<PaginatedResult<DeviationsEntity>> {
    const qb = this.deviationsRepository.createQueryBuilder('d')
        .leftJoinAndSelect('d.product', 'product')
        .where('d.deletedAt IS NULL');

    if (query.search) {
        qb.andWhere('(d.deviationNumber ILIKE :s OR d.description ILIKE :s OR product.productName ILIKE :s)', { s: `%${query.search}%` });
    }
    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.source) qb.andWhere('d.source = :source', { source: query.source });
    if (query.productId) qb.andWhere('d.productId = :pid', { pid: query.productId });
    if (query.dateFrom) qb.andWhere('d.dateOpened >= :from', { from: query.dateFrom });
    if (query.dateTo) qb.andWhere('d.dateOpened <= :to', { to: query.dateTo });

    qb.orderBy('d.dateOpened', 'DESC', 'NULLS LAST');
    // ... pagination
}

// Stats endpoint
async getStats(): Promise<DeviationStatsDto> {
    const rows = await this.deviationsRepository.createQueryBuilder('d')
        .select('d.status', 'status')
        .addSelect('COUNT(*)', 'count')
        .where('d.deletedAt IS NULL')
        .groupBy('d.status')
        .getRawMany();

    // Timeline: last 6 months, opened vs closed per month
    const timeline = await this.deviationsRepository.query(`
        SELECT
            to_char(date_trunc('month', date_opened), 'YYYY-MM') AS month,
            COUNT(*) FILTER (WHERE date_opened IS NOT NULL) AS opened,
            COUNT(*) FILTER (WHERE date_closed IS NOT NULL) AS closed
        FROM product_deviations
        WHERE deleted_at IS NULL AND date_opened >= NOW() - INTERVAL '6 months'
        GROUP BY date_trunc('month', date_opened)
        ORDER BY month
    `);

    return { total, open, inProgress, closed, timeline };
}

// Upsert for auto-creation from ML callback
async upsertFromDocument(data: {
    deviationNumber: string;
    productId: string;
    shipmentId: string;
    source: 'Fabricator' | 'TestLab';
    sourceDocumentId: string;
    description?: string;
    impact?: string;
    lotNumber?: string;
    correctiveAction?: string;
    preventiveAction?: string;
    dateOpened?: Date;
}): Promise<DeviationsEntity> {
    const existing = await this.deviationsRepository.findOne({
        where: { deviationNumber: data.deviationNumber, deletedAt: IsNull() }
    });
    if (existing) {
        // Update with new data but don't overwrite user edits
        return this.deviationsRepository.save({ ...existing, ...data, id: existing.id });
    }
    return this.deviationsRepository.save(
        this.deviationsRepository.create({ ...data, status: 'Open' })
    );
}
```

### 2. `deviations.controller.ts` — New Endpoints

```typescript
@Get('stats')
@ApiOperation({ summary: 'Get deviation statistics' })
async getStats(): Promise<DeviationStatsDto> {
    return this.deviationsService.getStats();
}

@Get('export/pdf/:id')
@ApiOperation({ summary: 'Export single deviation as PDF' })
async exportPdf(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const buffer = await this.deviationsService.generatePdf(id);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename=deviation-${id}.pdf` });
    res.send(buffer);
}
```

### 3. `shipments.service.ts` — Auto-create from ML Callback

In `handleMLCallback()`, after document parsing completes and deviation detection is triggered (line ~1274):

```typescript
// After: this.deviationDetectionService.analyzeShipmentIfNeeded(shipmentId)
// Add: Auto-create deviation record from extracted data
if (['FabricatorDeviation', 'LabDeviation'].includes(document.documentType)) {
    await this.createDeviationFromParsedDocument(shipmentId, document);
}
```

```typescript
private async createDeviationFromParsedDocument(shipmentId: string, document: ShipmentDocumentEntity): Promise<void> {
    const fields = await this.documentParsedFieldRepository.find({
        where: { documentId: document.id }
    });
    const fieldMap = Object.fromEntries(fields.map(f => [f.fieldKey, f.fieldValue]));

    const shipment = await this.shipmentsRepository.findOne({ where: { id: shipmentId } });

    if (document.documentType === 'FabricatorDeviation') {
        await this.deviationsService.upsertFromDocument({
            deviationNumber: fieldMap['reportIdentification.deviationNumber'] || `FD-${shipmentId.slice(0,8)}`,
            productId: shipment.productId,
            shipmentId,
            source: 'Fabricator',
            sourceDocumentId: document.id,
            description: fieldMap['deviationSummary.eventDescription'],
            impact: fieldMap['deviationSummary.impactAssessment'],
            correctiveAction: fieldMap['actionsTaken.correctiveActionSummary'],
            preventiveAction: fieldMap['actionsTaken.preventiveActionSummary'],
            lotNumber: fieldMap['productDetails.customerLotNumber'],
            dateOpened: fieldMap['reportIdentification.dateInitiated'] ? new Date(fieldMap['reportIdentification.dateInitiated']) : new Date(),
        });
    } else if (document.documentType === 'LabDeviation') {
        await this.deviationsService.upsertFromDocument({
            deviationNumber: fieldMap['reportIdentification.investigationNumber'] || `LD-${shipmentId.slice(0,8)}`,
            productId: shipment.productId,
            shipmentId,
            source: 'TestLab',
            sourceDocumentId: document.id,
            description: `OOS: ${fieldMap['oosDetails.testName'] || ''} — Result: ${fieldMap['oosDetails.result'] || ''} (Spec: ${fieldMap['oosDetails.specification'] || ''})`,
            impact: fieldMap['investigationConclusion.conclusionSummary'],
            lotNumber: (fieldMap['productDetails.lotNumbers'] || ''),
            dateOpened: fieldMap['reportIdentification.reportDate'] ? new Date(fieldMap['reportIdentification.reportDate']) : new Date(),
        });
    }
}
```

---

## PDF Generation

### Pattern (follows `PackagingInspectionPdfService`)

1. Service method `generatePdf(deviationId)` in `deviations.service.ts`
2. Fetches deviation with product join
3. Builds HTML template string with all fields
4. Calls `PdfGeneratorService.generatePdfFromHtml(html)` (shared Puppeteer service)
5. Returns `Buffer`

### Deviation PDF Template

```
+--------------------------------------------------+
|  Q&C SERVICES      QUALITY RECORD                |
|                     Deviation Report              |
+--------------------------------------------------+
|                                                   |
|  Deviation #:  DEV-2024-001                       |
|  Source:       Fabricator Deviation                |
|  Status:       Open                               |
|                                                   |
+--------------------------------------------------+
|  PRODUCT INFORMATION                              |
|  Product:      Acetaminophen 500mg Tablets        |
|  Product Code: ACT-500                            |
|  Lot Number:   LOT-2024-0312                      |
|  Customer:     UCB Canada                         |
+--------------------------------------------------+
|  DEVIATION DETAILS                                |
|  Date Opened:  January 15, 2026                   |
|  Date Closed:  —                                  |
|  Description:  Temperature excursion during...    |
|  Impact:       No impact on product quality...    |
|  Reference:    See Stability Study ST-2024-007    |
+--------------------------------------------------+
|  ACTIONS                                          |
|  Corrective:   Recalibrated temperature mon...    |
|  Preventive:   Added redundant temperature...     |
|  Resolution:   —                                  |
+--------------------------------------------------+
|  LINKED DISPOSITION                               |
|  Shipment:     SHP-2024-0045                      |
|  Source Doc:    FabricatorDeviation_UCB_2024.pdf   |
+--------------------------------------------------+
|  Prepared by: ___________  Date: ___________      |
+--------------------------------------------------+
```

### Implementation

```typescript
// In deviations.service.ts
async generatePdf(id: string): Promise<Buffer> {
    const deviation = await this.deviationsRepository.findOne({
        where: { id },
        relations: ['product'],
    });
    if (!deviation) throw new NotFoundException(`Deviation ${id} not found`);

    const html = this.buildDeviationPdfHtml(deviation);
    return this.pdfGeneratorService.generatePdfFromHtml(html);
}

private buildDeviationPdfHtml(d: DeviationsEntity): string {
    const sourceLabel = { Fabricator: 'Fabricator Deviation', TestLab: 'Test Lab Deviation (OOS)', Internal: 'Internal Deviation' }[d.source] || d.source;
    const statusClass = { Open: 'red', 'In Progress': 'orange', Closed: 'green' }[d.status] || 'gray';

    return `
    <!DOCTYPE html>
    <html><head><meta charset="UTF-8">
    <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 32px; color: #1f2937; }
        .header { border: 2px solid #000; display: flex; margin-bottom: 24px; }
        .header-logo { width: 30%; padding: 16px; border-right: 2px solid #000; text-align: center; }
        .header-title { width: 70%; padding: 16px; text-align: center; }
        .logo-text { color: #16a34a; font-weight: bold; font-size: 22px; }
        .section { border: 2px solid #000; margin-bottom: 16px; }
        .section-title { background: #f3f4f6; padding: 10px 16px; font-weight: bold; font-size: 13px; border-bottom: 2px solid #000; }
        .field-row { display: flex; border-bottom: 1px solid #e5e7eb; }
        .field-row:last-child { border-bottom: none; }
        .field-label { width: 35%; padding: 8px 16px; font-weight: 600; font-size: 12px; background: #fafafa; }
        .field-value { width: 65%; padding: 8px 16px; font-size: 12px; }
        .status-badge { display: inline-block; padding: 2px 10px; border-radius: 4px; font-size: 11px; font-weight: bold; color: white; background: ${statusClass === 'red' ? '#dc2626' : statusClass === 'orange' ? '#f59e0b' : '#16a34a'}; }
    </style></head>
    <body>
        <div class="header">
            <div class="header-logo"><div class="logo-text">Q&C SERVICES</div></div>
            <div class="header-title">
                <div style="font-weight:bold;font-size:12px;">QUALITY RECORD</div>
                <div style="font-weight:bold;font-size:18px;">Deviation Report</div>
            </div>
        </div>
        <div class="section">
            <div class="section-title">IDENTIFICATION</div>
            <div class="field-row"><div class="field-label">Deviation #</div><div class="field-value">${d.deviationNumber || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Source</div><div class="field-value">${sourceLabel}</div></div>
            <div class="field-row"><div class="field-label">Status</div><div class="field-value"><span class="status-badge">${d.status || 'N/A'}</span></div></div>
        </div>
        <div class="section">
            <div class="section-title">PRODUCT INFORMATION</div>
            <div class="field-row"><div class="field-label">Product</div><div class="field-value">${d.product?.productName || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Product Code</div><div class="field-value">${d.product?.clientProductNumber || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Lot Number</div><div class="field-value">${d.lotNumber || 'N/A'}</div></div>
        </div>
        <div class="section">
            <div class="section-title">DEVIATION DETAILS</div>
            <div class="field-row"><div class="field-label">Date Opened</div><div class="field-value">${d.dateOpened ? new Date(d.dateOpened).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Date Closed</div><div class="field-value">${d.dateClosed ? new Date(d.dateClosed).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '—'}</div></div>
            <div class="field-row"><div class="field-label">Description</div><div class="field-value">${d.description || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Impact Assessment</div><div class="field-value">${d.impact || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Reference Note</div><div class="field-value">${d.referenceNote || 'N/A'}</div></div>
        </div>
        <div class="section">
            <div class="section-title">ACTIONS & RESOLUTION</div>
            <div class="field-row"><div class="field-label">Corrective Action</div><div class="field-value">${d.correctiveAction || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Preventive Action</div><div class="field-value">${d.preventiveAction || 'N/A'}</div></div>
            <div class="field-row"><div class="field-label">Resolution</div><div class="field-value">${d.resolution || 'N/A'}</div></div>
        </div>
    </body></html>`;
}
```

---

## Frontend Changes

### 1. Fix Report Page (`product-deviations-report.component.ts`)

- Switch from raw `HttpClient` to `DeviationsService`
- Call `GET /deviations/stats` for summary cards and charts (instead of computing on frontend)
- Add `source` column to table with colored tag (Fabricator=blue, TestLab=purple, Internal=gray)
- Add `source` filter dropdown alongside status filter
- Add `lotNumber` column
- Fix `viewDetails()` to navigate to `/reports/products/deviations/:id`
- Add context menu: View, Edit, Export PDF, Delete
- Add "Export PDF" button per row (calls `GET /deviations/export/pdf/:id`)

### 2. New Deviation Detail Page

**Route:** `/reports/products/deviations/:id`

**Pattern:** Follow `confirmatory-testing-detail.component.ts`

```
+--------------------------------------------------+
|  <- Back to Deviations     [Edit] [Export PDF]    |
+--------------------------------------------------+
|  DEV-2024-001              Status: Open           |
|  Fabricator Deviation      Opened: Jan 15, 2026   |
+--------------------------------------------------+
|  Product Information                              |
|  Product: Acetaminophen 500mg | Code: ACT-500     |
|  Lot: LOT-2024-0312                               |
+--------------------------------------------------+
|  Deviation Details                                |
|  Description: Temperature excursion during...     |
|  Impact: No impact on product quality...          |
|  Reference: See Stability Study ST-2024-007       |
+--------------------------------------------------+
|  Actions & Resolution                             |
|  Corrective: Recalibrated temperature monitor     |
|  Preventive: Added redundant temperature probe    |
|  Resolution: —                                    |
+--------------------------------------------------+
|  Linked Disposition (if shipmentId)               |
|  Shipment: SHP-2024-0045  [View Disposition ->]   |
|  Source Document: FabricatorDeviation_UCB.pdf      |
+--------------------------------------------------+
|  Record Information                               |
|  Created: Feb 15, 2026    Updated: Feb 18, 2026   |
+--------------------------------------------------+
```

### 3. Extend `AddDeviationDialogComponent`

Add fields for standalone creation (when opened from report page, not product form):
- Product autocomplete search (using existing product search pattern)
- Source dropdown: Fabricator / Test Lab / Internal
- Lot Number text input

### 4. Export `DeviationsService` from `core/services/index.ts`

Currently not exported — add to barrel export.

### 5. Add to `DeviationsService`

```typescript
getStats(): Observable<DeviationStatsDto>
// GET /deviations/stats

exportPdf(id: string): Observable<Blob>
// GET /deviations/export/pdf/:id (responseType: 'blob')
```

---

## CSV Export

Already exists in the report component. Extend with new columns:

```typescript
const headers = [
    'Deviation Number', 'Source', 'Product', 'Product Code', 'Lot Number',
    'Description', 'Impact', 'Status', 'Date Opened', 'Date Closed',
    'Corrective Action', 'Preventive Action', 'Resolution', 'Reference Note'
];
```

---

## Files to Change

### Backend

| File | Change |
|------|--------|
| `products/entities/deviations.entity.ts` | Add `source`, `shipmentId`, `lotNumber`, `correctiveAction`, `preventiveAction`, `sourceDocumentId` |
| `products/services/deviations.service.ts` | Add findAll with join/filters, `getStats()`, `upsertFromDocument()`, `generatePdf()` |
| `products/controllers/deviations.controller.ts` | Add `GET /deviations/stats`, `GET /deviations/export/pdf/:id`, query filters |
| `shipments/services/shipments.service.ts` | Add `createDeviationFromParsedDocument()`, call from ML callback |
| `shipments/entities/deviation.entity.ts` | **DELETE** (unused) |
| `shipments/entities/shipment.entity.ts` | Remove `deviations` relation to deleted entity |
| New migration | Add columns, drop `deviations` table |

### Frontend

| File | Change |
|------|--------|
| `reports/components/products/product-deviations-report.component.ts` | Use stats endpoint, add source column/filter, fix viewDetails |
| New: `reports/components/products/deviation-detail.component.ts` | Detail page with PDF export |
| `reports/reports.routes.ts` | Add `products/deviations/:id` route |
| `shared/components/dialogs/add-deviation-dialog.component.ts` | Add source, lot number, product autocomplete |
| `core/services/deviations.service.ts` | Add `getStats()`, `exportPdf()` |
| `core/services/index.ts` | Export `DeviationsService` |

---

## Migration

```sql
-- Add new columns to product_deviations
ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS source varchar(20) DEFAULT 'Internal';
ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS shipment_id uuid;
ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS lot_number varchar(100);
ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS corrective_action text;
ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS preventive_action text;
ALTER TABLE product_deviations ADD COLUMN IF NOT EXISTS source_document_id uuid;

-- Foreign keys
ALTER TABLE product_deviations ADD CONSTRAINT fk_deviation_shipment
    FOREIGN KEY (shipment_id) REFERENCES shipments(id) ON DELETE SET NULL;
ALTER TABLE product_deviations ADD CONSTRAINT fk_deviation_source_document
    FOREIGN KEY (source_document_id) REFERENCES shipment_documents(id) ON DELETE SET NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_product_deviations_shipment ON product_deviations(shipment_id);
CREATE INDEX IF NOT EXISTS idx_product_deviations_source ON product_deviations(source);

-- Drop unused table from shipments module
DROP TABLE IF EXISTS deviations;
```

---

## Implementation Order

1. **Migration + entity changes** — add columns, drop unused table
2. **Backend service** — findAll with join/filters, stats, upsert, PDF generation
3. **Backend controller** — stats endpoint, PDF export endpoint, query filters
4. **ML callback integration** — auto-create deviations from parsed documents
5. **Frontend report page** — stats, source column, fix viewDetails navigation
6. **Frontend detail page** — new component following confirmatory-testing pattern
7. **Frontend dialog** — extend AddDeviationDialog with source/product/lot fields
8. **Export DeviationsService** from index.ts

---

## What We're NOT Doing (Keep Simple)

- Not building a separate deviations module — keep under `products` since every deviation belongs to a product
- Not building a CAPA tracker — just corrective/preventive action text fields
- Not building deviation workflows/approvals — simple status tracking (Open -> In Progress -> Closed)
- Not connecting AI detection results to deviation records automatically — AI detection stays informational
- Not removing the existing product form deviations section — it continues to work as-is
- Not building a bulk PDF export — single deviation PDF only
- Not adding email notifications for deviation status changes (future feature)
