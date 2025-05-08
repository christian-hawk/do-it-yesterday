# Projects Module: Comprehensive Documentation

This document consolidates the Projects module documentation, workflow stages, and user flows to provide a comprehensive reference for the pharmaceutical release process.

## Module Overview

The Projects module manages pharmaceutical release projects that organize and track all activities related to product disposition and compliance verification within the platform.

![Q&C Process Swimlane Diagram](../general/process/swimlane.png)

## Key Components

* **Project Structure**
  * Client association (one client per project)
  * Shipment(s) with product and batch/lot information
  * Disposition process tracking
  * Status and timeline management

* **Project Management**
  * Project dashboard for release activities
  * Staged workflow with checkpoints
  * Task and responsibility assignment
  * Timeline visualization and tracking
  * Status indicators and health metrics

* **Client Relationship** 
  * Direct link to client records
  * Client-specific requirements application
  * Client contact information access
  * Historical client activity view

* **Document Organization**
  * Project-based document structure
  * Documentation status tracking
  * Deviation documentation management
  * Version control for project documents

* **Pending Release Log**
  * Integration with pending release log
  * Client-specific time thresholds

* **Status Management**
  * Automated status updates
  * Milestone tracking
  * Completion criteria validation
  * Release decision documentation

## Technical Requirements

* **Project Data Model**
  * Relational structure with client foreign key
  * Product and lot metadata
  * Workflow state machine
  * Assignment tracking
  * Timeline and milestone framework

* **Status Automation**
  * Event-driven state transitions
  * Condition-based status updates
  * Status validation rules
  * History tracking of status changes

* **Timeline Management**
  * Estimated and actual date tracking
  * Critical path identification
  * Dependency management
  * SLA monitoring and alerts

* **Assignment Engine**
  * Role-based assignment rules
  * Load balancing capabilities
  * Skill matching for specialized tasks
  * Escalation paths for missed deadlines

## Integration Points

* **Clients Module**
  * Direct client association
  * Client settings inheritance
  * Client-specific workflow application
  * Client contact access

* **Authentication Module**
  * Project-level permissions
  * Role-based access within projects
  * Activity audit logging
  * User assignment validation

* **Document Management Module**
  * Project folder structure
  * Document categorization
  * Required document tracking
  * Version management

* **Compliance Module**
  * Compliance rule application
  * Automated compliance checks
  * Compliance status tracking
  * Regulatory requirement management

* **ZenQMS Integration Module**
  * Disposition checklist mapping
  * Status synchronization
  * Document cross-referencing
  * Issue linking and tracking

* **Notifications Module**
  * Status change alerts
  * Task assignment notifications
  * Deadline reminders
  * Escalation communications

* **Laboratory Integration Module**
  * Test request management
  * Sample tracking
  * Results integration
  * Testing status updates

* **Warehouse Integration Module**
  * Receiving report integration
  * Sample request processing
  * Release notification
  * Acknowledgment tracking

## User Interface Requirements

* **Project Dashboard**
  * Visual project status overview
  * Progress indicators and metrics
  * Timeline visualization
  * Action item highlighting

* **Project Creation Wizard**
  * Step-by-step creation process
  * Client selection
  * Product and batch information
  * Initial documentation upload
  * Team assignment

* **Project Detail View**
  * Comprehensive project information
  * Document listing and status
  * Task assignment tracking
  * Approval status and history
  * Discussion thread access

* **Project Management Tools**
  * Task assignment interface
  * Timeline adjustment tools
  * Status update controls
  * Issue tracking integration
  * Reporting capabilities

## Workflow Stages and User Flows

### 1. Project Initiation

**Stage Definition:**
* Receipt of initial product information from warehouse or client
* Creation of a new project record in the system
* Assignment of a unique project identifier
* Association with a specific client from the client database
* Selection of appropriate project template based on product type
* Initial quality assessment of receiving documentation
* Verification of product and shipment details
* Documentation of any exceptions or special handling requirements
* Team assignment and timeline establishment
* Project notification to relevant stakeholders

**Required Documents:**
* Warehouse Receiving Report
* Client Information Record (CIR)
* Temperature monitoring data (if applicable for temperature-sensitive products)
* Carrier documentation
* Purchase Order (PO) reference
* Photographic evidence (when exceptions are identified)

**Process Flow:**
1. System receives warehouse receiving information through one of three methods:
   * **Automatic Initiation:** Email with attachment from Warehouse is analyzed by system
   * **Semi-Automatic Initiation:** Quality Control Officer (QCO) uploads documents to system
   * **Manual Initiation:** QCO manually enters all required information
2. System extracts key information from documentation:
   * Client details
   * Product identification
   * Batch/lot information
   * Receiving date and reference numbers
   * Temperature data (if applicable)
   * Any reported exceptions
3. QCO reviews extracted data for completeness and accuracy
4. System validates product against Master Product Database
5. QCO confirms or corrects extracted information
6. QCO selects client from database (or system auto-selects based on product code)
7. System applies client-specific requirements from Client Information Record
8. QCO documents any special conditions or handling requirements
9. QCO assigns Disposition Consultant from available team members
10. System calculates project timeline based on client Service Level Agreement
11. QCO finalizes project setup and initiates workflow
12. System generates notifications to assigned team members
13. Project appears in Pending Release Dashboard with "Initiated" status

**Technical Requirements:**
* Email parsing functionality for receiving reports
* Document scanning and data extraction capabilities
* Integration with client and product databases
* Validation rules for required fields
* Exception identification and flagging system
* Digital signature capability for approvals
* Automated timeline calculation based on configurable rules
* Project template application
* Notification system for stakeholders
* Audit trail of project creation and modifications
* Security controls for client-specific data
* Document management and version control

**Status Indicators:**
* **Documentation Status**
  * Documentation received
  * Documentation verified
  * Additional information requested (if applicable)
  * Temperature verification complete (if applicable)

* **Project Status**
  * Project initiated
  * Team assigned
  * Timeline established
  * Client notified (if applicable)

* **Quality Exception Status** (if applicable)
  * Exceptions documented
  * Exception severity assessed
  * Special handling requirements identified
  * Investigation initiated (for critical issues)

**UX Requirements:**
* **Project Initiation Interface**
  * Tabbed interface for the three initiation methods
  * Document upload area with drag-and-drop support
  * Data extraction preview and validation
  * Inspection form visualization
  * Temperature data visualization (when applicable)
  * Exception highlighting and categorization
  * Client selection with search capabilities
  * Team member assignment with availability indicators
  * Timeline calculation based on client SLAs
  * Required field validation
  * Save as draft capability
  
* **Quality Check Dashboard**
  * Visual indicator of documentation completeness
  * Exception summary with severity indicators
  * Temperature compliance status (when applicable)
  * Image gallery for uploaded photos
  * Document linking and cross-reference tools
  * Approval workflow controls
  * Communication tools for information requests

#### Initial Quality Check Documentation

The initial documentation will create a record in the system consisting of two main components:

##### Shipment Inspection Details

* **Receiving Information**
  * Receiving Report Number
  * Receipt Date and Time
  * Carrier Name
  * Purchase Order Reference
  * Transit Duration
  * Transportation Service Type (Non-controlled, Heated, Refrigerated, Ambient)

* **Container/Trailer Assessment**
  * Container/Trailer Number
  * Seal Status and Number (if sealed)
  * Structural Condition (walls, floor, ceiling)
  * Odor Assessment
  * Cleanliness and Pest Status
  * Product Packaging Integrity (shrink wrap condition)
  * Temperature Sensing (hot/cold/frozen to touch)
  * Container Condition (damage, soiling, leakage)
  * Temperature Monitoring Requirements
  * Temperature Monitoring Usage and Settings

##### Product Inspection Details

* **Temperature-Sensitive Product Assessment**
  * Appropriate Packaging Verification
  * Cold Chain Verification (ice pack condition if applicable)
  * Product Temperature Assessment
  * Temperature Monitoring Devices/Indicators Usage

* **Temperature Monitoring Details** (when applicable)
  * Device/Indicator Type
  * Quantity of Devices/Indicators
  * Serial Numbers and Calibration Expiry Dates
  * Deactivation Times
  * Temperature Excursion Assessment

* **Supporting documentation**
  * Inspector Identification (name)
  * Inspection Date and Time
  * Additional Comments/Observations
  * Photographic Evidence (when applicable)
  * Temperature Data Reports (when applicable)

### 2. Sample Request Form Generation

**Stage Definition:**
* The system determines sample requirements based on product type and client specifications
* System references Master Product Database for product details and testing requirements
* Sample Requirements Summary is used to determine standard quantities for each product type
* Confirmatory Testing Schedule consulted for drug products
* Sample Request Form (QR-036) generated with calculated quantities for:
  * Testing Laboratory samples
  * Quality Control inspection samples
  * Retention samples
  * Other samples (Health Canada, client requests, etc.)
* Form review and approval by Quality Control Officer
* Distribution to Warehouse with specific handling instructions

**Required Documents for the Workflow:**
* Master Product Database (QR-019)
* Sample Requirements Summary (QR-015)
* Confirmatory Testing Schedule (QR-049) (if applicable)
* Warehouse Receiving Report
* Client Information Record

**Process Flow:**
1. Disposition Consultant (DC) accesses the Sample Management screen for assigned project
2. System displays product information from Warehouse Receiving Report
3. System retrieves testing requirements from Master Product Database
4. DC reviews product specifications and requirements:
   * Verifies product codes and lot numbers
   * Confirms required testing based on product type
   * Reviews client-specific testing requirements
   * Checks for annual testing needs or special requests
5. System calculates sample quantities needed based on:
   * Standard testing requirements
   * Client-specific requirements
   * Retention policy requirements
   * Any special requests
6. DC reviews and adjusts calculated quantities if needed
7. DC adds any special handling or shipping instructions
8. DC submits completed form for QCO approval
9. QCO reviews and approves the Sample Request Form
10. System generates formal Sample Request Form (QR-036)
11. System distributes the form to warehouse via email
12. System updates project status and notifies relevant stakeholders

**Technical Requirements:**
* Integration with Master Product Database
* Automated calculation of sample quantities
* Digital signature capability for approvals (MK: Docusign? Through our app, or bi-directional from ZenQMS?)
* Email distribution functionality with CC capabilities
* Audit trail of form creation and approval
* Version control for form revisions
* Template-based generation with dynamic fields
* Validation checks for required quantities
* Auto-population of client and product details
* Error detection for inconsistent or missing information
* ZenQMS synchronization

**Status Indicators:**
* Sample requirements determined
* Sample request form completed
* QCO approval obtained
* Form sent to warehouse
* Sample collection confirmed

#### Automatically generated document example
```
+---------------------------------------------------------------+
|                     QUALITY RECORD: QR-036-2                  |
|                      Sample Request Form                      |
+------------------------+--------------------------------------+
| MCP McCaughey          |                                      |
| Consumer Products      |                                      |
+------------------------+--------------------------------------+

+---------------------------------------------------------------+
| Receiving Report # PO # PSD18949-18056 (DRS) | Date Received: 14-APR-2025 |
+--------------------------------------------+------------------------+

+----------------+-------------------+------------------+----------+----------+----------+----------+
|                |                   |                  | *QTY for | **QTY    | ***QTY   | ****QTY  |
| Product Code   | Product Name      | Lot #            | Testing  | for Q&C  | for      | for Other|
|                |                   |                  | (units)  | (units)  | Retains  | samples  |
|                |                   |                  |          |          | (units)  | (units)  |
+----------------+-------------------+------------------+----------+----------+----------+----------+
| DRS-90000138   | DS Freeze Away    | (L) 642291T872974| N/A      | 1 Unit   | N/A      | 2 Unit   |
|                | 12 Treatments     |                  |          |          |          |          |
+----------------+-------------------+------------------+----------+----------+----------+----------+
| DRS-90000138   | DS Freeze Away    | (L) 642291T873006| N/A      | 1 Unit   | N/A      | 2 Unit   |
|                | 12 Treatments     |                  |          |          |          |          |
+----------------+-------------------+------------------+----------+----------+----------+----------+

+---------------------------------------------------------------+
| Special Instructions (include shipping and handling details as applicable): |
+---------------------------------------------------------------+
| * Quantity to be sent to Testing Laboratory                   |
+---------------------------------------------------------------+
| ** Quantity to be sent to Quality Control Officer (Q&C)       |
+---------------------------------------------------------------+
| Quality & Compliance Services Inc.                            |
| 2000 Argentia Road, Plaza 2, Suite 220                        |
| Mississauga, ON                                               |
| L5N 1V8                                                       |
+---------------------------------------------------------------+
| *** Quantity to be stored at the warehouse as retention sample|
+---------------------------------------------------------------+
| ****Quantity requested as Other samples                       |
| (specify if requested by Client, Health Canada etc.)          |
+---------------------------------------------------------------+

| Prepared by:                  | Date:                          |
+-------------------------------+--------------------------------+
|                               |                                |
+-------------------------------+--------------------------------+
```

### 3. Warehouse Samples Processing
  * Warehouse pulls requested samples based on Sample Request Form (QR-036)
  * Samples are distributed as specified:
    * Samples for lab testing are sent to designated lab
    * Samples for physical inspection are sent to Q&C office
    * Retention samples are stored as required

MK: Is there any approval process to that? Do we need to keep track of it?

### 4. Laboratory Testing

**Stage Definition:**
* Testing requirements specified based on product type
* Samples received by laboratory
* Required tests conducted as specified
* Out-of-specification results flagged and managed
* Certificate of Analysis (COA) provided to Q&C
* Test results verified against approved specifications

**Testing Types (as applicable):**
* Microbial testing
* Heavy metals testing
* Residual solvents testing
* Pesticides testing
* Confirmatory testing

**Status Indicators:**
* Testing in progress
* Out-of-specification results identified (if any)
* Testing completed
* COA received and verified

### 5. Physical Inspection

**Stage Definition:**
* Creation of inspection record in the application by Packaging Inspection Consultant
* Execution of visual inspection for:
  * Defects (missing caps, labels, cracked packaging)
  * Primary container labeling (DIN/NPN/DIN-HM, lot number, expiry date)
  * Secondary container labeling
  * Inserts (if applicable)
  * Required prefixes (lot, expiry, DIN/NPN/DIN-HM)
* Documentation of inspection results
* Photography of package components
* Flagging and escalation of issues if found
* Sign-off on inspection checklist sections

**Required Documents for the Workflow:**
* Packaging Inspection Checklist (QR-014)

**Process Flow:**
1. Packaging Inspection Consultant (PIC) accesses the mobile inspection interface
2. System presents structured inspection checklist based on product type
3. For each section of the inspection:
   * PIC selects the required angles
   * PIC captures photos of relevant packaging components:
     - Primary container (front and back)
     - Secondary packaging (if applicable)
     - Inserts and leaflets (if applicable)
     - Lot number and expiry date markings
     - Any defects or issues found
   * System automatically tags photos with inspection point and timestamp
4. System processes form photos using AI to extract:
   * Inspection date and receiving information
   * Product details and identifiers
   * Lot numbers and expiry dates
   * Inspection results and findings
   * Inspector signature and timestamp
5. System presents extracted data for PIC verification
6. PIC confirms or corrects extracted data
7. System integrates photo evidence and form data into inspection record
8. QCO receives notification of completed inspection for review
9. QCO reviews inspection data and photos before approval

**Technical Requirements:**
* Mobile-optimized photo capture interface
* Form data extraction
* Secure storage of inspection photos with proper categorization
* Integration with inspection checklist data model
* Image optimization for storage efficiency while maintaining clarity
* Audit trail of original images and extracted data
* Synchronization of approved results to ZenQMS

#### Automatically generated document example
The document is generated based on attached photographs and previous project documentation. 

```
+---------------------------------------------------------------+
|                  QUALITY RECORD: QR-014-4                     |
|               Packaging Inspection Checklist                  |
+------------------------+--------------------------------------+
|                    Section 1 - Receiving                      |
+------------------------+--------------------------------------+
| Receiving Date:        |                                      |
+------------------------+--------------------------------------+
| Brand, Product Name,   |                                      |
| Strength/Size:         |                                      |
+------------------------+--------------------------------------+
| Item # / Product Code: |                                      |
+------------------------+--------------------------------------+
| Lot #:                 |                                      |
+------------------------+--------------------------------------+
| Inside Lot # (if diff  |                                      |
| from case):            |                                      |
+------------------------+--------------------------------------+
| Quantity Received:     |                                      |
+------------------------+--------------------------------------+
| Damages:               |                                      |
+------------------------+--------------------------------------+
| Samples (incl Retains):|                                      |
+------------------------+--------------------------------------+
| Quantity for           |                                      |
| Disposition:           |                                      |
+------------------------+--------------------------------------+

+---------------------------------------------------------------+
|                 Section 2 - Product Inspection                |
+---------------------------------------------------------------+
| Product Visual Inspection Found to be Acceptable:             |
| (i.e. no visible defects)        [ ] Yes      [ ] No          |
+---------------------------------------------------------------+

+----------------+---------------+---------------+-------------+-------------+
| Component      | Primary       | Secondary     | On Insert   | On French   |
|                | Container     | Container     |             | Insert      |
+----------------+---------------+---------------+-------------+-------------+
| DIN/NPN # As   |               |               |             |             |
| Shown:         |               |               |             |             |
+----------------+---------------+---------------+-------------+-------------+
| Lot # As Shown:|               |               |             |             |
|                |               |               |             |             |
+----------------+---------------+---------------+-------------+-------------+
| Expiry Date As |               |               |             |             |
| Shown:         |               |               |             |             |
+----------------+---------------+---------------+-------------+-------------+
| Comments:      |               |               |             |             |
|                |               |               |             |             |
+----------------+---------------+---------------+-------------+-------------+

| Inspected by:             | Date:                             |
+---------------------------+-----------------------------------+

+---------------------------------------------------------------+
|              Section 3 - Packaging Component Codes            |
+-------------------------------+-------------------------------+
| Primary Front Label Code:     |                               |
+-------------------------------+-------------------------------+
| Primary Back Label Code:      |                               |
+-------------------------------+-------------------------------+
| Secondary Carton Code:        |                               |
+-------------------------------+-------------------------------+
| Insert Code on Insert:        |                               |
+-------------------------------+-------------------------------+
| Insert Code on French Insert: |                               |
+-------------------------------+-------------------------------+

| Inspected by:                 | Date:                         |
+-------------------------------+-------------------------------+

+------------------------------------------------------------------------+
|               Section 4 - QCO Packaging Component Approvals            |
+--------------------------------+--------+--------+--------+------------+
| Approval Item                  | Yes    | No     | N/A    | Deviation #|
+--------------------------------+--------+--------+--------+------------+
| Meets Packaging Inspection:    | [ ]    | [ ]    | [ ]    |            |
+--------------------------------+--------+--------+--------+------------+
| Meets Unique Identifier        | [ ]    | [ ]    | [ ]    |            |
| Certificate (as per QR-018):   |        |        |        |            |
+--------------------------------+--------+--------+--------+------------+

| Approved by:                   | Date:                                 |
+--------------------------------+---------------------------------------+
```

### 6. Document Collection and Verification

**Stage Definition:**
* Identification of required documents based on product type
* Receipt and organization of documents in client folder
* Verification of warehouse staff training in ZenQMS
* Verification of temperature data logger information (if applicable)
* Assessment of temperature excursions with supporting stability data

**Required Documents:**
* Certificate of Analysis (COA)
* Certificate of Compliance (COC) or Certificate of Manufacture (COM)
* Health Canada Group 2-4 certification (for biologics)
* Temperature monitoring data (if applicable)
* Finished Product Specification

**Status Indicators:**
* Required documents identified
* Documents received and filed
* Training verification completed
* Temperature data verified (if applicable)

**User Flow:**
1. Disposition Consultant accesses the Document Review screen for the assigned project
2. System displays checklist of required documents based on product type
3. DC uploads or links received documents to appropriate categories:
   - Certificate of Analysis (COA)
   - Certificate of Compliance (COC) or Certificate of Manufacture (COM)
   - Health Canada certification (if applicable)
   - Temperature monitoring data (if applicable)
4. System performs initial validation of documents (format, completeness)
5. DC reviews each document against verification criteria
6. For each document, DC completes verification checklist:
   - Document authenticity and completeness
   - Product and lot information accuracy
   - Specification conformance
   - Version control verification
7. If discrepancies are found, DC initiates client communication workflow
8. When all documents are verified, DC marks document review as complete
9. System updates project status and notifies QCO of completed review

**UX Requirements:**
* **Document Review Dashboard**
  * Required document checklist with status indicators
  * Document category organization
  * Upload/link mechanism for each document type
  * Side-by-side view of documents and verification criteria
  * Verification checklist for each document type
  * Communication tools for client interaction
  * Document history and version tracking

* **Document Verification Interface**
  * Split-screen view with document display and verification form
  * Checklist completion with guided verification steps
  * Context-specific verification criteria based on document type
  * Comment and annotation capabilities
  * Issue flagging mechanism with severity classification
  * Resolution tracking for identified issues

### 7. Document Review

**Stage Definition:**
* Review of Certificate of Analysis (COA):
  * Comparison against approved specifications
  * Verification of product details, lot number, and tester information
  * Confirmation of specification document version
  * Resolution of discrepancies with client (if needed)

* Review of Certificate of Compliance/Manufacture:
  * Verification of document numbers and versions
  * Confirmation of product details and manufacturing information
  * Assessment of manufacturing deviations or reworks
  * Resolution of discrepancies with client (if needed)

* Review of Health Canada Certification (if applicable):
  * Verification of release authorization
  * Confirmation of product details
  * Validation of release date
  * Filing in appropriate client folder

**Status Indicators:**
* COA review completed
* COC/COM review completed
* Health Canada certification review completed (if applicable)
* All documents verified
* Discrepancies resolved (if any)

### 8. Deviation Management

**Stage Definition:**
* Fabricator deviation assessment:
  * Review of reported deviations
  * Quality impact assessment
  * Acceptability determination
  * Documentation in disposition checklist

* Q&C identified deviation management:
  * Documentation in ZenQMS
  * Resolution and closure before disposition

* Rework assessment (if applicable):
  * Review of rework details
  * Appropriateness evaluation
  * Documentation in Disposition Checklist

**Status Indicators:**
* Deviations identified and assessed
* Reworks reviewed (if applicable)
* Deviations documented
* All deviations resolved and closed

### 9. Disposition Decision

**Stage Definition:**
* Completion of all Disposition Checklist sections:
  * Document review status
  * Sample inspection results
  * Testing results
  * Deviation assessments
  * Temperature monitoring review
  * Warehouse receiving report acceptance
* Final review of all data
* Documentation of justification for special situations (if applicable)
* Documentation of any conditions or limitations
* Making of release decision (approved or rejected)
* Sign-off on disposition in ZenQMS

**Status Indicators:**
* Disposition checklist completed
* Decision made (approved/rejected)
* Decision documented
* Disposition signed off

**User Flow:**
1. DC reviews all project components in Disposition Decision screen:
   - Document verification status
   - Laboratory test results
   - Physical inspection results
   - Deviation assessments (if applicable)
   - Temperature monitoring compliance (if applicable)
2. DC completes Disposition Checklist with final assessment
3. DC makes release decision (approve or reject) with justification
4. System updates project status and notifies relevant stakeholders
5. For approved products, system generates warehouse release notification
6. For rejected products, system facilitates rejection documentation and next steps

**UX Requirements:**
* **Disposition Decision Screen**
  * Comprehensive project summary dashboard
  * Component status visualization (documents, tests, inspection)
  * Interactive Disposition Checklist
  * Decision support tools with regulatory guidance
  * Justification documentation interface
  * Digital signature for final decision
  * Release/rejection action buttons with confirmation dialog

### 10. Release

**Stage Definition:**
* For approved products:
  * Warehouse notified of product release approval
  * Release documentation finalized
  * Warehouse acknowledgment obtained and filed
* For rejected products:
  * Reasons for rejection documented
  * Next steps determined (rework, return, destruction)
  * Warehouse notified of rejection and requirements

**Status Indicators:**
* Warehouse notified
* Acknowledgment received (for approvals)
* Next steps communicated (for rejections)
* Implementation verified

### 11. Project Closure

**Stage Definition:**
* Filing of all documentation in appropriate client folders
* Capture of project metrics
* Identification of process improvement opportunities
* Completion of client communication
* Archiving of project

**Status Indicators:**
* All documentation filed
* Metrics captured
* Project archived

## Special Process Workflows

### Document Revision Management

**Workflow Steps:**
1. Client provides updated document versions
2. Disposition Consultant initiates review process
3. Document-specific checklist completed
4. Revision history and changes documented
5. Critical changes (shelf life, formulation) trigger change control
6. Master Product Database updated after approval

### Health Canada Group 2-4 Certification Process

**Workflow Steps:**
1. For biologic products requiring Health Canada certification:
   - Process varies by client per Client Information Record (CIR)
   - Either client coordinates with Health Canada or Q&C sends documents
2. Health Canada reviews and sends release letter
3. Release cannot proceed until certification received
4. Letter must authorize sale and match product details

## User Roles

- **Quality Control Officer (QCO)**: Project managers who oversee multiple release projects
- **Disposition Consultant (DC)**: Responsible for document review and disposition decisions
- **Packaging Inspection Consultant (PIC)**: Performs physical inspection of product samples
- **Client**: External stakeholder who provides documentation and receives status updates
- **Warehouse Staff**: Provides receiving reports and handles sample management
- **Laboratory Staff**: Conducts testing and provides results

## User Stories

| As a... | I want to... | So that... | Acceptance Criteria |
|---------|--------------|------------|---------------------|
| Quality Control Officer | Create new projects associated with specific clients | I can organize release activities | • Client selection from existing records<br>• Core project metadata capture<br>• Initial workflow stage setup<br>• Auto-application of client settings |
| Quality Control Officer | Track the status of all active release projects | I can monitor overall workload and identify issues | • Dashboard with project status indicators<br>• Filtering by client, status, date<br>• Critical issues highlighting<br>• Timeline visualization |
| Disposition Consultant | See all my assigned projects | I can manage my work efficiently | • Personalized project list<br>• Status indicators<br>• Due dates and priorities<br>• Quick access to project details |
| Disposition Consultant | Access the Master Product Database and Sample Requirements Summary | I can determine appropriate sample requirements | • Integrated database access<br>• Filtering by product<br>• Clear display of requirements<br>• Version control indication |
| Packaging Inspection Consultant | Create and complete packaging inspection records | I can document physical inspection results | • ZenQMS integration<br>• Structured inspection checklist<br>• Photo upload capability<br>• Digital signature for sign-off |
| Quality Control Officer | Assign team members to project tasks | Work is distributed appropriately | • Role-based assignment interface<br>• Workload visibility<br>• Notification to assignees<br>• Assignment history tracking |
| Quality Control Officer | Set project dependencies and timelines | Projects follow a logical sequence | • Visual timeline editor<br>• Dependency mapping<br>• Critical path highlights<br>• Automated date calculations |
| Disposition Consultant | Update project status as tasks are completed | Project progress is accurately tracked | • Status update interface<br>• Required evidence for status changes<br>• Automated notifications<br>• Status change audit trail |
| Disposition Consultant | Document and assess deviations | Compliance issues are properly addressed | • Deviation recording interface<br>• Impact assessment tools<br>• Resolution tracking<br>• Integration with disposition checklist |
| Quality Control Officer | Generate project metrics reports | I can analyze performance trends | • Template-based reports<br>• Time-in-stage metrics<br>• Comparative analytics<br>• Export capabilities |
| System Administrator | Configure project templates | Standard project types can be quickly initiated | • Template builder interface<br>• Stage configuration<br>• Document requirement settings<br>• Default assignment rules |

## Data Model Relationships

```
Client (1) ──────┐
                 │
                 ▼
            Project & Status Page (*)
                 │
                 ├───────► Tasks (*)
                 │
                 ├───────► Documents (*)
                 │
                 ├───────► Logs (*)
                 │
                 ├───────► Sample Requests (*)
                 │
                 ├───────► Laboratory Tests (*)
                 │
                 ├───────► Inspections (*)
                 │
                 └───────► Deviations (*)
```

A client can have multiple projects, but each project belongs to exactly one client. Projects contain multiple related entities including documents, tasks, team member assignments, status history records, sample requests, laboratory tests, inspections, and deviations.

## Compliance Requirements

* Project records must maintain complete audit trails for regulatory purposes
* All project-related decisions must be documented with appropriate evidence
* Project access must be strictly controlled based on client assignments
* Project timelines must account for regulatory requirements and deadlines
* Project templates must enforce minimum documentation requirements
* Temperature monitoring data must be preserved for temperature-sensitive products
* Health Canada certifications must be properly documented for biologic products
* Deviation management must follow established quality procedures
* Physical inspection results must include photographic evidence
* Release decisions must be traceable to supporting documentation

## Accessibility and UX Requirements

### Accessibility Requirements
* Color schemes with sufficient contrast
* Alternative text for all images and icons
* Keyboard navigation support
* Screen reader compatibility
* Resizable text and responsive layouts
* Error messages with clear instructions
* Focus indicators for interactive elements

### Responsiveness Requirements
* Mobile-friendly interface for key functions
* Adaptive layouts for different screen sizes
* Touch-friendly controls for tablet use
* Offline capability for critical functions
* Optimized data loading for network variability
* Synchronization management for mobile usage

### Navigation and Workflow Requirements
* Consistent navigation patterns across modules
* Breadcrumb trails for complex workflows
* Task-based navigation for common activities
* Quick access to frequently used functions
* Contextual help and guidance
* Progress indicators for multi-step processes
* Save draft capabilities for lengthy forms






~~~ OTHER INFO
**Status Indicators:**
* New project created
* Team assigned
* Timeline established



1. QCO receives notification of new warehouse receiving report
2. QCO accesses the Project Creation screen
3. QCO selects the client from dropdown menu
4. System auto-populates known client settings from Client Information Record
5. QCO enters project details:
   - Product name and lot number
   - Batch/shipment details
   - Receiving report reference
6. QCO assigns Disposition Consultant from available team members
7. System calculates target timeline based on client SLA (24-hour default)
8. QCO uploads or links Warehouse Receiving Report
9. System creates project and sends notifications to assigned team members
10. Project appears in Pending Release Dashboard with "Initiated" status

**UX Requirements:**

* **Project Creation Screen**
  * Client selection with search and filter capabilities
  * Auto-complete product information from Master Product Database
  * Team member assignment with availability indicators
  * Document upload area with drag-and-drop support
  * Timeline visualization with target completion date
  * Save as draft and Submit buttons

* **Project Dashboard Tile**
  * Visual status indicator (color-coded)
  * Client and product identification
  * Timeline progress bar with target indicator
  * Current stage indicator
  * Assignment information
  * Quick-action buttons for common tasks

### 2. Warehouse Receiving

**Stage Definition:**
* Warehouse Receiving Report processed
* Truck and trailer inspection details recorded
* Temperature data logger information captured (if applicable)
* Product details (name, lot number, quantity) documented
* Damage assessment recorded (if applicable)

**Required Documents:**
* Warehouse Receiving Report (with inspection details)
* Temperature data logger information (if applicable)

**Status Indicators:**
* Receiving report processed
* Temperature data verified (if applicable)
* Product details recorded

### 3. Sample Management Planning

**Stage Definition:**
* Disposition Consultant consults Master Product Database (MPD)
* Consultant references Sample Requirements Summary (QR-015)
* Confirmatory Testing Schedule checked (QR-049) for drug products
* Annual testing requirements determined (if applicable)
* Sample Request Form (QR-036) completed

**Required Reference Materials:**
* Master Product Database (QR-019)
* Sample Requirements Summary (QR-015)
* Confirmatory Testing Schedule (QR-049) if applicable

**Status Indicators:**
* Sample requirements determined
* Sample request form completed
* Testing requirements identified

**User Flow:**

1. Disposition Consultant accesses assigned project in "Warehouse Receiving" stage
2. DC reviews project details and accesses Sample Management screen
3. System provides access to Master Product Database and Sample Requirements Summary
4. DC selects required tests based on product type and requirements
5. DC completes Sample Request Form with required quantities for:
   - Laboratory testing
   - Physical inspection
   - Retention samples
6. DC submits form to warehouse via the system
7. System updates project status to "Sample Management Planning" 
8. Warehouse staff receives notification and updates system when samples are collected

**UX Requirements:**

* **Sample Management Screen**
  * Integration with Master Product Database
  * Sample Requirements Summary reference view
  * Guided form completion for Sample Request Form
  * Test selection interface with recommendations based on product type
  * Quantity calculation helpers with minimum requirements
  * Sample tracking status visualization

### 4. Sample Collection and Distribution

**Stage Definition:**
* Sample Request Form sent to warehouse
* Laboratory sample submission form completed (if required)
* Warehouse pulls requested samples
* Samples distributed to:
  * Designated laboratory for testing
  * Q&C office for physical inspection
  * Retention storage as required
* Sample distribution status tracked

**Required Documents:**
* Sample Request Form (QR-036)
* Laboratory sample submission form (if applicable)

**Status Indicators:**
* Sample request submitted
* Samples pulled by warehouse
* Samples distributed to destinations
* Laboratory receipt confirmation

**User Flow:**
1. System notifies laboratory of incoming samples with testing requirements
2. Laboratory staff updates system when samples are received
3. Laboratory conducts required tests and uploads Certificate of Analysis
4. System notifies DC of completed tests and available results
5. DC reviews test results against approved specifications
6. DC approves test results or initiates deviation management workflow
7. System updates project to next applicable stage

**UX Requirements:**
* **Laboratory Testing Interface**
  * Test requirement display
  * Sample receipt confirmation tool
  * Status update mechanism for each required test
  * Test results upload capability with validation
  * Out-of-specification flagging mechanism
  * Communication thread with Disposition Consultant


#### UX Requirements

* **Project Initiation Interface**
  * Tabbed interface for the three initiation methods
  * Document upload area with drag-and-drop support
  * Data extraction preview and validation
  * Inspection form visualization
  * Temperature data visualization (when applicable)
  * Exception highlighting and categorization
  * Client selection with search capabilities
  * Team member assignment with availability indicators
  * Timeline calculation based on client SLAs
  * Required field validation
  * Save as draft capability
  
* **Quality Check Dashboard**
  * Visual indicator of documentation completeness
  * Exception summary with severity indicators
  * Temperature compliance status (when applicable)
  * Image gallery for uploaded photos
  * Document linking and cross-reference tools
  * Approval workflow controls
  * Communication tools for information requests