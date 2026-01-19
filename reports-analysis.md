# Reports Components Analysis

Base URL: `https://dev-qc-frontend.onteammateai.com/reports`

---

## Shipment Reports

### 1. Shipment Status Dashboard
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/shipments/status-dashboard`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches all shipment data
- Shipment status, processing errors, document completeness
- Shipment references, product names, created dates

**❌ Hardcoded Data:**
- `statusOptions` array: Draft, In Progress, Pending Review, Completed, On Hold
- `errorOptions` array: None, Missing Documents, Processing Error, etc.
- Chart options configuration (pie and stacked bar chart settings)
- Severity mappings for status tags

---

### 2. Document Completeness Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/shipments/document-completeness`

**✅ Real Data (from API/services):**
- `ReportsService.getDocumentCompletenessReport()` - fetches shipment document data
- `ReportsService.exportDocumentCompletenessToCsv()` - exports CSV

**❌ Hardcoded Data:**
- `completenessOptions` array: Complete (100%), Partially Complete (50-99%), Incomplete (<50%)
- Pie chart and stacked bar chart configuration options
- Document type labels and severity mappings

---

### 3. Disposition Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/shipments/disposition`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches all shipments
- `ReportsService.getDispositionRecord()` - fetches individual disposition records
- Uses `forkJoin` to load all dispositions in parallel

**❌ Hardcoded Data:**
- `completenessOptions` array: Complete (100%), Partially Complete, Incomplete
- Chart options configuration
- Filter dropdown options for status

---

### 4. Shipment Timeline Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/shipments/timeline`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches shipment data
- `AuditLogService.getAuditLogsBySubject()` - fetches audit trail for selected shipment
- Reads `shipmentId` from query parameters

**❌ Hardcoded Data:**
- `outcomeOptions` array for filtering: Success, Failure
- Event timeline visualization colors and icons
- Chart configuration options

---

## Product Reports

### 5. Product Master Database
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/products/master-database`

**✅ Real Data (from API/services):**
- `ProductService.getAllProducts()` - fetches all products from API
- `ProductService.searchProducts()` - for autocomplete search
- `ReportsService.exportProductsToCsv()` - exports CSV

**❌ Hardcoded Data:**
- Status filter options
- Dosage form filter options (if dropdown)
- Table column configurations

---

### 6. Product Testing Requirements
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/products/testing-requirements`

**✅ Real Data (from API/services):**
- `ProductService.getAllProducts()` - fetches product data
- `ConfirmatoryTestingService.getAllSchedules()` - fetches testing schedules

**❌ Hardcoded Data:**
- Testing requirement type options
- Frequency options (Annual, Semi-annual, Quarterly, etc.)
- Chart configuration for testing distribution

---

### 7. Product Deviations Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/products/deviations`

**✅ Real Data (from API/services):**
- `ProductService.getAllProducts()` - fetches products
- `ReportsService.getShipmentStatusDashboard()` - fetches shipment data for deviations
- Deviation data extracted from shipment issues

**❌ Hardcoded Data:**
- Severity level options: Critical, Major, Minor
- Deviation status options: Open, Under Investigation, Resolved, Closed
- Chart options for deviation trends

---

### 8. Product Usage Analytics
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/products/usage-analytics`

**✅ Real Data (from API/services):**
- `ProductService.getAllProducts()` - fetches product catalog
- `ReportsService.getShipmentStatusDashboard()` - fetches shipment data
- Calculates usage metrics from shipment data

**❌ Hardcoded Data:**
- Time period options: Last 7 days, Last 30 days, Last 90 days, Last year
- Chart configurations for usage trends
- Metric card icons and colors

---

## Organization Reports

### 9. Organization Directory
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/organizations/directory`

**✅ Real Data (from API/services):**
- `OrganizationService.getAllOrganizations()` - fetches all organizations from API
- Organization types: CLIENT, FABRICATOR, TESTER

**❌ Hardcoded Data:**
- `typeOptions` array: Client, Fabricator, Tester
- `statusOptions` array: Active, Inactive
- Chart configuration for organization type distribution

---

### 10. Organization Activity Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/organizations/activity`

**✅ Real Data (from API/services):**
- `OrganizationService.getAllOrganizations()` - fetches organizations
- `AuditLogService.getAllAuditLogs()` - fetches activity logs
- Correlates audit logs with organizations

**❌ Hardcoded Data:**
- Activity type filters
- Date range presets
- Chart options for activity trends

---

### 11. Lab Performance Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/organizations/lab-performance`

**✅ Real Data (from API/services):**
- `OrganizationService.getAllOrganizations()` - filters for TESTER type
- `ConfirmatoryTestingService.getAllSchedules()` - fetches testing schedules
- Calculates performance metrics from yearly test records

**❌ Hardcoded Data:**
- `performanceOptions` array: Excellent (90%+), Good (70-89%), Needs Improvement (<70%)
- `pendingOptions` array: Yes, No
- On-time threshold (14 days for turnaround)
- Progress bar color thresholds

---

## Audit & Compliance Reports

### 12. System Audit Log
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/audit/system-logs`

**✅ Real Data (from API/services):**
- `AuditLogService.getAllAuditLogs()` - fetches up to 500 audit log entries from API
- Falls back to sample data if API returns empty

**❌ Hardcoded Data:**
- `outcomeOptions` array: Success, Failure
- Sample audit data generation function (28 sample entries)
- Chart configurations for action types and timeline
- Pie and line chart options

---

### 13. User Activity Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/audit/user-activity`

**✅ Real Data (from API/services):**
- `AuditLogService.getAllAuditLogs()` - fetches audit logs (500 max)
- Aggregates logs per user to build activity summaries
- Falls back to sample data if API returns empty

**❌ Hardcoded Data:**
- Sample user data (jason.cisarello@teammateai.com, natnael@sonofacoder.com, etc.)
- Sample action types for demonstration
- Chart configurations (bar and doughnut charts)

---

### 14. Security Events Report
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/audit/security-events`

**✅ Real Data (from API/services):**
- `AuditLogService.getAllAuditLogs()` - fetches audit logs
- Filters for security-related actions (LOGIN_FAILED, MFA_FAILED, etc.)
- Falls back to sample data if none found

**❌ Hardcoded Data:**
- `SECURITY_ACTIONS` constant array: LOGIN_FAILED, MFA_FAILED, PASSWORD_RESET_FAILED, etc.
- Sample security event data (8 failed logins, 1 admin role assignment)
- Sample IP addresses
- Severity level mappings (High, Medium, Low)

---

### 15. Data Change History
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/audit/change-history`

**✅ Real Data (from API/services):**
- `AuditLogService.getAllAuditLogs()` - fetches up to 500 logs
- Filters for data change actions (CREATED, UPDATED, DELETED, CHANGED)
- Falls back to sample data if empty

**❌ Hardcoded Data:**
- `DATA_CHANGE_ACTIONS` constant: CREATED, UPDATED, DELETED, CHANGED
- `changeTypeOptions` array: Created, Updated, Deleted
- Sample change data (15 entries with various subject types)
- Entity type filter options (dynamically built from data, but sample data is hardcoded)

---

## Operational Reports

### 16. System Dashboard
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/operations/dashboard`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches shipments
- `ProductService.getAllProducts()` - fetches products
- `OrganizationService.getAllOrganizations()` - fetches organizations
- `AuditLogService.getAllAuditLogs()` - fetches audit events (100 max)
- Calculates metrics from combined data

**❌ Hardcoded Data:**
- Initial placeholder values ("—") for metrics before data loads
- Change percentages (12% this month, 3% this month - simulated)
- `systemHealth` array: Database Connection (100%), API Response Time (95%), Document Processing (88%), Storage Capacity (72%)
- Sample activity chart data (days of week with sample values)
- Resource chart distribution (hardcoded percentages)
- Quick action links and icons

---

### 17. Document Processing
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/operations/document-processing`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches shipments
- Extracts document processing data from `shipment.documentProvisions`
- Document types: fab_coa, fab_coc, batch_certificate, executed_batch_record, hc_group2/3/4

**❌ Hardcoded Data:**
- `documentTypeOptions` array: Certificate of Analysis, Certificate of Compliance, Batch Certificate, etc.
- `statusOptions` array: Completed, Processing, Pending, Failed
- Simulated confidence scores (80-100% random)
- Simulated processing times (2-7 seconds random)
- Hardcoded performance metrics: CoA Documents (3.2s avg), Batch Certificates (4.1s avg), Health Group Letters (2.8s avg)
- Chart configurations

---

## Client Reports

### 18. CIR Generation
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/client/cir`

**✅ Real Data (from API/services):**
- `OrganizationService.getAllOrganizations()` - fetches all organizations
- Filters for CLIENT type organizations
- Client names and IDs from API

**❌ Hardcoded Data:**
- `statusOptions` array: Active, Draft, Archived
- `approvalOptions` array: Approved, Pending, Rejected
- Simulated product counts per client (random 1-20)
- Simulated status and approval status (random selection)
- Simulated lastUpdated dates
- Chart configurations

---

### 19. Sample Request Forms
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/client/sample-request`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches shipments for dropdown
- Uses shipment references and product names from API

**❌ Hardcoded Data:**
- `sampleTypeOptions` array: Retain Sample, Testing Sample, Reference Sample
- `statusOptions` array: Generated, Sent, Acknowledged
- `unitOptions` array: Units, Vials, Tablets, mL, g
- Generated sample request forms (simulated from shipments)
- Simulated form numbers (SRF-YYYY-0001 format)
- Simulated quantities, statuses, generated dates

---

### 20. Test Request Forms
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/client/test-request`

**✅ Real Data (from API/services):**
- `ReportsService.getShipmentStatusDashboard()` - fetches shipments
- `OrganizationService.getAllOrganizations()` - fetches testing labs (TESTER type)
- Uses real shipment and lab data

**❌ Hardcoded Data:**
- `priorityOptions` array: Standard, Rush, Urgent
- `statusOptions` array: Generated, Submitted, In Progress, Completed
- `availableTestTypes` array: Identity, Potency, Purity, Sterility, Endotoxin, Dissolution, Content Uniformity, Stability
- Generated test request forms (simulated from shipments)
- Simulated form numbers (TRF-YYYY-0001 format)
- Simulated test type combinations, priorities, statuses, due dates

---

## Confirmatory Testing (Existing Features)

### 21. Confirmatory Testing Schedule List
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/confirmatory-testing`

**✅ Real Data (from API/services):**
- `ConfirmatoryTestingService.getAllSchedules()` - fetches all testing schedules from API
- Product information, yearly test records, status

**❌ Hardcoded Data:**
- Current year calculation for highlighting
- Status severity mappings (TestingStatus enum to PrimeNG severity)
- Context menu items

---

### 22. Confirmatory Testing Schedule Detail
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/confirmatory-testing/:id`

**✅ Real Data (from API/services):**
- `ConfirmatoryTestingService.getSchedule(id)` - fetches specific schedule from API
- Product details, yearly test records, metadata (created/updated by, dates)

**❌ Hardcoded Data:**
- Current year for row highlighting
- Status severity mappings
- Date format patterns

---

### 23. Confirmatory Testing Form (Create/Edit)
**URL:**
- Create: `https://dev-qc-frontend.onteammateai.com/reports/confirmatory-testing/new`
- Edit: `https://dev-qc-frontend.onteammateai.com/reports/confirmatory-testing/:id/edit`

**✅ Real Data (from API/services):**
- `ProductService.searchProducts()` - autocomplete product search
- `ProductService.getProduct()` - loads product for edit mode
- `ConfirmatoryTestingService.getSchedule()` - loads schedule for edit
- `ConfirmatoryTestingService.createSchedule()` - creates new schedule
- `ConfirmatoryTestingService.updateSchedule()` - updates schedule
- `ConfirmatoryTestingService.addYearlyTest()` - adds yearly test
- `ConfirmatoryTestingService.updateYearlyTest()` - updates yearly test
- `ConfirmatoryTestingService.deleteYearlyTest()` - deletes yearly test

**❌ Hardcoded Data:**
- `testingStatusOptions` array: Not Scheduled, Scheduled, In Progress, Complete, TBD
- Year validation range (2000-2100)
- Form field labels and placeholders

---

### 24. Audit Log Detail
**URL:** `https://dev-qc-frontend.onteammateai.com/reports/confirmatory-testing/:scheduleId/audit-log/:yearlyTestId`

**✅ Real Data (from API/services):**
- `AuditLogService.getAuditLogsBySubject()` - fetches audit logs for specific yearly test record
- Subject type: 'yearly_test_record'
- Limit: 50 logs, offset: 0
- Year from query parameters

**❌ Hardcoded Data:**
- `actionMap` object: Maps action types to display labels (CREATED, UPDATED, DELETED)
- Date/time format pattern (en-CA locale, ISO format)
- Severity color mappings for border colors

---

## Summary

### Data Sources Used:
1. **ReportsService** - Shipment data, document completeness, disposition records, CSV exports
2. **ProductService** - Product catalog, product search
3. **OrganizationService** - Organizations (clients, fabricators, testing labs)
4. **ConfirmatoryTestingService** - Testing schedules, yearly test records
5. **AuditLogService** - Audit logs, security events, user activity, data changes

### Common Hardcoded Elements:
- Dropdown filter options (status, priority, type, etc.)
- Chart.js configuration objects (colors, labels, options)
- Sample/fallback data for demonstrations
- Severity/color mappings for tags and status indicators
- Date format patterns and locale settings
- Progress bar thresholds
- Form validation rules
- Icon and color scheme mappings

---

## 🔧 Implementation Status

See [REPORT_IMPROVEMENTS_TODO.md](./REPORT_IMPROVEMENTS_TODO.md) for:
- ✅ Completed improvements (sample data removal, empty states)
- 🔴 Features requiring backend implementation (forms, metrics, health monitoring)
- 📋 Prioritized roadmap for full implementation

**Current Branch:** `feat/implement-real-report-data`
**Phase 1:** Removing sample data fallbacks and implementing proper empty states
