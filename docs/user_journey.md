# User Journey

This document outlines the end-to-end user journeys through the Q&C platform, describing how users interact with the system from initial triggers through to completion of key processes.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Modules Overview](./modules.md) | [Architecture](./architecture.md)

## Core User Personas

### 1. Quality Control Officer (QCO)
Oversees the quality control process, assigns tasks, and monitors overall status.

### 2. Disposition Consultant
Reviews documents and makes release decisions for pharmaceutical products.

### 3. Packaging Inspection Consultant
Examines physical product samples for compliance with packaging requirements.

### 4. Warehouse Staff
Manages physical product receipt, sample provision, and release implementation.

### 5. Laboratory Personnel
Performs testing on product samples and provides test results.

### 6. System Administrator
Configures the system, manages users, and maintains technical operations.

## Primary User Journeys

### Journey 1: Product Receipt to Release Decision

#### Trigger: Warehouse Receives Product Shipment

1. **Warehouse Receiving**
   - Warehouse staff receives shipment and creates Warehouse Receiving Report
   - Staff uploads report to system or sends via email
   - System uses AI to extract key information (product name, lot number, quantity, temperature data)
   - System creates disposition checklist in ZenQMS
   - QCO receives notification of new disposition task

2. **Initial Assessment**
   - QCO reviews incoming shipment information
   - System automatically determines required documentation
   - QCO assigns disposition task to appropriate consultant
   - System sends notification to assigned consultant

3. **Document Collection**
   - System identifies missing required documents based on product type
   - System generates document requests to clients
   - Clients provide documentation via email or direct upload
   - AI processes and extracts key information from received documents
   - System links documents to disposition checklist

4. **Sample Management**
   - System determines testing requirements based on product specifications
   - System generates Sample Request Form (QR-036)
   - Warehouse provides samples based on request
   - System generates laboratory submission forms
   - Samples are sent to laboratory for testing

5. **Package Inspection**
   - QCO assigns packaging inspection task to consultant
   - Consultant receives notification of inspection task
   - Consultant performs physical inspection of samples
   - Consultant uses system to document inspection findings
   - Consultant uploads photos of packaging
   - AI assists in verifying label information and identifying defects
   - System records inspection results

6. **Laboratory Testing**
   - Laboratory performs required tests
   - Laboratory provides test results via email or direct input
   - System processes results and links to disposition checklist
   - AI compares results against product specifications
   - System flags any discrepancies for review

7. **Document Review and Compliance Check**
   - Disposition consultant reviews all documentation
   - System provides AI-assisted document comparison
   - System highlights potential issues or discrepancies
   - Consultant reviews any flagged items
   - System verifies compliance with requirements
   - System checks for related issues (deviations, CAPAs) in ZenQMS

8. **Release Decision**
   - Consultant makes release decision based on all available information
   - System records decision and justification
   - System updates disposition checklist in ZenQMS
   - System notifies QCO of decision
   - QCO reviews and approves release decision

9. **Release Implementation**
   - System generates release notification to warehouse
   - System compiles all necessary documentation for release
   - Warehouse implements product release based on approval
   - Warehouse confirms release implementation
   - System updates status to complete
   - System archives complete record for compliance purposes

#### Exception Flows

- **Temperature Excursion Detected**
  - System flags temperature excursion in warehouse receiving report
  - Immediate notification sent to disposition consultant
  - Investigation workflow initiated
  - Special approval requirements enforced

- **Failed Package Inspection**
  - Consultant documents packaging defects
  - System flags product for potential rejection
  - QCO notified of potential quality issue
  - Client notification workflow triggered
  - Rejection documentation prepared

- **Out-of-Specification Test Results**
  - System flags test results outside acceptable parameters
  - Notification sent to disposition consultant and QCO
  - Investigation workflow initiated
  - Client notification prepared
  - Additional testing requests may be generated

### Journey 2: System Setup and Configuration

#### Trigger: New Client Onboarding

1. **Client Setup**
   - System administrator creates new client profile
   - Administrator uploads client logo and enters basic information
   - Administrator configures client-specific settings
   - Administrator uploads Client Information Record (CIR)
   - System extracts key data from CIR

2. **Product Configuration**
   - Administrator creates product records for client
   - Administrator links product specifications
   - System configures compliance rules based on product type
   - Testing requirements defined for each product

3. **User Access Configuration**
   - Administrator creates user accounts for team members
   - Administrator assigns roles and permissions
   - System sends invitations to new users
   - Users complete account setup with MFA

4. **Workflow Configuration**
   - Administrator configures client-specific workflow variations
   - ZenQMS integration configured for client
   - Document templates customized for client
   - Notification preferences established

### Journey 3: Email-Triggered Release Process

#### Trigger: Email Request to Release Product

1. **Email Processing**
   - System receives email with "please release" trigger
   - AI extracts relevant information from email
   - System identifies product and lot from email
   - System initiates disposition checklist creation

2. **Automated Document Collection**
   - System identifies required documents for specific product
   - System checks for already available documents
   - System generates requests for missing documents
   - AI processes incoming documents

3. **Process Flow**
   - Flow continues as in Journey 1 from Step 3 onwards

## Package Inspection Workflow

The Package Inspection process is a critical component focusing on physical verification of product packaging:

### Package Inspection Steps

1. **Inspection Assignment**
   - QCO assigns packaging inspection to consultant
   - System notifies consultant of new assignment
   - System provides inspection requirements based on product

2. **Physical Inspection**
   - Consultant receives physical samples for inspection
   - Consultant performs visual inspection
   - Consultant captures photographs of packaging
   - Consultant documents findings in system

3. **AI-Assisted Review**
   - Consultant uploads packaging photos to system
   - AI uses computer vision to analyze packaging
   - System verifies label information matches specifications
   - System checks expiry dates, lot numbers, and product identifiers
   - AI highlights potential defects or discrepancies

4. **Documentation**
   - System generates inspection report
   - Consultant confirms or modifies AI findings
   - Consultant adds additional observations
   - System captures evidence with annotated photos
   - System links inspection results to disposition checklist

5. **Decision Support**
   - System provides pass/fail recommendation based on findings
   - Consultant makes final determination
   - System records decision with supporting evidence
   - Results incorporated into overall release decision

### Packaging Inspection User Stories

As a Packaging Inspection Consultant, I want to:

- Receive clear notification when a new inspection is assigned
- Access product specifications and inspection requirements
- Upload multiple photos of the packaging for analysis
- View AI-assisted analysis of packaging labels
- Manually confirm or override AI-detected issues
- Document additional observations not caught by AI
- Submit a complete inspection report with evidence
- Track the status of my inspection within the release process

## Role and Permission Management

The Q&C platform implements a comprehensive role-based access control (RBAC) system to manage user permissions.

### Core System Roles

The system includes the following predefined roles:

1. **System Administrator**
   - Highest level of access
   - Can configure system settings
   - Manages users, roles, and permissions
   - Access to audit logs and system metrics

2. **Quality Control Officer (QCO)**
   - Creates and manages clients
   - Oversees disposition processes
   - Assigns tasks to consultants
   - Generates and reviews reports
   - Configures client-specific settings

3. **Disposition Consultant**
   - Reviews documentation for release decisions
   - Makes product release determinations
   - Documents compliance verification
   - Updates disposition checklists

4. **Packaging Inspection Consultant**
   - Performs physical product inspections
   - Documents packaging condition
   - Uploads and analyzes packaging images
   - Makes packaging compliance decisions

5. **Warehouse Staff**
   - Records product receipt
   - Provides samples for testing
   - Implements release decisions
   - Updates product status

6. **Laboratory Technician**
   - Receives sample test requests
   - Records test results
   - Uploads laboratory documentation
   - Manages sample tracking

### Permission Structure

Permissions are organized into the following categories:

1. **Object-level Permissions**
   - Create: Ability to create new instances of an object type
   - Read: Ability to view objects
   - Update: Ability to modify existing objects
   - Delete: Ability to remove objects
   - Assign: Ability to assign objects to users
   - Approve: Ability to approve or authorize actions

2. **Client-based Permissions**
   - Users are assigned to specific clients
   - Permission inheritance within client context
   - Data isolation between clients

3. **Project-based Permissions**
   - Task assignment within projects
   - Release process-specific permissions

4. **Custom Permission Groups**
   - System administrators can create custom roles with specific permission sets
   - Permission groupings mapped to business functions
   - Special access rights for regulatory or audit purposes

### Permission Management Workflow

1. System Administrator creates roles and permission sets
2. Users are assigned base roles (QCO, Consultant, etc.)
3. Users are assigned to specific clients/projects
4. Role permissions are applied within client/project context
5. Special permissions can be granted for specific functions
6. All permission changes are logged for audit purposes

## Module-Specific User Stories

### Authentication Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | New user | Register using an email invitation | I can securely create my account | • Secure registration link<br>• Password complexity verification<br>• MFA setup during onboarding<br>• Appropriate permissions assigned |
| High | User | Set up multi-factor authentication | My account has an additional security layer | • Choice between SMS, app, or email<br>• Clear setup instructions<br>• Required before system access<br>• Verification of MFA functionality |
| High | System Administrator | Create and manage roles with granular permissions | User access can be precisely controlled | • Role creation interface<br>• Permission grouping by function<br>• Client-specific role assignment<br>• Permission inheritance rules |
| Medium | User | Reset my forgotten password | I can regain account access securely | • Secure reset link via email<br>• MFA verification during reset<br>• New password meets requirements<br>• Previous sessions invalidated |
| Medium | System Administrator | Assign users to clients with appropriate roles | Client data is only accessible to authorized personnel | • User-to-client assignment<br>• Role selection within client context<br>• Batch user assignment<br>• Access validation testing |
| Medium | Quality Control Officer | View security audit logs for my client users | I can monitor system security for my team | • Client-specific audit log access<br>• Filtering by event type<br>• Timestamp and user tracking<br>• Export capability |
| Low | User | Update my profile information | My account details stay current | • Editable user profile<br>• Critical field restrictions<br>• Change history tracking<br>• Immediate updates |
| Low | System Administrator | Create custom permission groups | Permissions can be tailored to specific business needs | • Custom permission builder<br>• Permission templates<br>• Role cloning functionality<br>• Permission conflict checking |

### Clients Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Quality Control Officer | Create new client profiles | I can organize work related to that client | • Client profile with core fields<br>• Logo upload functionality<br>• Required field validation<br>• Successful addition to client directory |
| High | Quality Control Officer | Upload and process Client Information Records | Client-specific procedures are documented in the system | • CIR document upload<br>• AI extraction of key info<br>• Manual verification interface<br>• Settings configured from CIR |
| High | System Administrator | Control team member access to client data | Client information is only accessible to authorized personnel | • User-to-client assignment<br>• Role specification within client context<br>• Access restriction enforcement<br>• Audit logging of access changes |
| Medium | Quality Control Officer | View a dashboard of all assigned clients | I can monitor client activity and status | • Visual dashboard of clients<br>• Key metrics per client<br>• Filtering and sorting options<br>• Status indicators and quick links |
| Medium | Quality Control Officer | Configure client-specific settings | Processes align with client requirements | • Custom document requirements config<br>• Workflow variation settings<br>• Client-specific templates<br>• Setting application to all processes |
| Medium | Disposition Consultant | Access client information relevant to my tasks | I can perform disposition activities with proper context | • Client-specific procedure access<br>• Required document verification<br>• Contact information availability<br>• Historical release information |
| Low | Quality Control Officer | Archive inactive clients | Active client lists remain current while preserving data | • Archive functionality<br>• Hidden from standard views<br>• Searchable with proper filters<br>• Reactivation capability |
| Low | System Administrator | Generate client analytics | I can report on client-specific activities and performance | • Client activity metrics<br>• Performance reports<br>• Export functionality<br>• Scheduled report options |

### Projects Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Quality Control Officer | Create new projects associated with clients | I can organize release activities | • Project creation workflow<br>• Client association<br>• Core project metadata<br>• Initial status setting |
| High | Quality Control Officer | Assign team members to projects | The right people have access to project tasks | • Role-based assignment<br>• Team member selection<br>• Permission application<br>• Assignment notifications |
| High | Disposition Consultant | View all my assigned projects | I can manage my workload efficiently | • Project dashboard<br>• Status indicators<br>• Due date visibility<br>• Quick access to tasks |
| Medium | Quality Control Officer | Track project status and progress | I can monitor release activities | • Visual status tracking<br>• Milestone indicators<br>• Timeline view<br>• Completion percentage |
| Medium | Quality Control Officer | Set project dependencies and timelines | Projects follow a logical sequence | • Dependency mapping<br>• Timeline visualization<br>• Critical path identification<br>• Automated scheduling |
| Medium | Disposition Consultant | Prioritize project tasks | I can focus on the most important work | • Priority setting controls<br>• Visual priority indicators<br>• Due date integration<br>• Auto-sorting by priority |
| Low | Quality Control Officer | Generate project reports | I can share status updates with stakeholders | • Report templates<br>• Status summaries<br>• Timeline projections<br>• Export options |
| Low | System Administrator | Configure project templates | Common project types can be standardized | • Template creation<br>• Default role assignments<br>• Standard milestone definitions<br>• Template versioning |

### Document Management Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Disposition Consultant | Upload documents to the system | They can be processed and linked to the appropriate release | • Multiple document upload support<br>• Common format acceptance<br>• Basic metadata capture<br>• Upload progress indicator |
| High | Quality Control Officer | Have documents automatically classified | Key information is extracted without manual data entry | • Accurate document type recognition<br>• Data extraction from appropriate fields<br>• User verification interface<br>• Automatic linking to records |
| High | Disposition Consultant | Access all documents related to a disposition | I can perform a thorough review | • Complete document listing<br>• Categorization by document type<br>• Quick preview capability<br>• Download options |
| Medium | System Administrator | Configure document organization rules | Documents are filed consistently | • Client/product folder structure<br>• Naming convention configuration<br>• Metadata schema management<br>• Rule testing capability |
| Medium | Disposition Consultant | Track document versions | I can see document history and access previous versions | • Version history display<br>• Change tracking<br>• Version comparison<br>• Restore functionality |
| Medium | Quality Control Officer | Generate documents from templates | I can create standardized documentation | • Template selection interface<br>• Database-driven field population<br>• Preview before generation<br>• Generated document storage |
| Low | Quality Control Officer | Compare documents side-by-side | I can verify information consistency across documents | • Two-document comparison view<br>• Difference highlighting<br>• Navigation through differences<br>• Comparison report generation |
| Low | System Administrator | Configure document retention policies | We comply with regulatory requirements | • Retention rule configuration<br>• Automatic archiving<br>• Legal hold management<br>• Controlled document deletion |

### AI Processing Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Disposition Consultant | Have documents automatically analyzed | I can reduce manual data entry and focus on verification | • Automatic document type detection<br>• ≥90% extraction accuracy<br>• Processing within 30 seconds<br>• Confidence indicators for extracted data |
| High | Packaging Inspection Consultant | Use AI to analyze packaging images | I can effectively verify packaging compliance | • Analysis of uploaded packaging photos<br>• Label information extraction<br>• Potential defect highlighting<br>• Compliance check against requirements |
| High | Quality Control Officer | Verify AI-extracted data with confidence scoring | I can ensure accuracy while saving time | • Side-by-side original/extracted view<br>• Clear confidence indicators<br>• Simple correction interface<br>• Approval workflow for verified data |
| Medium | Disposition Consultant | Have the system compare related documents | I can identify inconsistencies between them | • Document pair comparison<br>• Highlighted discrepancies<br>• Navigable comparison results<br>• Automated consistency checks |
| Medium | Packaging Inspection Consultant | Annotate and save package images as evidence | I can document my findings visually | • Image annotation tools<br>• Automatic label extraction highlight<br>• Evidence linking to records<br>• Audit-ready visual documentation |
| Medium | Quality Control Officer | Have forms automatically populated | I can create documentation efficiently | • Template-based form generation<br>• Database-driven field population<br>• Preview and edit before finalizing<br>• Automated field validation |
| Low | System Administrator | View AI performance metrics | I can identify areas for improvement | • Accuracy statistics by document type<br>• Processing volume metrics<br>• Error tracking and analysis<br>• User correction patterns |
| Low | System Administrator | Configure AI model parameters | I can optimize the system for our specific needs | • Model configuration interface<br>• Parameter adjustment controls<br>• A/B testing capability<br>• Performance impact visualization |

### Email Sync Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | System User | Receive notifications of email-triggered workflows | I'm aware when processes start automatically | • Email trigger detection<br>• User notification<br>• Context information<br>• Quick action links |
| High | Quality Control Officer | View emails associated with a release process | I have complete communication context | • Email thread view<br>• Attachment listing<br>• Search functionality<br>• Timeline display |
| High | Disposition Consultant | Send templated emails to stakeholders | Communications are consistent and efficient | • Template selection<br>• Dynamic field population<br>• Preview capability<br>• Delivery tracking |
| Medium | System Administrator | Configure email triggers | Automated workflows start from email cues | • Trigger pattern configuration<br>• Action mapping<br>• Testing capability<br>• Trigger management dashboard |
| Medium | Quality Control Officer | Track email delivery and responses | I know when communications are received | • Delivery confirmation<br>• Read receipts<br>• Response tracking<br>• Follow-up reminders |
| Medium | System User | Search email history | I can find specific communications | • Advanced search options<br>• Filtering by sender/recipient<br>• Content searching<br>• Date range selection |
| Low | System Administrator | Set up email templates | Communications are standardized | • Template editor<br>• Dynamic field insertion<br>• Template versioning<br>• Client-specific templates |
| Low | System Administrator | Monitor email processing metrics | I can optimize email-based workflows | • Processing volume stats<br>• Success/failure rates<br>• Processing time metrics<br>• Trend analysis |

### Compliance Module

| Priority | As a... | I want to... | So that... | Acceptance Criteria |
|----------|---------|--------------|------------|---------------------|
| High | Disposition Consultant | See compliance requirements for each product | I know what requirements must be met for release | • Product-specific requirement display<br>• Requirement categorization<br>• Documentation links<br>• Verification checklist |
| High | Quality Control Officer | Configure compliance rules | Rules align with regulatory requirements | • Rule configuration interface<br>• Product type mapping<br>• Client-specific variations<br>• Rule testing capability |
| High | Disposition Consultant | Document compliance decisions | There is evidence of verification for audits | • Decision recording interface<br>• Evidence attachment<br>• Justification documentation<br>• Digital signature capture |
| Medium | Quality Control Officer | Monitor compliance status | I can track overall compliance health | • Compliance dashboard<br>• Status by product/client<br>• Issue highlighting<br>• Trend visualization |
| Medium | Disposition Consultant | Generate compliance reports | I can provide documentation for audits | • Report templates<br>• Evidence package generation<br>• Audit-ready formatting<br>• Digital signing options |
| Medium | System Administrator | Update compliance templates | The system stays current with regulations | • Template versioning<br>• Change impact analysis<br>• Effective date settings<br>• Deployment controls |
| Low | Quality Control Officer | Track regulatory changes | We can prepare for upcoming requirements | • Regulatory feed integration<br>• Change notification<br>• Impact assessment tools<br>• Implementation planning |
| Low | System Administrator | Configure compliance workflow automation | Compliance processes are efficient | • Rule-based workflow triggers<br>• Escalation paths<br>• Approval routing<br>• Exception handling |

### Other Modules

Additional user stories for the remaining modules will follow the same table structure with each containing:
- High, medium, and low priority stories
- Clear user personas
- Specific desired functionality
- Business value
- Detailed acceptance criteria

For each module, the stories focus on the core functionality that enables users to perform their roles efficiently while maintaining compliance with regulatory requirements.

## Conclusion

These user journeys provide a comprehensive view of how different users interact with the Q&C platform throughout the pharmaceutical product release process. By understanding these journeys and the associated user stories, we can ensure that each module is designed to support the natural flow of work while meeting specific user needs at each step of the process.

The system's value is particularly evident in how it integrates AI-assisted document processing, physical package inspection, and compliance verification into a cohesive workflow that improves efficiency while maintaining the strict quality control needed in pharmaceutical release processes.