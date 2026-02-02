# Q&C Services User Manual

**Quality & Compliance Management Platform**

Version 2.0 | Generated: January 2026

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Getting Started](#2-getting-started)
3. [Dashboard](#3-dashboard)
4. [Dispositions](#4-dispositions)
5. [Client Management](#5-client-management)
6. [Master Product Database (MPD)](#6-master-product-database-mpd)
7. [Reports & Analytics](#7-reports--analytics)
8. [Compliance](#8-compliance)
9. [Notifications](#9-notifications)
10. [Settings](#10-settings)
11. [User Management (Admin)](#11-user-management-admin)

---

## 1. Introduction

Q&C Services is a comprehensive Quality and Compliance management platform designed for pharmaceutical and life sciences organizations. The platform enables tracking of shipments, managing product databases, ensuring regulatory compliance, and generating detailed reports.

### Key Capabilities

| Feature | Description |
|---------|-------------|
| **Shipment Tracking** | Create, monitor, and manage disposition records with document validation |
| **Client Management** | Maintain Client Information Records (CIR) with full access control |
| **Product Database** | Centralized Master Product Database with regulatory information |
| **Compliance Monitoring** | AI-powered document comparison and audit capabilities |
| **Real-time Notifications** | Alerts for overdue tests, document processing, and security events |
| **Comprehensive Reporting** | 20+ report types for shipments, products, audits, and operations |
| **User Administration** | Role-based access control with MFA support |

---

## 2. Getting Started

### 2.1 Login

![Login Page](imgs/01-auth-login-page.png)

**What you see:**
- Email input field
- Password input field
- "Remember me" checkbox
- "Forgot password?" link
- Sign In button

**What you can do:**
1. Enter your registered email address
2. Enter your password
3. Check "Remember me" to stay logged in
4. Click **Sign In** to access the platform
5. Click "Forgot password?" to reset your password via email

**Security Features:**
- Multi-factor authentication (MFA) may be required after login
- New device verification for unrecognized devices
- Account lockout after multiple failed attempts

### 2.2 Navigation Overview

After logging in, the interface consists of:

| Area | Description |
|------|-------------|
| **Left Sidebar** | Primary navigation menu (green) with all major sections |
| **Top Header** | Notification bell showing unread count, user actions |
| **Main Content** | Current page content with actions and data |
| **User Profile** | Bottom of sidebar shows logged-in user with logout option |

**Navigation Menu Items:**

| Menu Item | Path | Description |
|-----------|------|-------------|
| Dashboard | `/` | Overview of shipments and key metrics |
| Dispositions | `/release` | Manage disposition records for shipments |
| Clients | `/clients` | Client information and access control |
| MPD | `/mpd` | Master Product Database |
| Reports | `/reports` | Analytics and reporting suite |
| Collaboration | `/collaboration` | Team collaboration (coming soon) |
| Compliance | `/compliance` | Document comparison and audits |
| Notifications | `/notifications` | Alerts and notification management |
| Users Management | `/admin/users` | User administration (Admin only) |

---

## 3. Dashboard

![Dashboard](imgs/02-dashboard-main-dashboard.png)

### What You See

**Summary Cards (Top Row):**
| Card | Description |
|------|-------------|
| **Total Shipments** | Total number of disposition records in the system |
| **In Progress** | Shipments currently being processed |
| **With Errors** | Shipments that encountered validation or processing errors |
| **Avg Progress** | Average completion percentage across all active shipments |

**Charts:**
- **Status Distribution**: Donut chart showing breakdown by status (Draft, In Progress, Complete, etc.)
- **Shipments by Month**: Bar chart displaying volume trends over time

**Filter Bar:**
- Search by shipment reference or customer name
- Filter by status (All statuses, Draft, In Progress, Complete, Error)
- Filter by errors (Any, Yes, No)
- Filter by date range

### What You Can Do

1. **Export CSV**: Download all shipment data as a CSV file for external analysis
2. **Refresh**: Reload dashboard data to see latest changes
3. **Filter Shipments**: Use the filter bar to narrow down results
4. **Click Summary Cards**: Click any card to filter the table by that status
5. **View Details**: Click any shipment row to open its detail page

---

## 4. Dispositions

Dispositions (Releases) are the core records for tracking product shipments and their quality control status.

### 4.1 Dispositions List

![Dispositions List](imgs/03-dispositions-list.png)

**What You See:**

| Column | Description |
|--------|-------------|
| **Disposition** | Unique reference ID (e.g., "Jason-TRAINING-GEA-003") |
| **Customer** | Associated customer/organization |
| **Lots** | Number of lots in the disposition |
| **Status** | Current status badge (Draft, In Progress, Complete) |
| **Progress** | Visual progress bar with percentage |
| **Created** | Creation date |
| **Actions** | "Open" link to view details |

**What You Can Do:**
1. **Search**: Type in the search box to find by customer, lot number, or shipment reference
2. **Create New Disposition**: Click the green button in the top-right
3. **Open Details**: Click "Open" or the row to view full disposition details
4. **Sort Columns**: Click column headers to sort

### 4.2 Create New Disposition

![Create New Disposition](imgs/03-dispositions-create-new.png)

**Form Fields:**

| Field | Required | Description |
|-------|----------|-------------|
| **Customer** | Yes | Select from dropdown of registered customers |
| **Shipment Ref** | Yes | Enter unique reference (e.g., "SHP-0001") |
| **Assignees** | No | Select consultants & auditors to assign |

**What You Can Do:**
1. Select a customer from the dropdown
2. Enter a unique shipment reference
3. Optionally assign users who will work on this disposition
4. Click **Create Disposition** to create the record
5. After creation, you'll be redirected to the detail page to add documents

### 4.3 Disposition Detail View

After creating or opening a disposition, you can:

1. **Upload Documents**: Add required documents (COA, specifications, etc.)
2. **View Validation Status**: See which documents passed/failed validation
3. **Track Progress**: Monitor overall completion percentage
4. **View Timeline**: See chronological history of all actions
5. **Download Reports**: Generate disposition reports
6. **Edit Information**: Modify disposition details if in Draft status

### 4.4 Document Comparison

![Document Comparison](imgs/03-dispositions-document-comparison.png)

**What You Can Do:**
1. Select two documents to compare
2. Run AI-powered analysis (using Gemini)
3. View side-by-side differences
4. Generate comparison reports
5. Track compliance status

---

## 5. Client Management

### 5.1 Client Management Home

![Client Management Home](imgs/04-clients-home.png)

**Feature Cards:**

| Feature | Description |
|---------|-------------|
| **Client Information Records** | Comprehensive client documentation including products, organizations, contacts, and process configurations (QR-043-5) |
| **Client Profiles** | Basic client profile management with company details, branding, and custom fields |
| **Import & Export** | Bulk import client data from CSV/Excel files, export reports, sync with external systems |
| **Access Control** | Client-based permissions, user assignments, role definitions, and team assignments with audit logging |
| **Settings & Configuration** | Client-specific settings, custom workflows, release process variations, and AI template configurations |
| **Analytics & Reports** | Client activity metrics, performance reports, scheduled reporting options |

**Quick Statistics:**
- Client Information Records count
- Total Products
- Organizations
- Key Contacts

### 5.2 Client Information Records (CIR)

![CIR List](imgs/04-clients-information-records-list.png)

**What You See:**
- List of all Client Information Records
- Search bar for finding specific records
- Status and last update date for each CIR

**What You Can Do:**
1. **Search**: Find CIRs by client name or ID
2. **Create New CIR**: Add a new client record
3. **Import Data**: Bulk import from external files
4. **View Details**: Click any row to see full CIR details
5. **Edit**: Modify existing CIR records

### 5.3 Create New CIR

![Create New CIR](imgs/04-clients-cir-create.png)

**What You Can Do:**
1. Fill in client details (name, contact info, etc.)
2. Add associated products
3. Link organizations
4. Configure process settings
5. Save as draft or submit

### 5.4 Import CIR Data

![Import CIR](imgs/04-clients-cir-import.png)

**What You Can Do:**
1. Upload CSV or Excel file
2. Map columns to CIR fields
3. Preview imported data
4. Validate before import
5. Confirm and execute import

### 5.5 Access Control

![Access Control](imgs/04-clients-access-control.png)

**What You Can Do:**
1. Assign users to specific clients
2. Set permission levels (Read, Write, Admin)
3. Configure role-based access
4. View audit logs of access changes
5. Manage team assignments

---

## 6. Master Product Database (MPD)

### 6.1 Products List

![Products List](imgs/05-mpd-products-list.png)

**What You See:**

| Column | Description |
|--------|-------------|
| **Product** | Product name |
| **Organization (MAH)** | Marketing Authorization Holder |
| **Type** | Product type (Solution, Tablet, Capsule, etc.) |
| **DIN/NPN** | Drug Identification Number / Natural Product Number |
| **Status** | Active/Inactive status badge |
| **Last Updated** | Most recent modification date |

**Action Buttons:**
- **Import MPD**: Bulk import products from file
- **Import Carriers**: Import carrier information
- **Create New Product**: Add a single product manually

**What You Can Do:**
1. **Search**: Find products by name, brand, product number, or organization
2. **Filter**: Use column filters to narrow results
3. **Sort**: Click column headers to sort
4. **View Details**: Click any product row to see full details
5. **Edit**: Modify product information

### 6.2 Create New Product

![Create New Product](imgs/05-mpd-product-create.png)

**Form Sections:**

**Basic Information:**
| Field | Required | Description |
|-------|----------|-------------|
| **Product Name** | Yes | Official product name |
| **Alternate Name** | No | Research code or alternate name |
| **Product Item Code** | No | Internal product code |
| **Client** | No | Associated client |
| **MRA Status** | No | Mutual Recognition Agreement status |
| **PICS Status** | No | PIC/S compliance status |
| **QC GVP Responsible for PV** | No | Checkbox for pharmacovigilance |
| **QC Regulatory Responsible for Product Lifecycle** | No | Checkbox for lifecycle management |
| **UIC Description** | No | Unique Identifier Code description |
| **UIC Expiry** | No | UIC expiration date |
| **Client Product Number** | No | Internal client product number |
| **DIN** | No | Drug Identification Number |
| **NPN** | No | Natural Product Number |

**Action Buttons:**
- **Create & Continue Editing**: Save and continue adding details
- **Cancel**: Discard changes and return to list

### 6.3 Import MPD Data

![Import MPD](imgs/05-mpd-mpd-import.png)

**What You Can Do:**
1. Upload Excel or CSV file with product data
2. Map file columns to MPD fields
3. Validate data before import
4. Preview changes
5. Execute import with audit logging

### 6.4 Organizations List

![Organizations List](imgs/05-mpd-organizations-list.png)

**What You See:**
- List of all organizations (MAHs, labs, carriers)
- Organization type and contact information
- Status and certification info

**What You Can Do:**
1. Search organizations by name or type
2. Create new organization
3. View organization details
4. Edit organization information

### 6.5 Create New Organization

![Create Organization](imgs/05-mpd-organization-create.png)

**What You Can Do:**
1. Enter organization name and type
2. Add contact information
3. Upload certifications/accreditations
4. Set organization status
5. Link to products

---

## 7. Reports & Analytics

### 7.1 Reports Home

![Reports Home](imgs/06-reports-home.png)

**Report Categories:**

| Category | Reports Available |
|----------|-------------------|
| **Shipment Reports** | Status Dashboard, Document Completeness, Disposition Records, Timeline & Audit |
| **Product Reports** | Master Database, Testing Requirements, Deviations, Usage Analytics |
| **Organization Reports** | Directory, Activity Report, Lab Performance |
| **Audit & Compliance** | System Audit Log, User Activity, Security Events, Data Change History |
| **Operational Reports** | System Dashboard, Document Processing |
| **Client Reports** | CIR Generation, Sample Request Forms, Test Request Forms |

### 7.2 Shipment Status Dashboard

![Shipment Status Dashboard](imgs/06-reports-shipment-status-dashboard.png)

**What You Can Do:**
1. View all shipments with current status
2. Filter by status, date, customer
3. Export filtered data to CSV
4. Click shipments to view details
5. Track progress across all shipments

### 7.3 Document Completeness Report

![Document Completeness](imgs/06-reports-document-completeness.png)

**What You Can Do:**
1. See which documents have been uploaded
2. Track document acceptance status
3. Identify missing documents
4. Filter by document type
5. Export completeness report

### 7.4 System Audit Log

![System Audit Log](imgs/06-reports-system-audit-log.png)

**What You See:**

**Summary Cards:**
| Metric | Description |
|--------|-------------|
| **Total Events** | Total audit events recorded |
| **Successful** | Events that completed successfully |
| **Failed** | Events that failed |
| **Unique Users** | Number of different users with activity |

**Charts:**
- **Events by Action Type**: Donut chart showing breakdown (System Config Changed, Login Failed, Account Deactivated, etc.)
- **Activity Over Time**: Line chart showing activity trends

**Filters:**
- Search logs by keyword
- Filter by Action Type
- Filter by Subject Type
- Filter by Outcome (Success/Failure)
- Filter by Date Range

**What You Can Do:**
1. Search for specific events
2. Filter by action type, user, date range
3. Export audit log to CSV
4. Refresh to see latest events
5. Click events for more details

### 7.5 Confirmatory Testing Schedule

![Confirmatory Testing List](imgs/06-reports-confirmatory-testing-list.png)

**What You See:**
- List of all confirmatory testing schedules
- Product, status, scheduled dates
- Overdue tests highlighted

**What You Can Do:**
1. View all testing schedules
2. Create new schedule
3. Filter by status
4. Track overdue tests
5. View schedule details

### 7.6 Create Confirmatory Testing Schedule

![Create Testing Schedule](imgs/06-reports-confirmatory-testing-create.png)

**Form Sections:**

**Product Selection:**
- Search and select product by name, number, or DIN/NPN

**Additional Information (Optional):**
| Field | Description |
|-------|-------------|
| **Fabricator** | Manufacturing facility |
| **Size** | Product size/packaging |
| **Dosage Form** | Form of the product |
| **Qty for Full Test** | Quantity needed for testing |

**Yearly Testing Schedule:**
- Add yearly test entries with:
  - Year
  - Lot Number
  - Bulk Lot Number
  - Status
  - Scheduled Date
  - Completed Date
  - Notes

**Action Buttons:**
- **Save Schedule**: Save the testing schedule
- **Cancel**: Discard and return to list

---

## 8. Compliance

### 8.1 Compliance Dashboard

![Compliance Home](imgs/07-compliance-home.png)

**What You See:**
- Overview of compliance status
- Quick access to compliance tools
- Summary of pending items

### 8.2 Document Comparison List

![Document Comparison List](imgs/07-compliance-document-comparison-list.png)

**What You Can Do:**
1. View documents available for comparison
2. See comparison history
3. Start new comparison
4. Filter by document type

### 8.3 Document Comparison Analysis

![Document Comparison Detail](imgs/07-compliance-document-comparison-detail.png)

**What You Can Do:**
1. View side-by-side document comparison
2. See AI-highlighted differences
3. Review Gemini analysis results
4. Generate comparison report
5. Approve or reject based on findings

---

## 9. Notifications

### 9.1 Notifications Center

![Notifications Center](imgs/08-notifications-list.png)

**What You See:**

**Summary Cards:**
| Metric | Description |
|--------|-------------|
| **Total Notifications** | All-time count (e.g., 13,774) |
| **Unread** | Notifications needing attention (e.g., 84) |
| **Urgent** | High priority alerts |

**Category Tabs:**
- All (total count)
- Security
- Projects
- Tasks
- Documents
- Test Results
- Compliance

**Notification List:**
- Notification title with icon
- Description text
- Link to related item
- Timestamp
- Category badge

**What You Can Do:**
1. Filter by category
2. Search notifications
3. Filter by status (Read/Unread)
4. Click to view details and navigate to related item
5. Mark as read/resolved

### 9.2 Notification Detail

![Notification Detail](imgs/08-notifications-detail.png)

**What You Can Do:**
1. View full notification details
2. Navigate to related item (e.g., testing schedule)
3. Mark as resolved
4. Dismiss notification

### 9.3 Notification Preferences

![Notification Preferences](imgs/08-notifications-preferences.png)

**What You Can Do:**
1. Enable/disable notification types
2. Set email notification preferences
3. Configure notification priorities
4. Set quiet hours
5. Customize delivery methods

### 9.4 Security Dashboard

![Security Dashboard](imgs/08-notifications-security-dashboard.png)

**What You Can Do:**
1. Monitor security events
2. View failed login attempts
3. Track suspicious activity
4. Review password changes
5. See device authorizations

---

## 10. Settings

### 10.1 Profile Settings

![Profile Settings](imgs/09-settings-profile.png)

**What You See:**

**Profile Information:**
| Field | Description |
|-------|-------------|
| **Email** | Your registered email address |
| **Role** | Your assigned system role (e.g., System Administrator) |
| **Status** | Account status (Active/Inactive) |

**Quick Actions:**
- **Change Password**: Update your password
- **Manage MFA Methods**: Configure multi-factor authentication
- **Manage Devices**: View and manage trusted devices

**Settings Navigation:**
- Profile
- Manage Devices
- Change Password
- MFA Methods
- Signatures

### 10.2 Trusted Devices

![Trusted Devices](imgs/09-settings-devices.png)

**What You Can Do:**
1. View all devices that accessed your account
2. See device name, type, and location
3. See last access timestamp
4. Revoke access for suspicious devices
5. Trust new devices

### 10.3 Change Password

![Change Password](imgs/09-settings-change-password.png)

**Form Fields:**
| Field | Description |
|-------|-------------|
| **Current Password** | Enter your existing password |
| **New Password** | Create new password |
| **Confirm Password** | Re-enter new password |

**Password Requirements:**
- At least 12 characters
- At least 2 uppercase letters
- At least 1 special character (!@#$%^&*...)
- At least 1 number

**What You Can Do:**
1. Enter current password
2. Create new password meeting requirements
3. Confirm new password
4. Click **Change Password** to save

### 10.4 MFA Methods

![MFA Methods](imgs/09-settings-mfa-methods.png)

**What You Can Do:**
1. Enable/disable multi-factor authentication
2. Add authenticator app (Google Authenticator, Authy, etc.)
3. Configure backup codes
4. Set up SMS verification (if available)
5. Test MFA configuration

### 10.5 Digital Signatures

![Digital Signatures](imgs/09-settings-signatures.png)

**What You Can Do:**
1. Upload signature image
2. Draw signature
3. Configure signature preferences
4. View signature history
5. Set default signature for approvals

---

## 11. User Management (Admin)

> **Note**: This section is only available to users with the **System Administrator** role.

### 11.1 User Management Dashboard

![User Management](imgs/10-admin-users-list.png)

**What You See:**

**Summary Cards:**
| Metric | Description |
|--------|-------------|
| **Total Users** | All registered users (e.g., 12) |
| **Active Users** | Currently active accounts (e.g., 7) |
| **Blocked Users** | Suspended accounts (e.g., 5) |
| **Admins** | Administrator accounts (e.g., 6) |

**User Table:**
| Column | Description |
|--------|-------------|
| **User** | Email and user ID |
| **Role** | Assigned role (System Administrator, Quality Control Officer, Auditor) |
| **Status** | Active/Blocked badge |
| **Created** | Account creation date |
| **Actions** | Edit, view, block/unblock buttons |

**What You Can Do:**
1. **Search Users**: Find by email, name, or role
2. **Filter by Role**: Show only specific roles
3. **Add User**: Create new user accounts
4. **Edit User**: Modify user details and role
5. **Block/Unblock**: Suspend or reactivate accounts
6. **View Details**: See full user information

### 11.2 Available Roles

| Role | Description | Access Level |
|------|-------------|--------------|
| **System Administrator** | Full system access including user management | Highest |
| **Quality Control Officer** | Quality and compliance operations, document management | High |
| **Auditor** | Read-only access for auditing and compliance review | Medium |
| **Standard User** | Basic operational access | Basic |

### 11.3 Add New User

**What You Can Do:**
1. Enter new user's email address
2. Assign a role from available options
3. Set initial password or send invite email
4. Configure initial permissions
5. Assign to clients (if applicable)

---

## Appendix A: Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Global search |
| `Escape` | Close modal/dialog |
| `Enter` | Submit form (when focused) |

## Appendix B: Status Definitions

### Disposition Statuses

| Status | Color | Description |
|--------|-------|-------------|
| **Draft** | Gray | Initial state, not yet submitted |
| **In Progress** | Blue | Being processed, documents under review |
| **Complete** | Green | All validations passed, disposition approved |
| **Error** | Red | Validation failed, requires attention |

### User Account Statuses

| Status | Description |
|--------|-------------|
| **Active** | User can log in and access the system |
| **Blocked** | User is suspended and cannot log in |
| **Pending** | User invited but hasn't completed registration |

---

## Appendix C: Regenerating This Manual

To regenerate screenshots and update this manual:

```bash
# Navigate to project root
cd /path/to/tai-quality-and-compliance-monorepo

# Run the manual generator
node manuals/mcp-screenshot-server/generate-complete-manual.js

# Screenshots will be saved to manuals/imgs/
# Manifest will be saved to manuals/imgs/manifest.json
```

**Configuration (in generate-complete-manual.js):**
```javascript
const config = {
  baseUrl: "http://localhost:4200",  // Application URL
  outputDir: "manuals/imgs",          // Screenshot output directory
  email: "admin@teammateai.com",      // Login credentials
  password: "Admin@123456",
  viewport: { width: 1400, height: 900 },
};
```

---

## Support

For technical support or questions:
- **Email**: support@teammateai.com
- **Documentation**: Check the online help documentation

---

*This manual was automatically generated using the Q&C Manual Generator.*

*Last updated: January 2026*
