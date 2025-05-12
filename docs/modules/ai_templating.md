# AI Templating Module

Provides a configurable templating system for client-specific document extraction rules, enabling customized AI processing for different document types and client requirements within the pharmaceutical release process.

**Navigation:** [← Module List](./NAVIGATION.md) | [AI Processing](./ai_processing.md) | [Clients](./clients.md) | [Projects](./projects.md)

## Key Components

* **Template Management**
  * Client-specific extraction template creation
  * Document type classification and definition
  * Template versioning and history
  * Template validation and testing
  * Template library with reusable components
  * Client-specific rule sets

* **Simplified Field Selection Interface**
  * Dropdown-based field selection from standard field library
  * Client-type specific field instructions and validation
  * Custom field addition for unique requirements
  * Field tagging and categorization
  * Smart field recommendations based on document type
  * Field dependency management

* **Document Type Configuration**
  * Warehouse Receiving Report templates
  * Laboratory Test Result templates
  * Certificate of Analysis templates
  * Certificate of Conformance templates
  * Shipping documentation templates
  * Custom document type definition
  * Document structure mapping

* **Field Extraction Rules Engine**
  * Configurable field extraction patterns
  * Named entity recognition rules
  * Regular expression pattern library
  * Positional extraction parameters
  * Table structure recognition
  * Field relationship definitions
  * Data type validation rules
  * Fallback extraction strategies

* **Client-Specific Instruction System**
  * Tailored extraction instructions by client type
  * Industry-specific extraction guidance
  * Regulatory compliance considerations by client category
  * Special handling instructions based on client requirements
  * Client preference application
  * Client-specific validation thresholds

* **Custom Fields for Notes**
  * User-defined custom field creation
  * Integration with notes system
  * Free-text extraction for non-standard information
  * Custom field categorization and tagging
  * Template-level custom field organization
  * Project-level custom field inheritance
  * Custom field search and filtering

* **Rule Building Interface**
  * Visual rule creator for non-technical users
  * Extraction rule testing with sample documents
  * Performance metrics for rule evaluation
  * Rule suggestion based on document samples
  * AI-assisted rule generation
  * Rule improvement recommendations
  * Real-time rule validation

* **Extraction Logic Management**
  * Field dependency definitions
  * Conditional extraction logic
  * Multi-stage extraction workflows
  * Post-extraction transformations
  * Value normalization rules
  * Format standardization
  * Validation thresholds and confidence scoring
  * Error handling and fallback logic

* **Template Deployment System**
  * Client-specific template assignment
  * Template activation/deactivation controls
  * Staged deployment with validation
  * Version rollback capabilities
  * A/B testing for template improvements
  * Emergency override capabilities
  * Performance monitoring

## Technical Requirements

* **Template Engine Architecture**
  * Template definition schema
  * JSON-based rule serialization
  * Versioned template storage
  * Template inheritance framework
  * Extension point system
  * Cross-field validation framework
  * Rule set compilation for performance

* **Rule Evaluation Engine**
  * High-performance pattern matching
  * Distributed rule evaluation
  * Parallel field extraction
  * Resource optimization for complex rules
  * Caching of partial results
  * Incremental processing for large documents
  * Configurable timeout handling

* **Dropdown Field Selection System**
  * Field library management system
  * Dynamic field filtering by document type
  * Field metadata and description repository
  * Field usage statistics and recommendations
  * Field value validation rules
  * Custom field definition interface
  * Field dependency mapping

* **Template Visualization**
  * Document structure visualization
  * Field mapping overlay
  * Extraction result highlighting
  * Confidence score visualization
  * Extraction attempt history
  * Success/failure indicators by field
  * Template comparison views

* **Metrics and Performance**
  * Per-template success rates
  * Per-field extraction accuracy
  * Processing time tracking
  * Version performance comparison
  * Client-specific success metrics
  * Failure analysis tools
  * Continuous monitoring dashboard

* **API Framework**
  * Template CRUD operations API
  * Rule management endpoints
  * Template validation API
  * Batch testing interfaces
  * Versioning controls
  * Client-specific template endpoints
  * Template deployment API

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
* Receiving personnel information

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

* **Clients Module**
  * Client association with templates
  * Client-specific rule sets
  * Template activation by client
  * Template history by client
  * Client preferences for extraction
  * Client-specific document mapping
  * Document format variations by client
  * Client type categorization for instructions

* **AI Processing Module**
  * Template application during document processing
  * Extraction results feedback loop
  * Rule refinement from corrections
  * Confidence score integration
  * Processing pipeline integration
  * Model feedback for template improvement
  * Failure mode analysis

* **Projects Module**
  * Project-specific template overrides
  * Template selection based on project type
  * Extraction result integration with project workflow
  * Stage-specific document processing
  * Project context for ambiguous extractions
  * Document requirement tracking
  * Project-level extraction metrics
  * Custom field propagation to project notes

* **Document Management Module**
  * Document type recognition integration
  * Document structure analysis
  * Template recommendation by document
  * Document metadata enrichment
  * Version-specific template application
  * Document collection for template training
  * Template-driven document organization

## User Interface Components

* **Template Management Dashboard**
  * Template listing and filtering
  * Client-based template organization
  * Template status indicators
  * Performance metrics visualization
  * Version comparison tools
  * Template duplication and modification
  * Template sharing across clients

* **Field Selection Interface**
  * Categorized field dropdown selector
  * Field preview and description
  * Client-specific field instructions
  * Recently used fields quick access
  * Required vs. optional field indicators
  * Custom field creation button
  * Field selection guidance by document type
  * Drag-and-drop field ordering

* **Custom Field Manager**
  * Custom field creation form
  * Field type selection (text, numeric, date, etc.)
  * Notes integration toggle
  * Field validation rule builder
  * Custom field categorization
  * Field display settings
  * Field search and filtering
  * Usage statistics

* **Client-Type Instruction Panel**
  * Client type selection dropdown
  * Pre-defined instruction templates by client type
  * Instruction preview and editing
  * Instruction history and versioning
  * Instruction approval workflow
  * Regulatory reference linking
  * Multi-language instruction support

* **Rule Building Interface**
  * Visual rule editor
  * Sample document viewer
  * Field mapping tools
  * Pattern testing workbench
  * Live extraction preview
  * Rule library browser
  * Template validation feedback

* **Field Configuration Interface**
  * Field property editor
  * Data type selection
  * Validation rule builder
  * Field dependency mapper
  * Field transformation configuration
  * Default value management
  * Field confidence thresholds
  * Notes field linkage configuration

* **Testing and Validation Interface**
  * Batch document testing
  * Success/failure visualization
  * Field-level extraction results
  * Test results export
  * Historical test comparison
  * Edge case document library
  * Improvement recommendation engine

## Data Model

```
+----------------+       +-------------------+       +------------------+
| Client         |-------| Template          |-------| ExtractRule      |
+----------------+       +-------------------+       +------------------+
| ClientID (PK)  |       | TemplateID (PK)   |       | RuleID (PK)      |
| ClientName     |       | TemplateName      |       | FieldName        |
| ClientType     |       | DocumentType      |       | ExtractionLogic  |
| ...            |       | ClientID (FK)     |       | ValidationRules  |
|                |       | Version           |       | TemplateID (FK)  |
|                |       | Status            |       | Confidence       |
|                |       | ...               |       | IsCustomField    |
|                |       |                   |       | AddToNotes       |
+----------------+       +-------------------+       +------------------+
                                 |
                                 |
                         +-------------------+       +------------------+
                         | TemplateHistory   |       | CustomField      |
                         +-------------------+       +------------------+
                         | HistoryID (PK)    |       | FieldID (PK)     |
                         | TemplateID (FK)   |       | FieldName        |
                         | Version           |       | Description      |
                         | ChangedBy         |       | DataType         |
                         | ChangeDate        |       | AddToNotes       |
                         | ChangeDescription |       | ClientID (FK)    |
                         | ...               |       | ...              |
                         +-------------------+       +------------------+
                                                            |
                         +-------------------+              |
                         | ClientTypeInstr   |              |
                         +-------------------+              |
                         | InstrID (PK)      |              |
                         | ClientType        |              |
                         | FieldName         |              |
                         | Instructions      |       +------------------+
                         | ...               |       | FieldLibrary     |
                         |                   |       +------------------+
                         +-------------------+       | LibraryID (PK)   |
                                                    | FieldName        |
                                                    | DisplayName      |
                                                    | DocumentType     |
                                                    | Category         |
                                                    | DefaultRules     |
                                                    | ...              |
                                                    +------------------+
```

### Key Database Components

* **Template**: Core template definition with metadata
* **ExtractRule**: Individual field extraction rules within a template
* **TemplateHistory**: Historical versions of templates for rollback
* **DocumentType**: Document type classifications
* **RuleLibrary**: Reusable extraction patterns
* **ValidationRule**: Field-level validation definitions
* **ClientTemplateMapping**: Client-specific template assignments
* **TemplatePerformance**: Extraction success metrics
* **FieldLibrary**: Standard fields available in dropdown
* **CustomField**: User-defined fields for specific needs
* **ClientTypeInstr**: Client type specific instructions for fields

## Extraction Rule Format

Rules are defined in a structured format that includes:

```json
{
  "fieldName": "lotNumber",
  "displayName": "Lot/Batch Number",
  "isCustomField": false,
  "addToNotes": false,
  "clientTypeInstructions": {
    "manufacturer": "Extract from 'LOT' or 'BATCH' labeled sections only",
    "distributor": "May appear as 'Item No.' or 'Product ID'",
    "contract_lab": "Usually in upper right corner with 'Sample ID'"
  },
  "extractionMethods": [
    {
      "type": "regex",
      "pattern": "Lot[\\s#:]*([A-Z0-9\\-]+)",
      "priority": 1
    },
    {
      "type": "namedEntity",
      "entityType": "LOT_NUMBER",
      "priority": 2
    },
    {
      "type": "position",
      "area": {
        "top": 0.2,
        "left": 0.5,
        "bottom": 0.3,
        "right": 0.7
      },
      "priority": 3
    }
  ],
  "validations": [
    {
      "type": "format",
      "pattern": "^[A-Z0-9\\-]{5,15}$"
    },
    {
      "type": "required",
      "value": true
    }
  ],
  "transformations": [
    {
      "type": "toUpperCase"
    },
    {
      "type": "trim"
    }
  ],
  "confidenceThreshold": 0.75,
  "fallbackAction": "manualReview"
}
```

## Custom Field Format

Custom fields have additional properties:

```json
{
  "fieldName": "specialHandlingInstructions",
  "displayName": "Special Handling Instructions",
  "isCustomField": true,
  "addToNotes": true,
  "description": "Any special requirements for storage or handling",
  "dataType": "text",
  "category": "Handling",
  "extractionMethods": [
    {
      "type": "keywordProximity",
      "keywords": ["special", "handling", "storage", "requirements"],
      "maxDistance": 50,
      "priority": 1
    }
  ],
  "validations": [],
  "transformations": [
    {
      "type": "trim"
    }
  ],
  "confidenceThreshold": 0.6,
  "fallbackAction": "manualReview"
}
```

## Workflow Processes

### Template Creation and Management

1. Administrator or Quality Control Officer initiates template creation
2. Document type selection (WRR, Lab Result, etc.)
3. Client association (if client-specific)
4. Field identification and definition:
   * Select fields from dropdown based on document type
   * Fields automatically populated with default extraction rules
   * View and adjust client-type specific instructions
   * Add custom fields as needed, marking those that should go to notes
5. For each field, extraction rule customization:
   * Modification of pre-configured extraction methods
   * Adjustment of validation rules
   * Configuration of transformations
   * Setting of confidence thresholds
6. Template validation against sample documents
7. Performance metrics review
8. Template version finalization
9. Template activation for production use
10. Ongoing monitoring and improvement

### Document Processing with Templates

1. Document received by AI Processing module
2. Document type classification
3. Client identification and client type determination
4. Appropriate template selection based on document type and client
5. Template application to document:
   * Field extraction using defined rules with client-type specific logic
   * Validation of extracted values
   * Transformation application
   * Confidence scoring
   * Custom field extraction for notes
6. Results evaluation against confidence thresholds
7. High-confidence results accepted automatically
8. Low-confidence results flagged for human review
9. Custom field values added to notes section
10. Feedback from corrections used for rule improvement
11. Extraction results passed to relevant modules

## User Stories

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Quality Control Officer | Select fields from a dropdown | I can quickly create templates without defining fields from scratch | • Categorized field dropdown<br>• Field search functionality<br>• Preview of field properties<br>• Quick selection of common fields<br>• Field dependency warnings |
| High | Quality Control Officer | Configure client-type specific instructions | I can ensure accurate extraction based on client category | • Client type dropdown<br>• Per-field instruction editor<br>• Instruction templates by client type<br>• Instruction preview<br>• Instruction validation |
| High | Quality Control Officer | Add custom fields that go into notes | I can capture non-standard information specific to clients | • Custom field creation interface<br>• Notes integration toggle<br>• Custom field validation<br>• Field preview in notes format<br>• Custom field categorization |
| High | Quality Control Officer | Create client-specific document templates | I can ensure accurate extraction for each client's unique documents | • Template creation interface<br>• Client association<br>• Document type selection<br>• Field configuration options<br>• Template testing capability |
| Medium | Disposition Consultant | View extraction results with confidence indicators | I can quickly identify areas requiring verification | • Extraction result visualization<br>• Confidence score display<br>• Field-level validation status<br>• Easy correction interface<br>• Template performance metrics |
| Medium | Quality Control Officer | Test templates against sample documents | I can ensure templates work correctly before deployment | • Batch testing interface<br>• Success/failure visualization<br>• Field-level result review<br>• Performance metrics calculation<br>• Sample document library |
| Medium | System Administrator | Configure document type definitions | I can standardize template creation across the system | • Document type configuration<br>• Standard field definitions<br>• Default extraction rules<br>• Template sharing across clients<br>• Global rule library |
| Low | Data Analyst | View template performance metrics | I can identify areas for template improvement | • Performance dashboard<br>• Success rate by field<br>• Client-specific metrics<br>• Trend analysis over time<br>• Failure pattern identification |
| Low | Quality Control Officer | Copy and modify existing templates | I can efficiently create similar templates | • Template duplication<br>• Cross-client template sharing<br>• Selective rule copying<br>• Batch field modification<br>• Template merge capabilities |

## Performance Requirements

* Field dropdown population in under 1 second
* Template application completed within 5 seconds
* Rule evaluation for standard documents within 10 seconds
* Support for 500+ distinct templates
* 1000+ rules per template
* 99.9% availability of templating services
* Template creation/editing response time under 2 seconds
* Rule testing feedback within 3 seconds
* Template version storage for up to 5 years
* Support for concurrent template editing by multiple users

## Compliance Requirements

* Template version audit trail
* Rule change history with user attribution
* Template approval workflow
* Validation against regulatory requirements
* Template certification for regulated processes
* Access control for template management
* Compliance documentation generation