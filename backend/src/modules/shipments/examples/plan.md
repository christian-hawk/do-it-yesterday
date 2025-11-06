Cross-Verification Analysis Plan: Disposition Parsing with Master Product Database
Executive Summary
Based on my analysis of your codebase, I've identified a comprehensive approach to cross-verify parsed disposition data (from ML pipeline) against the Master Product Database and Client Information Records. This analysis covers the entire data flow from document upload to field validation.
Current Architecture Overview
1. Data Flow
User uploads document → 
ML Pipeline processes → 
Callback stores parsed fields → 
User reviews/edits → 
**[VALIDATION POINT - Currently Missing]** → 
User accepts → 
Export CSV
2. Key Components Identified
Component	Location	Purpose
Shipment Entity	shipment.entity.ts:38	Stores productId (UUID reference to products table)
Product Entity	product.entity.ts	Master Product Database with all product metadata
Document Parsed Fields	document-parsed-field.entity.ts	EAV storage for ML-extracted fields
Client Information Record	client-information-record.entity.ts	Client-specific configurations and products
ML Callback Handler	shipments.service.ts:484	Processes ML pipeline results
JSON Schemas	backend/src/api-schemas/*.json	Define expected fields with aliases
Cross-Verification Strategy
Phase 1: Product Code Verification
Fields to Cross-Verify from CoA/Documents:
Based on the CoA schema at coa.json:15, the following fields can be cross-verified:
Parsed Field	Product Entity Field	Aliases to Handle
metadata.product_name	productName, alternateName	"Product", "Product Name", "Customer Product"
metadata.batch_lot_number	Via BatchRecordsEntity.batchNumber	"Lot No.", "Batch No."
Product size/strength	size + sizeUnit	Needs parsing from product_name
DIN/NPN	din, npn	May appear in product identifiers
Fabricator name	Via ProductOrganizationRoleEntity (role='FABRICATOR')	Various fabricator name formats
Verification Points:
A. Product Name Matching
Location: After ML callback stores fields (line 562 in shipments.service.ts)
Logic:
Fuzzy match parsed product_name against products.productName and products.alternateName
Handle aliases from schema
Account for size variations ("Neupro 6mg" vs "Neupro 6mg/24h Patch")
Consider clientProductNumber for client-specific codes
B. Client-Product Relationship
Validation: Ensure parsed product belongs to the shipment's customer
Data Model: Products can be linked to Client Information Records through:
products table → MAH organization → client relationship
Client Information Record has associated products
C. Fabricator Verification
Parsed Field: Often in CoA or CoM as manufacturer/fabricator name
Database: ProductOrganizationRoleEntity with roleType = 'FABRICATOR'
Join Path:
Product → ProductOrganizationRole → Organization → organizationName
Phase 2: Multi-Field Cross-Verification
Additional Fields to Verify:
Field Category	Parsed Fields	Master DB Source	Validation Type
Expiry Dates	manufacturing_date + shelf life	products.shelfLifeMonths	Calculate expected expiry
Batch Sizes	Quantity received	products.batchSizes	Check against known sizes
Storage Conditions	Temperature from documents	products.labelledStorageConditions	Match requirements
Testing Requirements	Tests performed	ProductTestingRequirementsEntity	Verify required tests done
DIN/NPN	Regulatory numbers	products.din, products.npn	Exact match
Dosage Form	Product type	products.dosageForm (enum)	Standardize & match
Active Ingredients	From CoA composition	products.activeIngredients	Parse & verify
Warehouse	Receiving location	WarehouseDetailsEntity via CIR	Verify approved warehouse
Packaging	Package codes/UPC	products.upcGtin, PackagingComponentsEntity	Match packaging specs
Implementation Plan
1. Create Validation Service
File: backend/src/modules/shipments/services/field-validation.service.ts Key Methods:
class FieldValidationService {
  // Core validation
  validateProductCode(parsedName: string, productId: string): ValidationResult
  validateFabricator(parsedFab: string, productId: string): ValidationResult
  validateBatchSize(parsedQty: number, productId: string): ValidationResult
  validateExpiryCalculation(mfgDate: Date, expiryDate: Date, productId: string): ValidationResult
  
  // Cross-document validation
  validateLotNumberConsistency(shipmentId: string): ValidationResult
  validateClientProductRelationship(productId: string, customer: string): ValidationResult
  
  // Warehouse & client-specific
  validateWarehouseApproval(warehouse: string, clientRecordId: string): ValidationResult
  validateTestingRequirements(documentId: string, productId: string): ValidationResult
}
ValidationResult Schema:
interface ValidationResult {
  isValid: boolean;
  confidence: 'high' | 'medium' | 'low';
  issues: ValidationIssue[];
  suggestions: string[];
}

interface ValidationIssue {
  severity: 'error' | 'warning' | 'info';
  field: string;
  message: string;
  expected?: any;
  actual?: any;
  autoFixable: boolean;
}
2. Integration Points
A. Post-ML Callback Validation
Hook: After line 562 in handleMLCallback (after fields are saved)
Action: Run initial automated validation
Storage: Store validation results in new table document_field_validations
New Entity: DocumentFieldValidationEntity
{
  documentId: UUID;
  fieldKey: string;
  validationType: 'product_match' | 'fabricator' | 'batch_size' | ...;
  isValid: boolean;
  severity: 'error' | 'warning' | 'info';
  message: string;
  expectedValue?: string;
  actualValue?: string;
  validatedAt: timestamp;
}
B. Pre-Accept Validation
Hook: Before user accepts fields (line 163 in shipments.controller.ts)
Action: Re-validate with latest data, show warnings/errors to user
UI: Display validation badges next to confidence scores
C. Pre-Export Validation
Hook: Before CSV export (line 210 in shipments.controller.ts)
Action: Block export if critical validations fail
Requirement: All ERROR-level validations must be resolved
3. Database Schema Extensions
New Table: document_field_validations
CREATE TABLE document_field_validations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES shipment_documents(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  validation_type VARCHAR(50) NOT NULL,
  is_valid BOOLEAN NOT NULL,
  severity VARCHAR(20) NOT NULL,
  message TEXT NOT NULL,
  expected_value TEXT,
  actual_value TEXT,
  auto_fixable BOOLEAN DEFAULT FALSE,
  validated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_validations_document ON document_field_validations(document_id);
CREATE INDEX idx_validations_severity ON document_field_validations(severity);
Extend Shipment Entity
Add fields to track validation status:
@Column({ type: 'int', default: 0, name: 'validation_errors_count' })
validationErrorsCount: number;

@Column({ type: 'int', default: 0, name: 'validation_warnings_count' })
validationWarningsCount: number;

@Column({ type: 'timestamp', nullable: true, name: 'last_validated_at' })
lastValidatedAt: Date | null;
4. Validation Logic Examples
A. Product Name Matching
async validateProductCode(
  parsedProductName: string,
  shipmentId: string
): Promise<ValidationResult> {
  const shipment = await this.shipmentsRepo.findOne({
    where: { id: shipmentId },
    relations: ['product']
  });
  
  if (!shipment.productId) {
    return {
      isValid: false,
      confidence: 'low',
      issues: [{
        severity: 'warning',
        field: 'product_name',
        message: 'No product linked to shipment. Please link a product from Master Product Database.',
        autoFixable: false
      }],
      suggestions: ['Link product in shipment details before validating']
    };
  }
  
  const product = await this.productsService.findOne(shipment.productId);
  
  // Fuzzy matching logic
  const similarity = this.calculateSimilarity(
    parsedProductName.toLowerCase(),
    product.productName.toLowerCase()
  );
  
  // Check alternate name
  const altSimilarity = product.alternateName
    ? this.calculateSimilarity(parsedProductName.toLowerCase(), product.alternateName.toLowerCase())
    : 0;
  
  const maxSimilarity = Math.max(similarity, altSimilarity);
  
  if (maxSimilarity >= 0.95) {
    return {
      isValid: true,
      confidence: 'high',
      issues: [],
      suggestions: []
    };
  } else if (maxSimilarity >= 0.80) {
    return {
      isValid: true,
      confidence: 'medium',
      issues: [{
        severity: 'warning',
        field: 'product_name',
        message: `Parsed product name "${parsedProductName}" is similar but not exact match to "${product.productName}"`,
        expected: product.productName,
        actual: parsedProductName,
        autoFixable: true
      }],
      suggestions: [`Did you mean "${product.productName}"?`]
    };
  } else {
    return {
      isValid: false,
      confidence: 'low',
      issues: [{
        severity: 'error',
        field: 'product_name',
        message: `Parsed product name "${parsedProductName}" does not match linked product "${product.productName}"`,
        expected: product.productName,
        actual: parsedProductName,
        autoFixable: false
      }],
      suggestions: [
        'Verify the document is for the correct product',
        'Update shipment product link if incorrect',
        'Check for typos in parsed data'
      ]
    };
  }
}
B. Fabricator Verification
async validateFabricator(
  parsedFabricator: string,
  productId: string
): Promise<ValidationResult> {
  const productOrgs = await this.productOrgRoleRepo.find({
    where: { productId, roleType: 'FABRICATOR' },
    relations: ['organization']
  });
  
  if (!productOrgs.length) {
    return {
      isValid: false,
      confidence: 'low',
      issues: [{
        severity: 'warning',
        field: 'fabricator',
        message: 'No fabricators defined for this product in Master Product Database',
        autoFixable: false
      }],
      suggestions: ['Add fabricator to product record']
    };
  }
  
  // Check if parsed fabricator matches any approved fabricator
  const matches = productOrgs.filter(org => {
    const orgName = org.organization.organizationName.toLowerCase();
    const shortName = org.organization.shortName?.toLowerCase() || '';
    const parsed = parsedFabricator.toLowerCase();
    
    return orgName.includes(parsed) || 
           parsed.includes(orgName) ||
           (shortName && (shortName === parsed || parsed.includes(shortName)));
  });
  
  if (matches.length > 0) {
    return {
      isValid: true,
      confidence: 'high',
      issues: [],
      suggestions: []
    };
  } else {
    const approvedFabs = productOrgs.map(o => o.organization.organizationName).join(', ');
    return {
      isValid: false,
      confidence: 'low',
      issues: [{
        severity: 'error',
        field: 'fabricator',
        message: `Fabricator "${parsedFabricator}" is not in approved list for this product`,
        expected: approvedFabs,
        actual: parsedFabricator,
        autoFixable: false
      }],
      suggestions: [
        `Approved fabricators: ${approvedFabs}`,
        'Verify document authenticity',
        'Add fabricator to Master Product Database if legitimate'
      ]
    };
  }
}
C. Expiry Date Calculation
async validateExpiryCalculation(
  mfgDate: Date,
  expiryDate: Date,
  productId: string
): Promise<ValidationResult> {
  const product = await this.productsService.findOne(productId);
  
  if (!product.shelfLifeMonths) {
    return {
      isValid: true, // Can't validate if shelf life not defined
      confidence: 'low',
      issues: [{
        severity: 'info',
        field: 'expiry_date',
        message: 'Shelf life not defined in Master Product Database, cannot validate expiry calculation',
        autoFixable: false
      }],
      suggestions: ['Add shelf life to product record for automatic validation']
    };
  }
  
  // Calculate expected expiry
  const expectedExpiry = new Date(mfgDate);
  expectedExpiry.setMonth(expectedExpiry.getMonth() + product.shelfLifeMonths);
  
  // Allow 1 day tolerance for date formatting differences
  const daysDiff = Math.abs(
    (expectedExpiry.getTime() - expiryDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  if (daysDiff <= 1) {
    return {
      isValid: true,
      confidence: 'high',
      issues: [],
      suggestions: []
    };
  } else if (daysDiff <= 7) {
    return {
      isValid: true,
      confidence: 'medium',
      issues: [{
        severity: 'warning',
        field: 'expiry_date',
        message: `Expiry date differs from calculated value by ${Math.floor(daysDiff)} days`,
        expected: expectedExpiry.toISOString().split('T')[0],
        actual: expiryDate.toISOString().split('T')[0],
        autoFixable: true
      }],
      suggestions: [
        'Verify manufacture date is correct',
        'Check if shelf life has been updated'
      ]
    };
  } else {
    return {
      isValid: false,
      confidence: 'low',
      issues: [{
        severity: 'error',
        field: 'expiry_date',
        message: `Expiry date (${expiryDate.toISOString().split('T')[0]}) does not match calculated expiry based on ${product.shelfLifeMonths} month shelf life`,
        expected: expectedExpiry.toISOString().split('T')[0],
        actual: expiryDate.toISOString().split('T')[0],
        autoFixable: false
      }],
      suggestions: [
        'Verify document accuracy',
        'Check if product shelf life changed',
        'Investigate potential labeling error'
      ]
    };
  }
}
5. UI Integration Plan
Frontend Components to Update:
Review Parsed Data Tab (frontend)
Add validation badge next to confidence badge
Color coding:
Green checkmark: All validations pass
Yellow warning icon: Warnings present
Red X: Errors present
Click badge to see validation details modal
Validation Details Modal (new)
Validation Results for "Product Name"
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❌ ERROR: Product name mismatch

Parsed Value:  "Neupro 6mg Patch"
Expected:      "Neupro 6mg/24h Transdermal Patch"

Suggestions:
• Verify the document is for the correct product
• Update shipment product link if incorrect

[Accept Anyway] [Auto-Fix] [Change Product Link]
Disposition Summary Tab
Validation summary section
Group by severity: Errors, Warnings, Info
Quick filters to jump to problematic fields
Validation & Export Tab
Block export if errors exist
Show detailed validation report
Export button text: "Fix 3 errors to enable export"
6. Client-Specific Validation
Using Client Information Record data:
A. Warehouse Validation
async validateWarehouseApproval(
  parsedWarehouse: string,
  customerId: string
): Promise<ValidationResult> {
  // Find client record
  const clientRecord = await this.cirRepo.findOne({
    where: { clientName: customerId },
    relations: ['organizations']
  });
  
  if (!clientRecord) {
    return { /* warning: no CIR found */ };
  }
  
  // Get approved warehouses (3PL organizations)
  const warehouseOrgs = await this.warehouseDetailsRepo.find({
    where: { clientRecordId: clientRecord.id },
    relations: ['organization']
  });
  
  const approvedWarehouses = warehouseOrgs.map(w => w.organization.organizationName);
  const isApproved = approvedWarehouses.some(name => 
    name.toLowerCase().includes(parsedWarehouse.toLowerCase())
  );
  
  return isApproved 
    ? { isValid: true, ... } 
    : { 
        isValid: false,
        issues: [{
          severity: 'error',
          message: `Warehouse "${parsedWarehouse}" not approved for this client`,
          expected: approvedWarehouses.join(', ')
        }]
      };
}
B. Testing Requirements Validation
async validateTestingRequirements(
  documentId: string,
  productId: string
): Promise<ValidationResult> {
  // Get required tests from Master Product Database
  const requiredTests = await this.productTestingReqRepo.find({
    where: { productId, isRequired: true }
  });
  
  // Get tests mentioned in documents (from parsed fields across all docs in shipment)
  const shipment = await this.getShipmentByDocumentId(documentId);
  const performedTests = await this.extractPerformedTests(shipment.id);
  
  // Check if all required tests were performed
  const missingTests = requiredTests.filter(req => 
    !performedTests.some(perf => 
      perf.testType.toLowerCase() === req.testType.toLowerCase()
    )
  );
  
  if (missingTests.length > 0) {
    return {
      isValid: false,
      confidence: 'high',
      issues: [{
        severity: 'error',
        field: 'testing_requirements',
        message: `Missing required tests: ${missingTests.map(t => t.testType).join(', ')}`,
        autoFixable: false
      }],
      suggestions: [
        'Upload missing test reports',
        'Verify test exemption status',
        'Check UI Certification requirements'
      ]
    };
  }
  
  return { isValid: true, confidence: 'high', issues: [], suggestions: [] };
}
7. Cross-Document Validation
Validate consistency across multiple documents in same shipment:
async validateLotNumberConsistency(shipmentId: string): Promise<ValidationResult> {
  const documents = await this.shipmentDocsRepo.find({
    where: { shipmentId },
    relations: ['fields']
  });
  
  // Extract lot numbers from all documents
  const lotNumbers = new Set<string>();
  documents.forEach(doc => {
    const lotField = doc.fields.find(f => 
      f.fieldKey.includes('lot_number') || 
      f.fieldKey.includes('batch_lot_number')
    );
    if (lotField?.valueText) {
      lotNumbers.add(lotField.valueText);
    }
  });
  
  // Get shipment lot numbers
  const shipmentLots = await this.lotsRepo.find({ where: { shipmentId } });
  
  // Check for inconsistencies
  const issues: ValidationIssue[] = [];
  
  lotNumbers.forEach(lot => {
    if (!shipmentLots.some(sl => sl.lotNumber === lot)) {
      issues.push({
        severity: 'warning',
        field: 'lot_number',
        message: `Lot number "${lot}" found in documents but not in shipment lot list`,
        autoFixable: true
      });
    }
  });
  
  return {
    isValid: issues.length === 0,
    confidence: 'high',
    issues,
    suggestions: issues.length > 0 
      ? ['Add missing lot numbers to shipment']
      : []
  };
}
Recommended Implementation Phases
Phase 1: Core Infrastructure (Week 1-2)
 Create FieldValidationService
 Create DocumentFieldValidationEntity and migration
 Implement fuzzy matching utility functions
 Add validation fields to ShipmentEntity
Phase 2: Product Validation (Week 2-3)
 Product name validation
 Fabricator validation
 Batch size validation
 DIN/NPN validation
 Expiry date calculation validation
Phase 3: Integration (Week 3-4)
 Hook validation into ML callback
 Add validation endpoint for manual re-validation
 Update bulk accept to check validations
 Block export if errors exist
Phase 4: Frontend (Week 4-5)
 Add validation badges to review tab
 Create validation details modal
 Add validation summary to disposition tab
 Update export tab with validation gating
Phase 5: Advanced Validations (Week 5-6)
 Client-warehouse validation
 Testing requirements validation
 Cross-document consistency checks
 Storage conditions validation
Phase 6: Auto-Fix & Suggestions (Week 6-7)
 Implement auto-fix for high-confidence issues
 Add product linking suggestions
 Create validation override mechanism (with audit log)
 Build validation rules configuration UI
Additional Considerations
1. Performance Optimization
Cache product data during validation batch
Use database views for common joins
Index document_field_validations by shipment for dashboard queries
2. Audit Trail
Log all validation overrides
Track who accepted data despite validation warnings
Include validation status in shipment audit logs
3. Configuration
Make validation rules configurable per client
Allow severity levels to be adjusted
Support custom validation rules via plugins
4. Reporting
Weekly validation accuracy report
ML confidence vs validation accuracy correlation
Most common validation failures by document type
Update Todos

Analyze codebase architecture for cross-verification system

Document cross-verification plan for product codes and other fields
Summary
I've completed a comprehensive analysis of your codebase and created a detailed plan for cross-verifying parsed disposition data with the Master Product Database and Client Information Records.
Key Findings:
Current State: Your system has ML-based document parsing via ml-pipeline.service.ts that extracts fields into an EAV structure, but no validation against master data exists yet.
Critical Validation Points:
Product name/code matching (with fuzzy logic for variations)
Fabricator verification against approved organizations
Expiry date calculation validation
Batch size verification
Testing requirements compliance
Warehouse approval for clients
Cross-document consistency (lot numbers across CoA, CoM, etc.)
Architecture Approach:
New FieldValidationService to centralize all validation logic
New document_field_validations table to store validation results
Integration at 3 key points: post-ML callback, pre-accept, pre-export
UI badges showing validation status alongside ML confidence scores
Implementation Phases: 6-week phased approach starting with core infrastructure, then product validations, integration, frontend, and advanced validations.
