# Database Model for Master Product Database (QR-019-1)

## Core Tables

### 1. Products
Stores the primary information about each product.

| Column Name                | Data Type     | Constraints       | Description                                       | Example                       |
|----------------------------|---------------|-------------------|---------------------------------------------------|-------------------------------|
| ProductID                  | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the product entry       | 1                             |
| ProductNumber_Client       | VARCHAR(100)  | UNIQUE, NULLABLE  | Client's internal product number (e.g., ALV-00009)| ALV-00009                     |
| ProductBrandName           | VARCHAR(255)  | NOT NULL          | Brand and/or Name of the product                  | EMTRIX                        |
| Size                       | VARCHAR(50)   |                   | Product size (e.g., 10 mL, 16 CT)               | 10 mL                         |
| DosageForm                 | VARCHAR(100)  |                   | E.g., Liquid, Tablet, Caplets, Gel, Pill        | Liquid                        |
| DIN                        | VARCHAR(50)   | NULLABLE          | Drug Identification Number                      | 02242893                      |
| NPN                        | VARCHAR(50)   | NULLABLE          | Natural Product Number                          | 80025550                      |
| ActiveIngredients          | TEXT          |                   | List of active ingredients and strengths        | "Lactic acid 10%, Urea 20%"    |
| ShelfLife_Months           | INT           | NULLABLE          | Shelf life in months                            | 30                            |
| Schedule                   | VARCHAR(50)   |                   | E.g., OTC, N/A                                  | OTC                           |
| LabelledStorageConditions  | VARCHAR(255)  |                   | Storage conditions as per label                   | 2 to 25°C. Product can be refrigerated |
| MAH_OrganizationID         | INT           | FK to Organizations | Marketing Authorization Holder                    | (ID of Advantice)             |
| CurrentStatusNotes         | TEXT          |                   | Notes on current status (e.g., "DO NOT RELEASE")| DO NOT RELEASE CCF-73...      |
| DiscontinuationStatus      | VARCHAR(100)  | NULLABLE          | E.g., "DISCONTINUED", "DISCONTINUED (RECALL)" | DISCONTINUED                  |
| UPC_GTIN                   | VARCHAR(50)   | NULLABLE          | Universal Product Code or GTIN                  | 735005284376                  |
| BatchSizes                 | TEXT          |                   | Common batch sizes for this product             | "550 kg, 800 kg, 1600 kg"     |
| OnHoldDetails              | TEXT          |                   | Details if product is on hold                   | "ON HOLD OCT 7, 2015 at warehouse" |
| IsReworked                 | BOOLEAN       | DEFAULT FALSE     | Flag if product entry refers to reworked material | TRUE (for AHS-84613)          |
| ReworkDetails              | TEXT          |                   | Details if reworked (e.g., Reworked at Promag)  | Reworked at Promag...         |
| OriginalProductID          | INT           | FK to Products, NULLABLE | Reference to original product if this is a rework | (ID of AHS-28437)  |
| GeneralComments            | TEXT          |                   | General comments field from the spreadsheet       | Product needs to be shipped...|
| LastUpdatedDate            | DATETIME      |                   | When this product record was last updated       | 2024-05-01 14:30:00           |
| LastUpdatedBy              | VARCHAR(100)  |                   | User who last updated this record               | "John Smith"                  |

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

