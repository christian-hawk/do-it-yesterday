# AI Templating Module

Provides a simple templating system for document extraction, allowing users to select fields from dropdowns and add custom fields based on client requirements.

**Navigation:** [← Module List](./NAVIGATION.md) | [AI Processing](./ai_processor.md) | [Clients](./clients.md) | [Projects](./projects.md)

## Key Components

* **Template Types**
  * Laboratory Test Results
  * Warehouse Receiving Information
  * Certificate of Analysis
  * Certificate of Conformance
  * Shipping Documentation

* **Field Selection Interface**
  * Dropdown selection of standard fields
  * Client-specific instructions for fields
  * Custom field creation for unique needs
  * Option to send custom fields to notes

* **Client-Specific Instructions**
  * Tailored guidance based on client type
  * Field-specific instructions by client
  * Examples of expected values

## Field Categories

All field types are treated similarly, just with different values:

* **Product Information**
  * Product Name/Description
  * Product Code
  * Lot/Batch Number
  * Strength/Size
  * Quantity
  * Manufacturing Date
  * Expiry Date

* **Testing Information**
  * Test Method
  * Specification Range
  * Actual Results
  * Pass/Fail Status
  * Testing Date
  * Analyst Name

* **Shipping Information**
  * Carrier Name
  * Tracking Number
  * Receipt Date
  * Container Number
  * Purchase Order Reference
  * Temperature Monitoring

* **Custom Fields**
  * Client-specific requirements
  * Special handling notes
  * Non-standard observations
  * Additional testing

## User Interface

### Template Editor with Model Selection

```
┌─ Template Editor: Laboratory Test Results ────────────────────────────────────┐
│ Client: [Acme Pharma ▼]              Document Type: [Lab Test Results ▼]      │
│ AI Model: [Model Name ▼]                                                      │
├───────────────────────────────────────────────────────────────────────────────┤
│ Selected Fields:                                                              │
│                                                                               │
│ 1. Product Name       [Required]  [Client Instructions ▼]         [Remove]    │
│ 2. Lot Number         [Required]  [Client Instructions ▼]         [Remove]    │
│ 3. Test Method        [Required]  [Client Instructions ▼]         [Remove]    │
│ 4. Specification      [Required]  [Client Instructions ▼]         [Remove]    │
│ 5. Test Results       [Required]  [Client Instructions ▼]         [Remove]    │
│ 6. Testing Date       [Required]  [Client Instructions ▼]         [Remove]    │
│ 7. Storage Conditions [Add to Notes ✓]                            [Remove]    │
│                                                                               │
│ Add Field: [Select Field ▼]  [+ Custom Field]                                 │
│                                                                               │
│ Field Options:                                                                │
│ • Show client instructions on document upload                                 │
│ • Validate extracted values against expected formats                          │
│ • Flag potential issues for review                                            │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Expanded Add Field Dropdown

```
┌─ Template Editor: Laboratory Test Results ────────────────────────────────────┐
│ Client: [Acme Pharma ▼]              Document Type: [Lab Test Results ▼]      │
│ AI Model: [Model Name ▼]                                                      │
├───────────────────────────────────────────────────────────────────────────────┤
│ Selected Fields:                                                              │
│                                                                               │
│ 1. Product Name       [Required]  [Client Instructions ▼]         [Remove]    │
│ 2. Lot Number         [Required]  [Client Instructions ▼]         [Remove]    │
│ 3. Test Method        [Required]  [Client Instructions ▼]         [Remove]    │
│ 4. Specification      [Required]  [Client Instructions ▼]         [Remove]    │
│ 5. Test Results       [Required]  [Client Instructions ▼]         [Remove]    │
│ 6. Testing Date       [Required]  [Client Instructions ▼]         [Remove]    │
│ 7. Storage Conditions [Add to Notes ✓]                            [Remove]    │
│                                                                               │
│ Add Field: ┌─────────────────────────────────┐  [+ Custom Field]              │
│            │ Product Information             │                                │
│            │  ├─ Strength/Size               │                                │
│            │  ├─ Dosage Form                 │                                │
│            │  ├─ Manufacturer                │                                │
│            │  └─ Expiry Date                 │                                │
│            │ Testing Information             │                                │
│            │  ├─ Analyst Name                │                                │
│            │  ├─ Reference Standards         │                                │
│            │  ├─ Quality Control Samples     │                                │
│            │  └─ Approval Signatures         │                                │
│            │ Custom Fields                   │                                │
│            │  ├─ Temperature Requirements    │                                │
│            │  ├─ Special Handling Notes      │                                │
│            │  └─ Additional Testing          │                                │
│            └─────────────────────────────────┘                                │
│                                                                               │
│ Field Options:                                                                │
│ • Show client instructions on document upload                                 │
│ • Validate extracted values against expected formats                          │
│ • Flag potential issues for review                                            │
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘
```

### AI Model Selection Dropdown

```
┌─ Template Editor: Laboratory Test Results ────────────────────────────────────┐
│ Client: [Acme Pharma ▼]              Document Type: [Lab Test Results ▼]      │
│ AI Model: ┌───────────────────────┐                                           │
│           │ Google AI Model v...  │                                           │
│           │ Anthropic Model v...  │                                           │
│           │ OpenAI Model v...     │                                           │
│           │ Internal Model v...   │                                           │
│           └───────────────────────┘                                           │
├───────────────────────────────────────────────────────────────────────────────┤
│ Selected Fields:                                                              │
│                                                                               │
│ 1. Product Name       [Required]  [Client Instructions ▼]         [Remove]    │
│ 2. Lot Number         [Required]  [Client Instructions ▼]         [Remove]    │
│ 3. Test Method        [Required]  [Client Instructions ▼]         [Remove]    │
│                                                                               │
│ Model Selection Tips:                                                         │
│ • Antropic Model XYZ: Best accuracy for complex documents and tables          │
│ • Goodle Model ZYX: Good balance of speed and accuracy                        │
│ • OpenAI Model ZZZ: Fastest processing, ideal for high-volume  documents      │
│ • Internal Model XXX: Strong at sentiment analysis                            |
│ • ...                                                                         |
│                                                                               │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Template Testing Interface

```
┌─ Template Test: Laboratory Test Results ──────────────────────────────────────┐
│ Client: Acme Pharma    Document Type: Lab Test Results    AI Model: ...       │
├───────────────────────────────────────────────────────────────────────────────┤
│ Test Document: [Select File] [sample_lab_results.pdf ▼]  [Run Test Extraction]│
│                                                                               │
│ Test Results:                                                                 │
│                                                                               │
│ Field Name          │ Extracted Value                   │ Status              │
│ ────────────────────┼──────────────────────────────────┼──────────────────────┤
│ Product Name        │ Acetaminophen 500mg Tablets      │ ✓                    │
│ Lot Number          │ ACT-12345                        │ ✓                    │
│ Test Method         │ HPLC                             │ ✓                    │
│ Specification       │ 95.0-105.0%                      │ ✓                    │
│ Test Results        │ 99.7%                            │ ✓                    │
│ Testing Date        │ 2023-03-15                       │ ✓                    │
│ Storage Conditions  │ Store below 25°C                 │ ✓ Added to Notes     │
│                                                                               │
│ [Save Results]                  [Edit Template]               [Save Template] │
└───────────────────────────────────────────────────────────────────────────────┘
```

## Template Creation Process

1. Select document type (Lab Results, Warehouse Receiving, etc.)
2. Choose client (determines available instructions)
3. Select AI model for extraction
4. Select fields from dropdown list
5. Add client-specific instructions as needed
6. Add custom fields that will go to notes if needed
7. Save template
8. Test with sample documents

## Client-Type Instructions

Field instructions can be customized based on client type:

```
Field: Lot Number
Instructions for Manufacturers: "Usually labeled as 'LOT' or 'Batch'"
Instructions for Distributors: "May appear as 'Item No.'" 
Instructions for Contract Labs: "Usually in upper right corner"
```

## Document Types

### Warehouse Receiving Report Templates
* Product identification fields
* Lot/batch information
* Quantity received
* Receipt date and time
* Carrier information
* Purchase order reference
* Container/trailer assessment
* Temperature monitoring data
* Visual inspection results

### Laboratory Test Result Templates
* Test identification fields
* Sample information
* Testing methodology
* Test parameters and specifications
* Actual results data
* Pass/fail indicators
* Testing dates
* Analyst information
* Quality control checks
* Approval signatures

### Certificate of Analysis Templates
* Product identification fields
* Manufacturer information
* Lot/batch details
* Manufacturing date
* Expiry date information
* Test parameters and acceptance criteria
* Test results
* Compliance statements
* Authorization signatures
* Specification document references

## Integration Points

* **AI Processing Module**
  * Template application during document processing
  * Extraction results feedback loop
  * Rule refinement from corrections
  * AI model selection and optimization

* **Clients Module**
  * Client association with templates
  * Client-specific rule sets
  * Template activation by client
  * Template history by client
  * Client-specific document mapping
  * Document format variations by client

* **Projects Module**
  * Template selection based on project type
  * Extraction result integration with project workflow
  * Custom field propagation to project notes

* **Document Management Module**
  * Document type recognition integration
  * Document structure analysis
  * Version-specific template application

## User Interface Components

* **Template Management Dashboard**
  * Template listing and filtering
  * Client-based template organization
  * Version comparison tools
  * Template duplication and modification
  * Template cloning across clients
  * Model performance comparison

* **Field Selection Interface**
  * Categorized field dropdown selector
  * Field preview and description
  * Client-specific field instructions
  * Required vs. optional field indicators
  * Custom field creation button
  * Field selection guidance by document type

* **Custom Field Manager**
  * Custom field creation form
  * Notes integration toggle
  * Custom field categorization
  * Field search and filtering

## User Stories

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Quality Control Officer | Select fields from a dropdown | I can quickly create templates without defining fields from scratch | • Categorized field dropdown<br>• Field search functionality<br>• Preview of field properties<br>• Quick selection of common fields<br>• Field dependency warnings |
| High | Quality Control Officer | Configure client-type specific instructions | I can ensure accurate extraction based on client category | • Client type dropdown<br>• Per-field instruction editor<br>• Instruction templates by client type<br>• Instruction preview<br>• Instruction validation |
| High | Quality Control Officer | Add custom fields that go into notes | I can capture non-standard information specific to clients | • Custom field creation interface<br>• Notes integration toggle<br>• Custom field validation<br>• Field preview in notes format<br>• Custom field categorization |
| High | Quality Control Officer | Create client-specific document templates | I can ensure accurate extraction for each client's unique documents | • Template creation interface<br>• Client association<br>• Document type selection<br>• Field configuration options<br>• Template testing capability |
| High | System Administrator | Select the AI model for each template | I can optimize for accuracy vs. processing time | • Model selection dropdown<br>• Performance comparison metrics<br>• Model recommendation engine<br>• Cost and performance estimates |
| Medium | Disposition Consultant | View extraction results with validation status | I can quickly identify areas requiring verification | • Extraction result visualization<br>• Field validation status<br>• Easy correction interface<br>• Template performance metrics |
| Medium | Quality Control Officer | Test templates against sample documents | I can ensure templates work correctly before deployment | • Batch testing interface<br>• Success/failure visualization<br>• Field-level result review<br>• Performance metrics calculation<br>• Sample document library |
| Medium | System Administrator | Configure document type definitions | I can standardize template creation across the system | • Document type configuration<br>• Standard field definitions<br>• Default extraction rules<br>• Template sharing across clients<br>• Global rule library |
| Low | Data Analyst | View template performance metrics | I can identify areas for template improvement | • Performance dashboard<br>• Success rate by field<br>• Client-specific metrics<br>• Trend analysis over time<br>• Failure pattern identification |
| Low | Quality Control Officer | Copy and modify existing templates | I can efficiently create similar templates | • Template duplication<br>• Cross-client template sharing<br>• Selective rule copying<br>• Batch field modification<br>• Template merge capabilities |

## Workflow Examples

### Laboratory Test Results Template

1. Create template with fields:
   * Product Name, Lot Number, Test Method, Specifications, Results
   * Custom fields for special testing requirements 
   * Select appropriate model based on suggestions

2. When document uploaded:
   * System extracts standard fields
   * Any custom fields are saved to notes
   * Potential issues highlighted for review

### Certificate of Analysis Template

1. Create template with fields:
   * Product Name, Lot Number, Manufacturing Date, Expiry Date
   * Test Parameters, Specifications, Results
   * Signatory Information
   * Select model for highest accuracy on complex tables

2. Add client-specific instructions:
   * "For Pharmaceutical Inc., parameters are in left column of table"
   * "For BioTech Solutions, check for QR code with lot verification"

3. Processing:
   * AI extracts data based on template rules and selected model
   * Information mapped to standard fields in system
   * Custom fields added to notes
   * Extraction quality assessed by field

## Compliance Requirements

* Template version audit trail
* Rule change history with user attribution
* Access control for template management