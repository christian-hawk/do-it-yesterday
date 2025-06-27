# Example Database Model for Client Information Record (QR-043-5)

This data model is an example based on the Client Information Record document (QR-043-5). It represents the database structure needed to store and manage client information and related processes in the Q&C Services system.

> **Note:** The following PDF shows an example of the Client Information Record form: [clientinformationrecord_example.pdf](/Volumes/work/projects/teammateai/q-and-c/repos/tai-quality-and-compliance/docs/data_models/clientinformationrecord_example.pdf)

## Core Tables

### 1. ClientRecords
This table stores the top-level information about the client record itself.

| Column Name          | Data Type     | Constraints       | Description                                   | Example                                    |
|----------------------|---------------|-------------------|-----------------------------------------------|--------------------------------------------|
| RecordID             | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the client record   | 1                                          |
| DocumentNumber       | VARCHAR(50)   | NOT NULL, UNIQUE  | Document identifier                           | QR-043-5                                   |
| ClientName           | VARCHAR(255)  | NOT NULL          | Name of the client                            | ACME Pharmaceuticals Canada Inc.           |
| ClientAddress        | VARCHAR(500)  |                   | Address of the client                         | 123 Business Parkway, Suite 400, Toronto   |
| ClientWebsite        | VARCHAR(255)  |                   | Website of the client                         | www.acmepharma.com/canada/                 |
| AsOfDate             | DATE          | NOT NULL          | Effective date of the record                  | 2025-03-26                                 |
| ServicesProvidedByQC | TEXT          |                   | Type of service provided by Q&C Services      | Quality Control Officer (QCO) services     |
| GeneralOverviewNotes | TEXT          |                   | General notes from overview (e.g., SAP, Veeva)| Q&C's SOPs & systems are used...           |
| QualityManualRef     | VARCHAR(255)  |                   | Reference to Client Quality Manual            | QM-DOC-12345                               |
| ProductStorageType   | VARCHAR(50)   |                   | Product storage type from General Overview    | 3PL warehouse, Direct ship, Own warehouse  |
| CreatedAt            | TIMESTAMP     | DEFAULT CURRENT_TIMESTAMP | Record creation timestamp                     |                                            |
| UpdatedAt            | TIMESTAMP     | DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP | Record last update timestamp                |                                            |

### 2. Products
Stores information about each pharmaceutical product managed under this client record.

| Column Name          | Data Type     | Constraints       | Description                               | Example                                    |
|----------------------|---------------|-------------------|-------------------------------------------|--------------------------------------------|
| ProductID            | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the product         | 1                                          |
| ProductName          | VARCHAR(255)  | NOT NULL, UNIQUE  | Official name of the product              | MediProduct                                |
| AlternateName        | VARCHAR(255)  |                   | Alternate name (e.g., research code)      | MPD-123                                    |
| MAH_OrganizationID   | INT           | FK to Organizations | Marketing Authorization Holder            | (ID of ACME PHARMACEUTICALS GLOBAL LIMITED) |
| DiscontinuationNotes | TEXT          |                   | Notes on product discontinuation/status   | ProductA was discontinued as of 3Q2021... |
| ApprovalLaunchNotes  | TEXT          |                   | Notes on HC approval and launch dates     | ProductB received Health Canada approval... |
| ClientRecordID       | INT           | FK to ClientRecords | Links product to specific client record   | 1                                          |

### 3. Organizations (Consolidated)
A consolidated table for all entities including Importer, Distributor, Wholesaler, MAH, 3PL, Fabricators, Manufacturers, Suppliers, Packagers, Labellers, Testers, etc. This replaces the previous separate Organizations and Sites tables.

| Column Name         | Data Type     | Constraints       | Description                               | Example                                    |
|---------------------|---------------|-------------------|-------------------------------------------|--------------------------------------------|
| OrganizationID      | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the organization  | 1                                          |
| OrganizationName    | VARCHAR(255)  | NOT NULL          | Name of the organization                  | ACME Pharmaceuticals Canada Inc.           |
| Address             | VARCHAR(500)  |                   | Address of the organization               | 123 Business Parkway, Suite 400, Toronto     |
| Country             | VARCHAR(100)  |                   | Country where organization is located     | Canada                                     |
| OrganizationType    | ENUM          | NOT NULL          | Type of organization (see enum values)   | IMPORTER, FABRICATOR, PRIMARY_PACKAGER     |
| DEL_Number          | VARCHAR(100)  |                   | Drug Establishment Licence Number         | 3-001234 - B                               |
| HasDEL              | BOOLEAN       | DEFAULT FALSE     | Has Drug Establishment Licence            | TRUE                                       |
| NHP_SiteLicence     | VARCHAR(100)  |                   | NHP Site Licence Number                   | NHP-12345                                  |
| HasNHPSiteLicence   | BOOLEAN       | DEFAULT FALSE     | Has NHP Site Licence                      | TRUE                                       |
| MDEL_Number         | VARCHAR(100)  |                   | Medical Device Establishment Licence No.  | MDEL-67890                                 |
| HasMDEL             | BOOLEAN       | DEFAULT FALSE     | Has Medical Device Establishment Licence  | TRUE                                       |
| DealersLicence      | VARCHAR(100)  |                   | Dealer's Licence Number                   | DL-789                                     |
| HasDealersLicence   | BOOLEAN       | DEFAULT FALSE     | Has Dealers Licence                       | TRUE                                       |
| IsMRA               | BOOLEAN       | DEFAULT FALSE     | Is organization in an MRA country         | TRUE                                       |
| Notes               | TEXT          |                   | General notes for the organization        | Primary importer for Canadian operations   |
| ClientRecordID      | INT           | FK to ClientRecords | Links organization to specific client record | 1                                          |

**Organization Types:**
- CLIENT: Client organization
- IMPORTER: Import operations
- DISTRIBUTOR: Distribution services
- WHOLESALER: Wholesale operations
- MAH: Marketing Authorization Holder
- THIRD_PARTY_LOGISTICS: 3PL warehouse services
- FABRICATOR: Manufacturing/fabrication
- PRIMARY_PACKAGER: Primary packaging
- SECONDARY_PACKAGER: Secondary packaging
- PACKAGER_LABELER: Packaging and labeling
- TESTER: Testing services
- MANUFACTURER: General manufacturing
- SUPPLIER: Supply services
- LABELLER: Labeling services

*Note: This consolidated approach eliminates the duplication between Organizations and Sites tables. All entities are now managed in a single Organizations table with appropriate type classification.*

### 5. Contacts
Stores contact person details.

| Column Name    | Data Type     | Constraints       | Description                         | Example                     |
|----------------|---------------|-------------------|-------------------------------------|-----------------------------|
| ContactID      | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the contact   | 1                           |
| FullName       | VARCHAR(255)  | NOT NULL          | Full name of the contact            | Jane Smith                  |
| PositionTitle  | VARCHAR(255)  |                   | Position/Title of the contact       | Director, Quality and Regulatory (Canada) |
| Email          | VARCHAR(255)  |                   | Email address                       | jane.smith@acmepharma.com      |
| Phone          | VARCHAR(50)   |                   | Phone number                        | +1 800 555 1234                |

### 6. SOPs (Standard Operating Procedures)
Information about SOPs, referenced from ZenQMS. SOPs are linked to specific warehouse details.

| Column Name        | Data Type     | Constraints       | Description                               | Example                               |
|--------------------|---------------|-------------------|-------------------------------------------|---------------------------------------|
| SOP_ID             | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique identifier for the SOP             | 1                                     |
| WarehouseDetailID  | INT           | FK to WarehouseDetails | Foreign key to WarehouseDetails          | 1                                     |
| ZenQMS_ID          | VARCHAR(100)  | UNIQUE            | Unique identifier from ZenQMS             | ZEN-5432                              |
| SOPNumber          | VARCHAR(100)  | NOT NULL          | SOP Number                                | ACME-QA-SOP-042                       |
| SOPTitle           | VARCHAR(255)  |                   | Title of the SOP                          | Product Complaint                     |
| SOPRevision        | VARCHAR(50)   |                   | Revision of the SOP                       | Managed by MAH / 4.0                  |
| RevisionDate       | DATE          |                   | Date of current revision                  | 2025-02-15                            |
| NextReviewDate     | DATE          |                   | Date when next review is required         | 2026-02-15                            |
| DocumentURL        | VARCHAR(500)  |                   | URL to document in ZenQMS                 | https://qnc.zenqms.com/docs/ACME-QA-SOP-042 |
| ManagedBy          | VARCHAR(100)  |                   | Who manages this SOP                      | MAH / 3PL QA                          |
| Context            | VARCHAR(100)  |                   | Area/Process SOP applies to               | ClientComplaint, PV, 3PL_Receiving    |
| LastSyncedAt       | TIMESTAMP     |                   | When this record was last synced from ZenQMS | 2025-04-05 14:30:22                  |
| SyncStatus         | VARCHAR(50)   |                   | Status of synchronization                 | Success, Pending, Error               |

## Junction / Linking Tables

### 7. ClientRecordLicensableActivities
Links `ClientRecords` to its licensable activities (from checkboxes in 1.1).

| Column Name             | Data Type     | Constraints       | Description                                        |
|-------------------------|---------------|-------------------|----------------------------------------------------|
| RecordActivityID        | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for this link                         |
| RecordID                | INT           | FK to ClientRecords | Foreign key to ClientRecords                    |
| ActivityType            | VARCHAR(100)  | NOT NULL          | Type of activity (e.g., Importer, OTC Drug)        |
| IsSelected              | BOOLEAN       | NOT NULL          | True if this activity is selected for the client   |

*Alternatively, `ClientRecords` could have many boolean columns for these, but a junction table is more flexible if activity types change.*

### 8. EntityContacts
Links `Contacts` to various entities (`ClientRecords`, `Organizations`, `Sites`, etc.) and specifies their role.

| Column Name     | Data Type     | Constraints       | Description                                       |
|-----------------|---------------|-------------------|---------------------------------------------------|
| EntityContactID | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for this contact association            |
| ContactID       | INT           | FK to Contacts    | Foreign key to Contacts                           |
| EntityID        | INT           | NOT NULL          | ID of the associated entity (RecordID, OrganizationID, SiteID) |
| EntityType      | VARCHAR(50)   | NOT NULL          | Type of entity ('ClientRecord', 'Organization', 'Site', 'ProductProcess') |
| RoleDescription | VARCHAR(255)  |                   | Role of the contact for that entity/process       |
| Context         | VARCHAR(255)  |                   | Specific context (e.g., "Main Contact Customer Update", "Defitelio Fabricator QA") |

### 9. ProductOrganizationRoles
Defines the role of an `Organization` for a specific `Product` (e.g., Fabricator, Packager, Tester). This replaces the previous ProductSiteRoles table.

| Column Name        | Data Type     | Constraints       | Description                                     |
|--------------------|---------------|-------------------|-------------------------------------------------|
| ProductOrganizationRoleID | INT    | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                       |
| ProductID          | INT           | FK to Products    | Foreign key to Products                         |
| OrganizationID     | INT           | FK to Organizations | Foreign key to Organizations                  |
| RoleType           | ENUM          | NOT NULL          | E.g., 'FABRICATOR', 'PRIMARY_PACKAGER', 'SECONDARY_PACKAGER', 'TESTER' |
| IsPrimaryForRole   | BOOLEAN       |                   | If multiple organizations for same role, indicates primary |
| Notes              | TEXT          |                   | Specific notes for this product-organization-role link  |

### 10. ProductTesterDetails
Specifics for organizations that are Testers for a product.

| Column Name                     | Data Type     | Constraints       | Description                                       |
|---------------------------------|---------------|-------------------|---------------------------------------------------|
| ProductTesterDetailID           | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                       |
| ProductOrganizationRoleID       | INT           | FK to ProductOrganizationRoles (where RoleType='TESTER') | Link to the Product-Organization-Tester role |
| TestingService_API              | BOOLEAN       |                   | API testing performed                             |
| TestingService_ID               | BOOLEAN       |                   | ID testing performed                              |
| TestingService_Confirmatory     | BOOLEAN       |                   | Confirmatory testing performed                    |
| ConfirmatoryTestReleaseHold     | BOOLEAN       |                   | Lot held until confirmatory testing complete?     |
| SpecialLabNotes                 | TEXT          |                   | Notes on testing procedures, sample requirements  |
| TestRequisitionDetails          | TEXT          |                   | Details on test requisition process               |

## Process & Configuration Tables

### 11. DispositionProcessConfig
Configuration for the disposition process, potentially per product group or client-wide.

| Column Name                 | Data Type     | Constraints       | Description                                     |
|-----------------------------|---------------|-------------------|-------------------------------------------------|
| DispositionConfigID         | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                       |
| ClientRecordID              | INT           | FK to ClientRecords | Link to client record                           |
| ProductID                   | INT           | FK to Products, NULLABLE | Link to specific product if config is per product |
| QADocPackageProviderContactID | INT        | FK to Contacts    | Contact who provides QA document package        |
| ReceivingDocsProviderContactID| INT        | FK to Contacts    | Contact who provides Receiving documents        |
| SamplingRequired            | BOOLEAN       |                   | Is sampling required?                           |
| SamplingNotes               | TEXT          |                   | Notes related to sampling                       |
| PackagingInspectionByQnC    | BOOLEAN       |                   | Is packaging inspection performed by Q&C?       |
| TestSampleRequiresDatalogger| BOOLEAN       |                   | Does test sample require datalogger?            |
| SampleRequestEmailTo        | VARCHAR(255)  |                   | Email for sample requests                       |
| SampleRequestEmailCC        | VARCHAR(500)  |                   | CC emails for sample requests                   |
| ReleaseNotificationFormat   | VARCHAR(255)  |                   | Subject line format for release notifications   |
| ApprovalEmailTo             | VARCHAR(255)  |                   | Email for approvals                             |
| ApprovalEmailCC             | VARCHAR(500)  |                   | CC emails for approvals                         |
| TempDataLoggerContactID     | INT           | FK to Contacts, NULLABLE | Contact for temp data logger issues per product |
| AssessmentNotes             | TEXT          |                   | General notes on disposition/assessment process |
| Notes                       | TEXT          |                   | General notes on disposition process            |

*This table can be complex. Some fields are per product (e.g., QA package provider), some are general.*

### 12. HCLotReleaseConfig
Configuration for Health Canada Lot Release Process.

| Column Name        | Data Type     | Constraints       | Description                                     |
|--------------------|---------------|-------------------|-------------------------------------------------|
| HCLotReleaseConfigID | INT         | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                       |
| ClientRecordID     | INT           | FK to ClientRecords | Link to client record                           |
| ProductID          | INT           | FK to Products    | Link to product                                 |
| SubmittedBy        | VARCHAR(50)   |                   | Who submits (Q&C, MAH, Client, Other)         |
| SubmissionEmailTo  | VARCHAR(255)  |                   | Email for HC submission (e.g., cerb.lot_release...) |
| Notes              | TEXT          |                   | Notes on the process                            |

### 13. ComplaintsProcessConfig

| Column Name                 | Data Type     | Constraints       | Description                                   |
|-----------------------------|---------------|-------------------|-----------------------------------------------|
| ComplaintsConfigID          | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID              | INT           | FK to ClientRecords | Link to client record                         |
| IntakeReportOrganizationID  | INT           | FK to Organizations | Organization doing intake (e.g., Eversana)    |
| IntakeReportEmail           | VARCHAR(255)  |                   | Email for intake report system                |
| IntakeReportPhone           | VARCHAR(50)   |                   | Phone for intake report system                |
| FirstProvidedToEmail        | VARCHAR(255)  |                   | Email where intake is first sent              |
| QnCReceivesFromEmail        | VARCHAR(255)  |                   | Email Q&C receives from                       |
| QnCSendsToEmail             | VARCHAR(255)  |                   | Email Q&C sends to                            |
| ReconciliationRequired      | BOOLEAN       |                   | Is reconciliation check required?             |
| ReconciliationFrequency     | VARCHAR(50)   |                   | E.g., Weekly, Monthly                         |
| InvestigationReportFrom     | VARCHAR(100)  |                   | Entity providing investigation report (e.g. Jazz) |
| Notes                       | TEXT          |                   | Notes on complaint process (iEnvision, Veeva) |

### 14. PVProcessConfig (Pharmacovigilance / AE)

| Column Name                  | Data Type     | Constraints       | Description                                     |
|------------------------------|---------------|-------------------|-------------------------------------------------|
| PVConfigID                   | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                       |
| ClientRecordID               | INT           | FK to ClientRecords | Link to client record                           |
| AE_AssessmentOrganizationID  | INT           | FK to Organizations | Organization doing AE assessment                |
| AE_ReportingEmail            | VARCHAR(255)  |                   | Email for AE reporting                          |
| PMS_OrganizationID           | INT           | FK to Organizations | Organization for Post Market Surveillance     |
| PMS_Email                    | VARCHAR(255)  |                   | Email for PMS activities                        |
| LiteratureSearchOrganizationID| INT          | FK to Organizations | Organization for Literature Searches          |
| Notes                        | TEXT          |                   | Notes on PV process (Q&C not involved for AE) |

### 15. RecallProcessConfig

| Column Name        | Data Type     | Constraints       | Description                                   |
|--------------------|---------------|-------------------|-----------------------------------------------|
| RecallConfigID     | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID     | INT           | FK to ClientRecords | Link to client record                         |
| EmergencyContact1_ID | INT         | FK to Contacts    | Primary emergency contact                     |
| EmergencyContact2_ID | INT         | FK to Contacts, NULLABLE | Secondary emergency contact                   |
| ReportingToHC_ContactID| INT       | FK to Contacts    | Contact for reporting to Health Canada (24hr) |
| FollowUpToHC_ContactID| INT        | FK to Contacts    | Contact for follow-up to Health Canada        |
| Notes              | TEXT          |                   | Notes on recall process and procedures        |

### 16. TempExcursionPostReleaseConfig

| Column Name        | Data Type     | Constraints       | Description                                   |
|--------------------|---------------|-------------------|-----------------------------------------------|
| TempExcursionConfigID | INT        | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID     | INT           | FK to ClientRecords | Link to client record                         |
| HowEventLogged     | VARCHAR(50)   |                   | Complaint or Deviation                        |
| IntakeOrganizationID | INT         | FK to Organizations, NULLABLE | Organization doing intake                     |
| ClientQAContactEmail | VARCHAR(255)  |                   | Email for client QA team for excursions       |
| ClientProcedureRef   | VARCHAR(255)  |                   | Reference to client procedure (ACME-QA-SOP-123) |
| Notes              | TEXT          |                   | Notes on the process (3PL deviations, CAPA)   |

### 17. WarehouseDetails (for 3PL like Lynden)
This table links to an `Organization` of type '3PL'.

| Column Name                     | Data Type     | Constraints       | Description                                   |
|---------------------------------|---------------|-------------------|-----------------------------------------------|
| WarehouseDetailID               | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| OrganizationID                  | INT           | FK to Organizations (where OrganizationType='3PL') | Link to the 3PL Organization             |
| ClientImporterDELAnnex          | BOOLEAN       |                   | Is warehouse on Client/Importer's DEL annex?  |
| HasOwnQMS                       | BOOLEAN       |                   | Does 3PL have its own QMS?                    |
| UsesQnCQMS                      | BOOLEAN       |                   | Does 3PL use Q&C's QMS?                       |
| TempMonitoringVendor            | VARCHAR(255)  |                   | Vendor for temperature monitoring             |
| TempMonitoringReportFrequency   | VARCHAR(50)   |                   | E.g., Weekly, Monthly, Annually               |
| TempMonitoringAutomatedAlerts   | BOOLEAN       |                   | Automated reports with alerts & alarms emailed? |
| TempMonitoringClientDownloads   | BOOLEAN       |                   | Client downloads and sends reports?           |
| TempMonitoringSelfInspection    | BOOLEAN       |                   | Reviewed during Self Inspection?              |
| SanitationPerformedBy           | VARCHAR(100)  |                   | Who performs sanitation (e.g., warehouse staff)|
| SanitationSelfInspectionFreq    | VARCHAR(50)   |                   | Sanitation self-inspection frequency          |
| PestControlVendor               | VARCHAR(255)  |                   | Vendor for pest control (e.g., Orkin)         |
| PestControlSelfInspectionFreq   | VARCHAR(50)   |                   | Pest control self-inspection frequency        |
| Notes                           | TEXT          |                   | E.g., short-dated report, client manual details |

### 18. WarehouseProductManagement (Lynden specific for this client record)

| Column Name                 | Data Type     | Constraints       | Description                                   |
|-----------------------------|---------------|-------------------|-----------------------------------------------|
| WarehouseProdMgmtID         | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| WarehouseDetailID           | INT           | FK to WarehouseDetails | Link to the specific 3PL warehouse         |
| StatusControlPrimary        | VARCHAR(50)   |                   | ElectronicWMS or Placard                      |
| WMSSystemName               | VARCHAR(100)  |                   | Name of WMS system (e.g., Robocom customized)|
| PlacardControlRef           | VARCHAR(100)  |                   | SOP/Reference for placard control (W3-02)     |
| NewProductSetupProcess      | TEXT          |                   | Description of new product item set-up process|
| StorageAmbient15_30C        | BOOLEAN       |                   |                                               |
| StorageAmbient15_25C        | BOOLEAN       |                   |                                               |
| StorageColdChain2_8C        | BOOLEAN       |                   |                                               |
| StorageAerosolCage          | BOOLEAN       |                   |                                               |
| StorageControlledDrugCage   | BOOLEAN       |                   |                                               |
| StorageOtherDesc            | VARCHAR(255)  |                   | Description if 'Other' storage is used       |
| ProductTrackingUnit         | VARCHAR(50)   |                   | Unit, Case, EA (each), ReferToWMS             |
| WMSScreenshotOnReceipt      | BOOLEAN       |                   | System printouts provided on receipt?         |
| WMSScreenshotOnDisposition  | BOOLEAN       |                   | System printouts provided on disposition?     |

### 19. ShippingProcessConfig (In-bound & Out-bound per product for a Warehouse)

| Column Name                   | Data Type     | Constraints       | Description                                   |
|-------------------------------|---------------|-------------------|-----------------------------------------------|
| ShippingConfigID              | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| WarehouseDetailID             | INT           | FK to WarehouseDetails | Link to warehouse                            |
| ProductID                     | INT           | FK to Products    | Link to product this config applies to        |
| Direction                     | VARCHAR(10)   | NOT NULL          | 'Inbound' or 'Outbound'                       |
| ControlledTempShippingUsed    | BOOLEAN       |                   | Is controlled temperature shipping used?      |
| ContainerOrVehicleType        | TEXT          |                   | Type of container/vehicle (e.g. Topa Thermal, CSafe RKN, Credo Cubes) |
| TempDataLoggersUsed           | BOOLEAN       |                   | Are temperature data loggers used?            |
| LoggerType                    | VARCHAR(255)  |                   | Type of logger (e.g. LIBERO CB, Sensitech)    |
| LoggerLocation                | VARCHAR(50)   |                   | Internal, External (for inbound)              |
| HeatedServiceRequired         | BOOLEAN       |                   | Is heated service required?                   |
| HeatedServiceDateRange        | VARCHAR(100)  |                   | Date range for heated service                 |
| ProtectFromFreezingRequired   | BOOLEAN       |                   | (For Outbound)                                |
| TransportationProviderName    | VARCHAR(255)  |                   | E.g., DHL Global Forwarding, FedEx Custom Critical, ATS |
| LogisticsContactID            | INT           | FK to Contacts    | Client's logistics contact                    |
| Notes                         | TEXT          |                   | E.g. alternate providers, US-labelled product details |

### 20. ReturnsProcessConfig

| Column Name                | Data Type     | Constraints       | Description                                   |
|----------------------------|---------------|-------------------|-----------------------------------------------|
| ReturnsConfigID            | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID             | INT           | FK to ClientRecords | Link to client record                         |
| WarehouseDetailID          | INT           | FK to WarehouseDetails, NULLABLE | Link to warehouse if 3PL involved        |
| NoReturnPolicyForSterile   | BOOLEAN       |                   | Is there a no-return policy for sterile?    |
| AllowReturnToStock         | BOOLEAN       |                   | Is return to stock allowed after Q&C assessment? |
| ReturnsFormUsedRef         | VARCHAR(100)  |                   | Reference to returns form (e.g., QR-022, W-022) |
| Notes                      | TEXT          |                   | Notes on temp excursions, damage, QCO logging |

### 21. DestructionProcessConfig

| Column Name                | Data Type     | Constraints       | Description                                   |
|----------------------------|---------------|-------------------|-----------------------------------------------|
| DestructionConfigID        | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID             | INT           | FK to ClientRecords | Link to client record                         |
| WarehouseDetailID          | INT           | FK to WarehouseDetails, NULLABLE | Link to warehouse if 3PL involved        |
| ApprovedByQnCOnly          | BOOLEAN       |                   | Is destruction approved by Q&C only?        |
| ApprovedByQnCAndClient     | BOOLEAN       |                   | Is destruction approved by both?              |
| WarehouseDamageReportRef   | VARCHAR(100)  |                   | Ref to warehouse damage report (e.g. W-017)   |
| ProductOnHoldReportDetails | TEXT          |                   | Details about Product on Hold by Location report |
| ShortDatedReportDetails    | TEXT          |                   | Details about monthly Short-Dated report      |
| CertificateOfDestructionReq| BOOLEAN       |                   | Is Certificate of Destruction obtained?       |
| Notes                      | TEXT          |                   | Notes on authorizing QA items, etc.           |

### 22. DocumentApprovals
Stores the approval signature details for the `ClientRecord`.

| Column Name     | Data Type     | Constraints       | Description                         |
|-----------------|---------------|-------------------|-------------------------------------|
| ApprovalID      | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID for the approval          |
| RecordID        | INT           | FK to ClientRecords | Foreign key to ClientRecords        |
| SignedBy        | VARCHAR(255)  |                   | Digital signature reference         |
| SignerName      | VARCHAR(255)  |                   | Name of the signer                  |
| SigningReason   | TEXT          |                   | Reason for signing                  |
| SigningTime     | TIMESTAMP     |                   | Timestamp of signing                |
| SignatureHash   | VARCHAR(255)  |                   | Hash or ID from DocuSign            |

### 23. MedicalDeviceReleaseConfig
Configuration for medical device release processes.

| Column Name               | Data Type     | Constraints       | Description                                   |
|---------------------------|---------------|-------------------|-----------------------------------------------|
| MedicalDeviceReleaseConfigID | INT        | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID            | INT           | FK to ClientRecords | Link to client record                         |
| ReceivedIntoQuarantine    | BOOLEAN       |                   | Are medical devices received into quarantine? |
| VerificationByQcRequired  | BOOLEAN       |                   | Is verification by QC required?               |
| DestructionApprovedByQc   | BOOLEAN       |                   | Is destruction approved by QC?                |
| Notes                     | TEXT          |                   | Notes on medical device release process       |

### 24. MandatoryProblemReportingConfig
Configuration for mandatory problem reporting processes.

| Column Name                        | Data Type     | Constraints       | Description                                   |
|------------------------------------|---------------|-------------------|-----------------------------------------------|
| MandatoryProblemReportingConfigID  | INT           | PRIMARY KEY, AUTO_INCREMENT | Unique ID                                     |
| ClientRecordID                     | INT           | FK to ClientRecords | Link to client record                         |
| CompanyDoingAssessmentID           | INT           | FK to Organizations | Company doing assessment                      |
| AssessmentEmail                    | VARCHAR(255)  |                   | Email for assessment company                  |
| CompanyResponsibleForReportingID   | INT           | FK to Organizations | Company responsible for reporting             |
| ReportingEmail                     | VARCHAR(255)  |                   | Email for reporting company                   |
| Notes                              | TEXT          |                   | Notes on the process                          |

## ERD (ASCII Representation)

```
+------------------+                  +----------------------+
| ClientRecords    |<-------------+-- | DocumentApprovals    |
+------------------+              |   +----------------------+
| RecordID (PK)    |              |   | ApprovalID           |
| DocumentNumber   |              |   | RecordID (FK)        |
| ClientName       |              |   | SignedBy             |
| ...              |              |   | ...                  |
+------------------+              |   +----------------------+
        ^                         |
        |                         |   +----------------------+
        |                         +-- | EntityContacts       |
        |                             +----------------------+
        |                             | EntityContactID      |
        |                             | ContactID (FK)       |
        |                             | EntityID (FK)        |
        |                             | EntityType           |
        |                             | ...                  |
+-------+--------+                    +----------------------+
|                |                             ^
|                |                             |
|                v                             |
+------------------+                    +------------------+
| Organizations    |                    | Contacts         |
+------------------+                    +------------------+
| OrganizationID   |                    | ContactID        |
| OrganizationName |                    | FullName         |
| OrganizationType |                    | PositionTitle    |
| ...              |                    | ...              |
+------------------+                    +------------------+
        ^                                      ^
        |                                      |
        |                                      |
+-------+--------+                    +--------+-------+
|                |                    |                |
|                v                    |                |
+------------------+        +---------+---------+     |
| WarehouseDetails |<-------| DispositionConfig |-----+
+------------------+        +-------------------+
| WarehouseDetailID|        | DispositionConfigID |
| OrganizationID   |        | ClientRecordID    |
| ...              |        | ...               |
+------------------+        +-------------------+
        |
        +-----------------+
        |                 |
        v                 v
+------------------+ +-------------------+
| WarehouseProduct | | ShippingConfig   |
| Management       | +-------------------+
+------------------+ | ShippingConfigID  |
| WareProductMgmtID| | WarehouseDetailID |
| WarehouseDetailID| | ProductID         |
| ...              | | ...               |
+------------------+ +-------------------+
                              |
                              v
+------------------+    +------------------+    +--------------------+
| Products         |<---|ProductOrganizationRoles|--->| ProductTesterDetails|
+------------------+    +---------------------+    +--------------------+
| ProductID        |    | ProductOrgRoleID    |    | ProductTesterDetailID|
| ProductName      |    | ProductID           |    | ProductOrgRoleID   |
| ClientRecordID   |    | SiteID           |    | TestingService_API |
| ...              |    | RoleType         |    | ...                |
+------------------+    +------------------+    +--------------------+
        ^                       |
        |                       v
        |               +------------------+
        |               | Sites            |
        |               +------------------+
        |               | SiteID           |
        |               | SiteName         |
        |               | ...              |
        |               +------------------+
        |
        |
+-------+--------+    +------------------+
| HCLotRelease   |    | SOPs             |
| Config         |    +------------------+
+----------------+    | SOP_ID           |
| HCLotReleaseID |    | SOPNumber        |
| ClientRecordID |    | SOPTitle         |
| ProductID      |    | ...              |
| ...            |    +------------------+
+----------------+
```

## Integration with Quality Documentation

This client information record database model integrates with other quality documentation:

- **Sample Request Forms (QR-036-1)**: Connected through Products table
- **Sample Requirements Summary (QR-015-1)**: Linked to Products and ProductTesterDetails
- **Confirmatory Testing Schedule (QR-049-1)**: Associated with Products and testing timelines

## 22. ClientInformationRecordDocumentApprovalEntity

The `ClientInformationRecordDocumentApprovalEntity` represents document approval process configurations within a client information record.

### Database Table: `client_information_record_document_approvals`

| Field Name | Type | Length | Nullable | Default | Description | Example |
|------------|------|--------|----------|---------|-------------|---------|
| `ClientInformationRecordDocumentApprovalID` | uuid | - | No | auto | Primary key | `f47ac10b-58cc-4372-a567-0e02b2c3d479` |
| `ClientRecordID` | uuid | - | No | - | Foreign key to ClientInformationRecord | `123e4567-e89b-12d3-a456-426614174000` |
| `QNCDocumentID` | varchar | 50 | Yes | - | Q&C document identifier | `QNC-SOP-001` |
| `QNCDocumentName` | varchar | 255 | Yes | - | Q&C document name | `Standard Operating Procedure for Cleaning` |
| `ClientDocumentName` | varchar | 255 | Yes | - | Client's equivalent document name | `Cleaning Protocol v2.1` |
| `DocumentApprovalRequired` | boolean | - | No | false | Whether document approval is required | `true` |
| `Notes` | text | - | Yes | - | Additional notes | `Updated annually or as needed` |
| `CreatedAt` | timestamp | - | No | current | Record creation timestamp | `2024-01-15 10:30:00` |
| `UpdatedAt` | timestamp | - | No | current | Record last update timestamp | `2024-01-15 14:25:00` |
| `DeletedAt` | timestamp | - | Yes | null | Soft delete timestamp | `null` |

### TypeScript Entity Field Mapping

| TypeScript Field | Database Field | Description |
|------------------|----------------|-------------|
| `id` | `ClientInformationRecordDocumentApprovalID` | Primary key |
| `clientInformationRecordId` | `ClientRecordID` | Foreign key reference |
| `qncDocumentId` | `QNCDocumentID` | Q&C document identifier |
| `qncDocumentName` | `QNCDocumentName` | Q&C document name |
| `clientDocumentName` | `ClientDocumentName` | Client document name |
| `documentApprovalRequired` | `DocumentApprovalRequired` | Approval requirement flag |
| `notes` | `Notes` | Additional notes |

## 23. MedicalDeviceReleaseConfig

The `MedicalDeviceReleaseConfig` represents medical device release process configurations within a client information record.

### Database Table: `medical_device_release_configs`

| Field Name | Type | Length | Nullable | Default | Description | Example |
|------------|------|--------|----------|---------|-------------|---------|
| `MedicalDeviceReleaseConfigID` | uuid | - | No | auto | Primary key | `f47ac10b-58cc-4372-a567-0e02b2c3d479` |
| `ClientRecordID` | uuid | - | No | - | Foreign key to ClientInformationRecord | `123e4567-e89b-12d3-a456-426614174000` |
| `ReceivedIntoQuarantine` | boolean | - | No | false | Whether medical devices are received into quarantine | `false` |
| `VerificationByQCRequired` | boolean | - | No | false | Whether verification by QC is required | `false` |
| `DestructionApprovedByQC` | boolean | - | No | false | Whether destruction must be approved by QC | `false` |
| `Notes` | text | - | Yes | - | Notes on medical device release process | `N/A - Not applicable for Jazz products` |
| `CreatedAt` | timestamp | - | No | current | Record creation timestamp | `2024-01-15 10:30:00` |
| `UpdatedAt` | timestamp | - | No | current | Record last update timestamp | `2024-01-15 14:25:00` |
| `DeletedAt` | timestamp | - | Yes | null | Soft delete timestamp | `null` |

### TypeScript Entity Field Mapping

| TypeScript Field | Database Field | Description |
|------------------|----------------|-------------|
| `id` | `MedicalDeviceReleaseConfigID` | Primary key |
| `clientInformationRecordId` | `ClientRecordID` | Foreign key reference |
| `receivedIntoQuarantine` | `ReceivedIntoQuarantine` | Quarantine requirement flag |
| `verificationByQcRequired` | `VerificationByQCRequired` | QC verification requirement |
| `destructionApprovedByQc` | `DestructionApprovedByQC` | QC destruction approval requirement |
| `notes` | `Notes` | Process notes |

## 24. MandatoryProblemReportingConfig

The `MandatoryProblemReportingConfig` represents mandatory problem reporting process configurations within a client information record.

### Database Table: `mandatory_problem_reporting_configs`

| Field Name | Type | Length | Nullable | Default | Description | Example |
|------------|------|--------|----------|---------|-------------|---------|
| `MandatoryProblemReportingConfigID` | uuid | - | No | auto | Primary key | `f47ac10b-58cc-4372-a567-0e02b2c3d479` |
| `ClientRecordID` | uuid | - | No | - | Foreign key to ClientInformationRecord | `123e4567-e89b-12d3-a456-426614174000` |
| `CompanyDoingAssessmentID` | uuid | - | Yes | - | Organization ID for company doing assessment | `456e7890-e89b-12d3-a456-426614174001` |
| `AssessmentEmail` | varchar | 255 | Yes | - | Email for assessment company | `assessment@example.com` |
| `CompanyResponsibleForReportingID` | uuid | - | Yes | - | Organization ID for company responsible for reporting | `789e0123-e89b-12d3-a456-426614174002` |
| `ReportingEmail` | varchar | 255 | Yes | - | Email for reporting company | `reporting@example.com` |
| `Notes` | text | - | Yes | - | Notes on the process | `Process notes` |
| `CreatedAt` | timestamp | - | No | current | Record creation timestamp | `2024-01-15 10:30:00` |
| `UpdatedAt` | timestamp | - | No | current | Record last update timestamp | `2024-01-15 14:25:00` |
| `DeletedAt` | timestamp | - | Yes | null | Soft delete timestamp | `null` |

### TypeScript Entity Field Mapping

| TypeScript Field | Database Field | Description |
|------------------|----------------|-------------|
| `id` | `MandatoryProblemReportingConfigID` | Primary key |
| `clientInformationRecordId` | `ClientRecordID` | Foreign key reference |
| `companyDoingAssessmentId` | `CompanyDoingAssessmentID` | Assessment company organization ID |
| `assessmentEmail` | `AssessmentEmail` | Assessment company email |
| `companyResponsibleForReportingId` | `CompanyResponsibleForReportingID` | Reporting company organization ID |
| `reportingEmail` | `ReportingEmail` | Reporting company email |
| `notes` | `Notes` | Process notes |

---

*This document serves as the authoritative source for the Client Information Record data model structure. All entity implementations should conform to these specifications.*