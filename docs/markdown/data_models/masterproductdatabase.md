# Database Model for Master Product Database (QR-019-1)

## Core Tables

### 1. Products
Stores the primary information about each product. This table combines data from both Master Product Database and Client Information Records.

| Column Name                | Data Type     | Constraints       | Description                                       | Example                       |
|----------------------------|---------------|-------------------|---------------------------------------------------|-------------------------------|
| id                         | UUID          | PRIMARY KEY       | Unique identifier for the product                 | a1b2c3d4-e5f6-7890-1234-567890abcdef |
| product_name               | VARCHAR(255)  | NOT NULL, UNIQUE  | Official name of the product                      | MediProduct                   |
| alternate_name             | VARCHAR(255)  | NULLABLE          | Alternate name or research code                   | MPD-123                       |
| client_product_number      | VARCHAR(100)  | NULLABLE          | Client's internal product number                  | ALV-00009                     |
| size                       | INT           | NULLABLE          | Product size value                                | 10                            |
| size_unit                  | ENUM          | NULLABLE          | Product size unit (SizeUnit enum)                | ML                            |
| dosage_form                | ENUM          | NULLABLE          | Product dosage form (DosageForm enum)            | LIQUID                        |
| din                        | VARCHAR(50)   | NULLABLE          | Drug Identification Number                        | 02242893                      |
| npn                        | VARCHAR(50)   | NULLABLE          | Natural Product Number                            | 80025550                      |
| active_ingredients         | TEXT          | NULLABLE          | List of active ingredients and strengths          | Lactic acid 10%, Urea 20%     |
| shelf_life_months          | INT           | NULLABLE          | Shelf life in months                              | 30                            |
| schedule                   | ENUM          | NULLABLE          | Product schedule (Schedule enum)                  | OTC                           |
| labelled_storage_conditions| VARCHAR(255)  | NULLABLE          | Storage conditions as per label                   | 2 to 25°C. Product can be refrigerated |
| mah_organization_id        | UUID          | FK to Organizations, NULLABLE | Marketing Authorization Holder           | a1b2c3d4-e5f6-7890-1234-567890abcdef |
| current_status_notes       | TEXT          | NULLABLE          | Notes on current status                           | DO NOT RELEASE CCF-73...      |
| discontinuation_status     | ENUM          | NULLABLE          | Discontinuation status (DiscontinuationStatus enum) | DISCONTINUED               |
| discontinuation_notes      | TEXT          | NULLABLE          | Notes on product discontinuation/status           | Product discontinued as of Q2 2024... |
| upc_gtin                   | VARCHAR(50)   | NULLABLE          | Universal Product Code or GTIN                    | 735005284376                  |
| batch_sizes                | TEXT          | NULLABLE          | Common batch sizes for this product               | 550 kg, 800 kg, 1600 kg       |
| on_hold_details            | TEXT          | NULLABLE          | Details if product is on hold                     | ON HOLD OCT 7, 2015 at warehouse |
| is_reworked                | BOOLEAN       | DEFAULT FALSE     | Flag if product entry refers to reworked material | FALSE                         |
| rework_details             | TEXT          | NULLABLE          | Details if reworked                               | Reworked at Promag...         |
| original_product_id        | UUID          | FK to Products, NULLABLE | Reference to original product if this is a rework | a1b2c3d4-e5f6-7890-1234-567890abcdef |
| approval_launch_notes      | TEXT          | NULLABLE          | Notes on HC approval and launch dates             | HC approval received March 2023... |
| general_comments           | TEXT          | NULLABLE          | General comments field                            | Product needs to be shipped under controlled conditions |
| last_updated_by            | VARCHAR(100)  | NULLABLE          | User who last updated this record                 | John Smith                    |
| created_at                 | TIMESTAMP     | NOT NULL          | Timestamp when the record was created             | 2024-01-15 10:30:00           |
| updated_at                 | TIMESTAMP     | NOT NULL          | Timestamp when the record was last updated        | 2024-01-15 15:45:00           |
| deleted_at                 | TIMESTAMP     | NULLABLE          | Timestamp when the record was deleted (soft delete) | NULL                       |

#### Enum Definitions

**DosageForm Enum:**
- LIQUID, TABLET, CAPLETS, GEL, PILL, CAPSULE, CREAM, OINTMENT, LOTION, SOLUTION, SUSPENSION, POWDER, SPRAY, DROPS, PATCH, INHALER, INJECTION, SUPPOSITORY, OTHER

**SizeUnit Enum:**
- ML, L, G, KG, MG, CT, UNITS, PIECES, TABLETS, CAPSULES, BOTTLES, VIALS, AMPOULES, SACHETS, TUBES, BOXES, PACKS, OTHER

**Schedule Enum:**
- OTC, PRESCRIPTION, CONTROLLED, NARCOTIC, SCHEDULE_I, SCHEDULE_II, SCHEDULE_III, SCHEDULE_IV, SCHEDULE_V, NA, OTHER

**DiscontinuationStatus Enum:**
- DISCONTINUED, DISCONTINUED_RECALL, ACTIVE, ON_HOLD, UNDER_REVIEW, PENDING_DISCONTINUATION, TEMPORARILY_UNAVAILABLE, OTHER

### 2. Organizations
Stores information about MAH, Fabricators, Packagers, Labellers, Testers.

| Column Name         | Data Type     | Constraints       | Description                                   | Example                               |
|---------------------|---------------|-------------------|-----------------------------------------------|---------------------------------------|
| OrganizationID      | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the organization      | 1                                     |
| OrganizationName    | VARCHAR(255)  | NOT NULL          | Full name of the organization                 | Kobayashi Pharmaceutical Co., Ltd.    |
| ShortName           | VARCHAR(50)   |                   | Abbreviated/common name                       | CPC                                   |
| FormerlyKnownAs     | VARCHAR(255)  |                   | Previous name if changed                      | Alva-Amco Pharmacal Companies Inc     |
| Address_Street      | VARCHAR(255)  |                   | Street Address                                | 160 Commerce Dr.                      |
| Address_City        | VARCHAR(100)  |                   | City                                          | Hauppauge                             |
| Address_StateProv   | VARCHAR(100)  |                   | State/Province                                | NY                                    |
| Address_PostalCode  | VARCHAR(50)   |                   | Postal Code                                   | 11788-3944                            |
| Address_Country     | VARCHAR(100)  |                   | Country                                       | US                                    |
| OrganizationType    | VARCHAR(100)  |                   | Types of roles this org can have              | "MAH, Fabricator, Packager"           |
| Notes               | TEXT          |                   | General notes for the organization            |                                       |
| IsActive            | BOOLEAN       | DEFAULT TRUE      | If the organization is currently active       | TRUE                                  |

### 3. ProductOrganizations
Junction table to link Products to Organizations and define their roles (Fabricator, Packager, Labeller, Tester). A product can have multiple organizations for the same role (e.g., primary and secondary packager).

| Column Name        | Data Type     | Constraints       | Description                                   | Example                                    |
|--------------------|---------------|-------------------|-----------------------------------------------|--------------------------------------------|
| ProductOrgID       | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for this link                       | 1                                          |
| ProductID          | INT           | FK to Products    | Foreign key to Products                       | (ID of EMTRIX)                             |
| OrganizationID     | INT           | FK to Organizations | Foreign key to Organizations                  | (ID of Span Packaging)                     |
| Role               | VARCHAR(50)   | NOT NULL          | Role (MAH, Fabricator, Packager, Labeller, Tester) | Fabricator                                 |
| RoleSubType        | VARCHAR(50)   | NULLABLE          | E.g., Primary, Secondary (for Packager)       | Primary                                    |
| OrgSpecificItemNumber | VARCHAR(100) | NULLABLE | Organization's internal item number for this product | AHS-28437 (if Span is the Fabricator)  |
| ActiveFrom         | DATE          | NULLABLE          | Date when organization began this role         | 2023-01-01                                 |
| ActiveTo           | DATE          | NULLABLE          | Date when organization ended this role (if any)| 2024-12-31                                 |
| Notes              | TEXT          | NULLABLE          | Role-specific notes                           | "Secondary packaging only for US market"    |

### 4. ProductTestingRequirements
Defines specific testing requirements for products.

| Column Name                | Data Type     | Constraints       | Description                                   | Example                                  |
|----------------------------|---------------|-------------------|-----------------------------------------------|------------------------------------------|
| TestingReqID               | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the testing requirement       | 1                                        |
| ProductID                  | INT           | FK to Products    | Foreign key to Products                       | (ID of EMTRIX)                           |
| TestType                   | VARCHAR(100)  | NOT NULL          | Type of test (ID, Microbial, Heavy Metals, Residual Solvents, Pesticide, Confirmatory) | Heavy Metals |
| IsRequired                 | BOOLEAN       | DEFAULT TRUE      | Is this test generally required?              | TRUE                                     |
| Frequency                  | VARCHAR(100)  | NULLABLE          | E.g., "Annually for first lot", "Per Lot"   | Annually for first lot                   |
| TestingOrganizationID      | INT           | FK to Organizations, NULLABLE | Specific lab to send samples to (e.g., CAL, Eurofins) | (ID of CAL)              |
| UIC_Required               | BOOLEAN       | DEFAULT FALSE     | Is UI Certification required?                 | FALSE                                    |
| UIC_ExemptReason           | VARCHAR(255)  | NULLABLE          | Reason for UIC exemption                      | "Not required for NPNs"                  |
| UI_CertExpiryDate          | DATE          | NULLABLE          | Expiry date of UI Certificate                 | 2024-06-07                               |
| CertificateValidationDate  | DATE          | NULLABLE          | Date of Certificate of Validation             | 2023-11-15                               |
| ExemptionNotes             | TEXT          | NULLABLE          | Notes on exemptions                          | "Temporarily exempted from confirmatory..." |
| Comments                   | TEXT          |                   | Additional comments specific to testing       | "Send lots for Heavy metal...to CAL."      |

### 5. Specifications
A general table for various types of specifications (MBR, Packaging Specs, FP Specs, etc.).

| Column Name        | Data Type     | Constraints       | Description                                   | Example                                 |
|--------------------|---------------|-------------------|-----------------------------------------------|-----------------------------------------|
| SpecID              | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the specification     | 1                                       |
| ProductID          | INT           | FK to Products    | Foreign key to Products                       | (ID of EMTRIX)                          |
| SpecificationType  | VARCHAR(100)  | NOT NULL          | Type (MBR, Packaging, FP, PWO, Product#)      | MBR                                     |
| DocumentNumber     | VARCHAR(255)  | NOT NULL          | Document/Spec Number                         | MPS MBR CO# 24008                       |
| Revision           | VARCHAR(50)   |                   | Revision number/identifier                    | Rev. 01                                 |
| RevisionDate       | DATE          |                   | Date of this revision                         | 2024-02-05                              |
| EffectiveDate      | DATE          |                   | Effective date of this revision (if different)| 2024-02-05                              |
| Description        | TEXT          |                   | Brief description or title of the spec        | "Master Batch Record for 800kg process" |
| RelatedSpecQty     | VARCHAR(50)   | NULLABLE          | E.g., for MBR (800 kg, 1600 L)                | 800 kg                                  |
| IsMaster           | BOOLEAN       | NULLABLE          | Is this a Master Specification?               | TRUE                                    |
| FilePathOrReference| VARCHAR(500)  |                   | Link or path to the actual document           | "/docs/specs/MBR_24008_Rev01.pdf"       |
| IsCurrentVersion   | BOOLEAN       | DEFAULT TRUE      | Is this the current active version?           | TRUE                                    |
| SourceOrganizationID| INT          | FK to Organizations, NULLABLE | Organization that owns/issues this spec     | (ID of CPC)                             |
| RegulatoryReviewRequired | BOOLEAN  | DEFAULT FALSE    | Is regulatory review required for this spec?  | FALSE                                   |

*Note: `SpecificationType` examples include: FinishedProductSpec, MasterBatchRecord, PackagingWorkOrder, MasterManufacturingFormula, MasterPackagingDocument, IncomingMaterialInspectionForm, ProductionDataForm, QualityControlInProcessCheckSheet.*

### 6. PackagingComponents
Details about individual packaging components.

| Column Name        | Data Type     | Constraints       | Description                                   | Example                       |
|--------------------|---------------|-------------------|-----------------------------------------------|-------------------------------|
| PkgComponentID     | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the packaging component entry | 1                             |
| ProductID          | INT           | FK to Products    | Foreign key to Products                       | (ID of EMTRIX)                |
| ComponentType      | VARCHAR(100)  | NOT NULL          | Type (Primary Label, Secondary Label, Insert, Carton, Blister, Bottle, Cap) | Primary Label |
| ComponentNumber_Code| VARCHAR(100) | NOT NULL          | Internal number or code for the component     | EMCA004501                    |
| Revision           | VARCHAR(50)   |                   | Revision of the component spec/artwork        | 0306                          |
| RevisionDate       | DATE          |                   | Date of revision                              | 2024-06-07                    |
| QAReviewDate       | DATE          |                   | Date of QA approval/review                    | 2024-06-07                    |
| Description        | VARCHAR(255)  |                   | Brief description                             | "New UPC"                     |
| UPC_GTIN           | VARCHAR(50)   | NULLABLE          | UPC or GTIN if applicable to this component   | 735005284376                  |
| SpecificationID    | INT           | FK to Specifications, NULLABLE | Link to related specification document | (ID of Label Specification) |
| IsCurrentVersion   | BOOLEAN       | DEFAULT TRUE      | Is this the current version of this component | TRUE                          |

## Supporting Tables

### 7. ChangeControlForms
To track CCFs mentioned in comments.

| Column Name      | Data Type     | Constraints       | Description                                   | Example                         |
|------------------|---------------|-------------------|-----------------------------------------------|----------------------------------|
| CCF_ID           | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the CCF                       | 1                               |
| CCF_Number       | VARCHAR(50)   | NOT NULL, UNIQUE  | Change Control Form Number                    | CCF-73                          |
| ProductID        | INT           | FK to Products, NULLABLE | Product(s) affected by this CCF             | (ID of EMTRIX)                  |
| Description      | TEXT          |                   | Brief description of the change               | "Label update for new UPC code"  |
| Status           | VARCHAR(50)   |                   | E.g., Open, Closed, Pending Review            | "Needs to be closed"             |
| DateOpened       | DATE          |                   | Date when CCF was opened                      | 2024-01-15                       |
| DateClosed       | DATE          | NULLABLE          | Date when CCF was closed (if closed)          | NULL                            |
| ResponsiblePersonID | INT        | FK to Users, NULLABLE | Person responsible for this CCF           | (ID of Jane Doe)                 |

### 8. Deviations
To track Deviations mentioned.

| Column Name      | Data Type     | Constraints       | Description                                   | Example                           |
|------------------|---------------|-------------------|-----------------------------------------------|------------------------------------|
| DeviationID      | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the Deviation                 | 1                                 |
| DeviationNumber  | VARCHAR(50)   | NOT NULL, UNIQUE  | Deviation Number                              | 2019-006                          |
| ProductID        | INT           | FK to Products    | Product affected by this Deviation            | (ID of ALV-00103 US Tube)         |
| Description      | TEXT          |                   | Description of the deviation                  | "Temperature excursion during shipping" |
| ReferenceNote    | TEXT          |                   | E.g. "Do not release without referencing..."  | "Do not release without QA approval" |
| DateOpened       | DATE          |                   | Date when deviation was opened                | 2023-05-12                         |
| DateClosed       | DATE          | NULLABLE          | Date when deviation was closed (if closed)    | 2023-05-25                         |
| Status           | VARCHAR(50)   |                   | Current status (Open, Closed, Under Review)   | "Closed"                           |
| Impact           | TEXT          |                   | Impact assessment                             | "No impact on product quality"     |
| Resolution       | TEXT          | NULLABLE          | How the deviation was resolved                | "Stability data supports excursion range" |

### 9. BatchRecords
To track specific batches/lots produced and their status.

| Column Name      | Data Type     | Constraints       | Description                                   | Example                           |
|------------------|---------------|-------------------|-----------------------------------------------|------------------------------------|
| BatchID          | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the batch record              | 1                                 |
| ProductID        | INT           | FK to Products    | Product this batch relates to                 | (ID of EMTRIX)                    |
| BatchNumber      | VARCHAR(100)  | NOT NULL          | Batch/Lot number                              | "LOT123456"                       |
| ManufactureDate  | DATE          |                   | Date of manufacture                           | 2023-11-15                        |
| ExpiryDate       | DATE          |                   | Expiry date                                   | 2026-11-14                        |
| Quantity         | VARCHAR(100)  |                   | Batch quantity with units                     | "800 kg"                          |
| Status           | VARCHAR(50)   |                   | Status (e.g., In Production, QC Testing, Released, Rejected) | "Released"        |
| ReleasedDate     | DATE          | NULLABLE          | Date when batch was released (if applicable)  | 2023-12-01                        |
| ReleaseNotes     | TEXT          | NULLABLE          | Any specific notes about release              | "Released with special conditions" |
| QCOfficerID      | INT           | FK to Users, NULLABLE | QC Officer responsible for this batch    | (ID of John Smith)                |

### 10. Users
To track system users responsible for CCFs, deviations, batch releases, etc.

| Column Name    | Data Type     | Constraints       | Description                                   | Example                           |
|----------------|---------------|-------------------|-----------------------------------------------|------------------------------------|
| UserID         | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the user record               | 1                                 |
| Username       | VARCHAR(100)  | NOT NULL, UNIQUE  | System username                               | "jsmith"                          |
| FullName       | VARCHAR(255)  | NOT NULL          | Full name of the user                         | "John Smith"                      |
| Email          | VARCHAR(255)  | NOT NULL, UNIQUE  | Email address                                | "jsmith@example.com"              |
| Role           | VARCHAR(100)  | NOT NULL          | User role (Admin, QCO, DC, etc.)             | "QCO"                             |
| OrganizationID | INT           | FK to Organizations | Organization this user belongs to           | (ID of QC Services)                |
| IsActive       | BOOLEAN       | DEFAULT TRUE      | Whether this user account is active          | TRUE                              |

