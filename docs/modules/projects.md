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

* **Status Management**
  * Automated status updates
  * Milestone tracking

## Technical Requirements

* **Project Data Model**
  * Relational structure with client foreign key
  * Product and lot metadata
  * Workflow states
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

* **Assignment Engine**
  * Role-based assignment rules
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

* **Notifications Module**
  * Status change alerts
  * Task assignment notifications
  * Deadline reminders
  * Escalation communications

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
* Team assignment and timeline establishment
* Project notification to relevant stakeholders

**Required Documents:**
* Warehouse Receiving Report
* Temperature monitoring data (if applicable for temperature-sensitive products)
* Carrier documentation
* Purchase Order (PO) reference
* Photographic evidence (when exceptions are identified)

**Process Flow:**
1. System receives Warehouse Receiving Information (WRI) through one of three methods:
   * **Automatic Initiation:** Email with attachment(s) from Warehouse is analyzed by system
   * **Semi-Automatic Initiation:** Quality Control Officer (QCO) uploads documents to system
   * **Manual Initiation:** QCO manually enters all required information
2. System extracts key information from documentation:
   * Client details
   * Product identification
   * Batch/lot information
   * Receiving date and reference numbers
   * Condition of Shipment data
   * Visual Inspection of Product Data
   * Temperature data (if applicable)
3. QCO reviews extracted data for completeness and accuracy
4. System validates product against Master Product Database
5. QCO confirms or corrects extracted information
6. QCO selects client from database (or system auto-selects the client)
7. QCO documents any special conditions or handling requirements
8. QCO assigns Disposition Consultant from available team members
9.  QCO finalizes project setup and initiates workflow
10. System generates notifications to assigned team members
11. Project appears in Pending Release Dashboard with "Initiated" status

**Technical Requirements:**
* Email parsing functionality for receiving reports
* Document scanning and data extraction capabilities (AI)
* Integration with client and document databases
* Validation rules for required fields
* Digital signature capability for approvals
* Notification system for stakeholders
* Audit trail of project creation and modifications
* Security controls for client-specific data
* Document management and version control
* Timeline establishment capabilities by QCO/Project Manager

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

* **Quality Exception Status** (if applicable)
  * Exceptions documented
  * Exception severity assessed
  * Special handling requirements identified

**UX Requirements:**
* **Project Initiation Interface**
  * Tabbed interface for the three initiation methods
  * Interface for email sync data
  * Document upload area with drag-and-drop support
  * Data extraction preview and validation
  * Inspection form visualization
  * Temperature data visualization (when applicable)
  * Exception highlighting and categorization
  * Client selection with search capabilities
  * Team member assignment
  * Timeline setup
  * Save as draft capability
  
* **Quality Check Dashboard**
  * Visual indicator of documentation completeness
  * Exception summary with severity indicators
  * Temperature compliance status (when applicable)
  * Image gallery for uploaded photos
  * Document database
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
* Confirmatory Testing Schedule consulted for relevant products
* Sample Request Form (QR-036) generated with calculated quantities for:
  * Testing Laboratory samples
  * Quality Control inspection samples
  * Retention samples
  * Other samples (Health Canada, client requests, etc.)
* Form review and approval by Quality Control Officer
* Distribution to Warehouse with specific handling instructions

**Required Documents for the Workflow:**
* Master Product Database 
* Sample Requirements Summary 
* Confirmatory Testing Schedule (if applicable)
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
10. System generates formal Sample Request Form
11. System distributes the form to warehouse via email
12. System updates project status and notifies relevant stakeholders

**Technical Requirements:**
* Integration with Master Product Database
* Automated calculation of sample quantities
* Digital signature capability for approvals (DocuSign integration))
* Email distribution functionality with CC capabilities
* Audit trail of form creation and approval
* Version control for form revisions
* Template-based generation with dynamic fields
* Validation checks for required quantities
* Auto-population of client and product details
* Error detection for inconsistent or missing information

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

### 4. Laboratory Testing

**Stage Definition:**
* Testing requirements specified based on product type
* Samples received by laboratory
* Required tests conducted as specified
* AI-powered deviation detection for test results
* Out-of-specification results automatically flagged and prioritized
* Certificate of Analysis (COA) provided to Q&C
* Test results verified against approved specifications

**Testing Types (as applicable):**
* Microbial testing
* Heavy metals testing
* Residual solvents testing
* Pesticides testing
* Confirmatory testing

**AI-Powered Deviation Analysis:**
* Real-time analysis of test results against specifications
* Automated identification of out-of-specification results
* Automated notification to disposition manager and project manager
* Documentation of deviation with linked evidence

**Process Flow:**
1. Laboratory performs required testing per specifications
2. Test results uploaded to system (manually or via direct integration)
3. AI system automatically processes test results:
   * Extraction of key data points from test reports
   * Comparison against approved specifications
   * Identification of any deviations
4. For identified deviations, system:
   * Generates deviation report with supporting data
   * Notifies disposition manager and project managers
   * Creates task for deviation review and assessment
   * Links to relevant regulatory guidelines and historical cases
5. Disposition manager reviews AI-flagged deviations:
   * Reviews AI analysis and categorization
   * Confirms or adjusts severity assessment
   * Documents additional observations
   * Assigns follow-up actions as needed
6. System tracks deviation through resolution process:
   * Documentation of investigation steps
   * Root cause determination
   * Corrective and preventive actions
   * Approval workflow for resolution

**Technical Requirements:**
* Natural language processing for analysis
* Integration with regulatory and specification databases
* Automated notification system 
* Document generation for deviation reports
* Knowledge base of historical deviations and resolutions

**Status Indicators:**
* Testing in progress
* Results received
* AI analysis complete
* Deviations detected
* Deviation review status
* Documentation verified
* Release decision impact assessment

**UX Requirements:**
* **Test Results Dashboard**
  * Visual representation of test results with specification limits
  * Highlighted out-of-specification values
  * Deviation summary
  * Interactive data exploration tool

* **Deviation Management Interface**
  * Prioritized deviation list
  * AI analysis summary with supporting evidence
  * Resolution documentation interface
  * Approval workflow controls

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


### 6. Document Review

**Stage Definition:**
* Review of Certificate of Analysis (COA) and others:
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
  * Lab Testing results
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

### 10. Project Closure

**Stage Definition:**
* Filing of all documentation in appropriate client folders internally (S3 Storage) and externally if applicable (Client NAS)
* Capture of project metrics (Initiation Date, Time Open (Time in Each Stage), Closure Date)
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
5. Changes trigger change control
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

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Quality Control Officer | Create and set up new release projects | I can track all activities related to a product release | • Client selection<br>• Product and batch information capture<br>• Team assignment functionality<br>• Timeline establishment<br>• Initial status setting |
| High | Quality Control Officer | Process warehouse receiving information | I can initiate the release process with accurate data | • Support for multiple initiation methods (email, manual, semi-automatic)<br>• AI data extraction from documentation<br>• Data validation against Master Product Database<br>• Client-specific requirements application |
| High | Disposition Consultant | Access all project-related documentation | I can review all information needed for disposition | • Comprehensive document organization<br>• Document status tracking<br>• Quick access to core documents<br>• Version control for modified documents |
| High | Disposition Consultant | Generate sample request forms | I can ensure appropriate samples are collected for testing | • Integration with Master Product Database<br>• Calculation of required sample quantities<br>• QCO approval workflow<br>• Distribution to warehouse |
| High | Disposition Consultant | Receive AI-powered deviation alerts | I can quickly address quality issues in lab results | • Automated deviation detection<br>• Risk-based deviation categorization<br>• Real-time notifications<br>• Context-rich deviation reports<br>• Decision support recommendations |
| Medium | Packaging Inspection Consultant | Document physical inspection results | I can provide evidence of product quality | • Mobile-optimized inspection interface<br>• Structured inspection checklist<br>• Photo capture with automatic tagging<br>• AI-assisted data extraction |
| Medium | Disposition Consultant | Manage deviations and reworks | I can assess and document quality impacts | • Deviation documentation<br>• Quality impact assessment<br>• Acceptability determination<br>• Documentation in disposition checklist |
| Medium | Quality Control Officer | View project dashboards and status | I can monitor all release activities | • Visual status overview<br>• Timeline visualization<br>• Action item highlighting<br>• Progress indicators and metrics |
| Medium | Disposition Consultant | Track laboratory testing status | I can ensure all required tests are completed | • Test specification management<br>• Status tracking for each test<br>• Result documentation<br>• Out-of-specification management |
| Medium | Disposition Consultant | Make and document disposition decisions | I can provide clear product release or rejection | • Comprehensive review interface<br>• Decision documentation<br>• Justification recording<br>• Release/rejection processing |
| Low | System Administrator | Configure project workflows by client | Release processes match client-specific requirements | • Client-specific workflow configuration<br>• Process variation management<br>• Milestone customization<br>• Timeline adjustment tools |
| Low | Quality Control Officer | Generate project metrics and reports | I can analyze performance and identify improvement areas | • Timeline metrics<br>• Bottleneck identification<br>• Client performance comparison<br>• Export and sharing options |
| Low | Client | Receive notifications on project status | I can stay informed about my product releases | • Status change notifications<br>• Document request alerts<br>• Configurable notification preferences<br>• Secure external communication |

## Data Model Relationships

```
Client (1) ──────┐
                 │
                 ▼
            Project & Status Page (*)
                 │
                 ├───────► Activity Logs (*)
                 |
                 ├───────► Overview (*)                 
                 │
                 ├───────► Documents (*)
                 │
                 ├───────► Tasks (*)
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
