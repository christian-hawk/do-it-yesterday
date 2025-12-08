# Report Module - Data Point to Database Table Mapping

This document maps each functional requirement's data points to their corresponding database tables, as discovered through MCP database queries.

## Quick Reference: Primary Tables by Report Category

| Report Category           | Primary Tables                                                                                                                 | Key Relationships                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| **Shipment Reports**      | `shipments`, `shipment_documents`, `shipment_assignees`, `quality_reviews`, `final_dispositions`                               | `shipments.product_id` → `products`, `shipment_assignees.user_id` → `users`                                           |
| **Product Reports**       | `products`, `product_deviations`, `product_sample_requirements`, `product_testing_requirements`, `product_organization_roles`  | `products.mah_organization_id` → `organizations`, `product_organization_roles.organization_id` → `organizations`      |
| **Organization Reports**  | `organizations`, `entity_contacts`, `contacts`, `product_organization_roles`                                                   | `entity_contacts.contact_id` → `contacts`, `product_organization_roles.product_id` → `products`                       |
| **Audit & Compliance**    | `audit_logs`, `users`, `user_agents`                                                                                           | `audit_logs.actor_user_id` → `users`, `audit_logs.user_agent_id` → `user_agents`                                      |
| **Operational Reports**   | `notifications`, `shipment_documents`, `confirmatory_testing_schedules`, `confirmatory_testing_yearly_tests`                   | `notifications.user_id` → `users`, `confirmatory_testing_yearly_tests.schedule_id` → `confirmatory_testing_schedules` |
| **Client-Facing Reports** | `client_information_records`, `client_information_record_products`, `client_information_record_organizations`, `pdf_templates` | `client_information_record_products.product_id` → `products`                                                          |

---

## 1. Shipment Reports

### 1.1 Shipment Status Dashboard Report

| Data Point                | Database Table       | Column(s)                   | Notes                                                                                                                                                                                                                                          |
| ------------------------- | -------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shipment reference        | `shipments`          | `shipment_ref`              | Primary identifier                                                                                                                                                                                                                             |
| Project ID                | `shipments`          | `project_id`                | Text field                                                                                                                                                                                                                                     |
| Project title             | `shipments`          | `project_title`             | Text field                                                                                                                                                                                                                                     |
| Customer/client name      | `shipments`          | `customer`                  | Text field (may link to organizations)                                                                                                                                                                                                         |
| Product name and details  | `shipments`          | `product_name_and_size`     | Denormalized text                                                                                                                                                                                                                              |
| Product ID                | `shipments`          | `product_id`                | FK to `products.id`                                                                                                                                                                                                                            |
| Project status            | `shipments`          | `project_status`            | Text field (Draft, In Progress, etc.)                                                                                                                                                                                                          |
| Progress percentage       | `shipments`          | `progress_percent`          | Integer (0-100)                                                                                                                                                                                                                                |
| Regulatory scope          | `shipments`          | `regulatory_scope`          | Text field                                                                                                                                                                                                                                     |
| Receiving date            | `shipments`          | `receiving_date`            | Date field                                                                                                                                                                                                                                     |
| Receiving number          | `shipments`          | `receiving_number`          | Text field                                                                                                                                                                                                                                     |
| Warehouse location        | `shipments`          | `warehouse`                 | Text field                                                                                                                                                                                                                                     |
| Assignees                 | `shipment_assignees` | `user_id`, `role`           | Join with `users` table                                                                                                                                                                                                                        |
| Document provision status | `shipments`          | `document_provisions`       | JSONB field containing: `fab_coa_status`, `fab_coc_status`, `fab_com_status`, `batch_certificate_status`, `executed_batch_record_status`, `hc_group2_status`, `hc_group3_status`, `hc_group4_status`, and corresponding `*_document_id` fields |
| Validation error count    | `shipments`          | `validation_errors_count`   | Integer                                                                                                                                                                                                                                        |
| Validation warning count  | `shipments`          | `validation_warnings_count` | Integer                                                                                                                                                                                                                                        |
| Created timestamp         | `shipments`          | `created_at`                | Timestamp                                                                                                                                                                                                                                      |
| Updated timestamp         | `shipments`          | `updated_at`                | Timestamp                                                                                                                                                                                                                                      |
| Project due date          | `shipments`          | `project_due_date`          | Date field                                                                                                                                                                                                                                     |
| Is draft                  | `shipments`          | `is_draft`                  | Boolean                                                                                                                                                                                                                                        |
| Is direct shipment        | `shipments`          | `is_direct_shipment`        | Boolean                                                                                                                                                                                                                                        |
| Assignee name             | `shipments`          | `assignee_name`             | Text field (denormalized)                                                                                                                                                                                                                      |
| Assignee title            | `shipments`          | `assignee_title`            | Text field (denormalized)                                                                                                                                                                                                                      |
| Fabricator                | `shipments`          | `fabricator`                | Text field (denormalized)                                                                                                                                                                                                                      |

**Related Tables:**

- `users` (via `shipment_assignees.user_id`) - For assignee details
- `products` (via `shipments.product_id`) - For full product information

---

### 1.2 Shipment Document Completeness Report

| Data Point          | Database Table             | Column(s)                                              | Notes                                                      |
| ------------------- | -------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| Shipment reference  | `shipments`                | `shipment_ref`                                         | Primary identifier                                         |
| Required documents  | `shipments`                | `document_provisions`                                  | JSONB - determines which documents are required            |
| Document type       | `shipment_documents`       | `type`                                                 | Text field (e.g., "fab_coa", "batch_certificate")          |
| Document filename   | `shipment_documents`       | `filename`                                             | Text field                                                 |
| Upload date         | `shipment_documents`       | `uploaded_at`                                          | Timestamp                                                  |
| Parse status        | `shipment_documents`       | `parse_status`                                         | Text (Pending, Completed, Failed)                          |
| ML job status       | `shipment_documents`       | `ml_job_id`, `ml_error_message`                        | ML job tracking                                            |
| ML confidence score | `shipment_documents`       | `confidence`                                           | Numeric field                                              |
| Document acceptance | `shipment_checklist_items` | `status`                                               | Text field (via checklist)                                 |
| Validation summary  | `shipments`                | `validation_errors_count`, `validation_warnings_count` | Aggregated counts                                          |
| Missing documents   | Calculated                 | -                                                      | Derived from `document_provisions` vs `shipment_documents` |

**Related Tables:**

- `shipment_checklist_items` - Links documents to checklist requirements
- `shipment_checklist_items.document_id` links to documents via a foreign key

---

### 1.3 Disposition Record Report

| Data Point                       | Database Table       | Column(s)                             | Notes                     |
| -------------------------------- | -------------------- | ------------------------------------- | ------------------------- |
| Previous review reference        | `quality_reviews`    | `previous_review_reference`           | Text field                |
| Is previously reviewed           | `quality_reviews`    | `is_prev_reviewed`                    | Boolean                   |
| Fabricator deviation number      | `quality_reviews`    | `fabricator_deviation_number`         | Text field                |
| Fabricator rework number         | `quality_reviews`    | `fabricator_rework_number`            | Text field                |
| Fab CoA acceptable               | `quality_reviews`    | `is_fab_coa_acceptable`               | Boolean                   |
| Fab CoC acceptable               | `quality_reviews`    | `is_fab_coc_acceptable`               | Boolean                   |
| Batch certificate acceptable     | `quality_reviews`    | `is_batch_certificate_acceptable`     | Boolean                   |
| Executed batch record acceptable | `quality_reviews`    | `is_executed_batch_record_acceptable` | Boolean                   |
| Warehouse reports acceptable     | `quality_reviews`    | `are_warehouse_reports_acceptable`    | Boolean                   |
| Temp data loggers acceptable     | `quality_reviews`    | `are_temp_data_loggers_acceptable`    | Boolean                   |
| Packaging inspection acceptable  | `quality_reviews`    | `is_packaging_inspection_acceptable`  | Boolean                   |
| Exempt from testing              | `quality_reviews`    | `is_exempt_from_testing`              | Boolean                   |
| Full testing required            | `quality_reviews`    | `is_full_testing_required`            | Boolean                   |
| Annual confirmatory required     | `quality_reviews`    | `is_annual_confirmatory_required`     | Boolean                   |
| Identity testing required        | `quality_reviews`    | `is_identity_testing_required`        | Boolean                   |
| Final disposition status         | `final_dispositions` | `status`                              | Text field                |
| Final disposition quantity value | `final_dispositions` | `qty_value`                           | Integer                   |
| Final disposition quantity unit  | `final_dispositions` | `qty_unit`                            | Text field                |
| Internal deviation number        | `final_dispositions` | `internal_deviation_number`           | Text field                |
| Testing lab deviation number     | `final_dispositions` | `testing_lab_deviation_number`        | Text field                |
| Final disposition comments       | `final_dispositions` | `comments_raw`                        | Text field                |
| Total units received             | `final_dispositions` | `total_units_received`                | Integer                   |
| Units for inspection             | `final_dispositions` | `units_for_inspection`                | Integer                   |
| Units for retains                | `final_dispositions` | `units_for_retains`                   | Integer                   |
| Review completion date           | `quality_reviews`    | `updated_at`                          | Timestamp                 |
| Disposition consultant           | `shipments`          | `assignee_name`                       | Text field (denormalized) |

**Related Tables:**

- `shipments` (via `quality_reviews.shipment_id`) - For shipment context
- `users` (via `shipment_assignees`) - For consultant details
- `final_dispositions` (via `shipment_id`) - For final disposition outcomes

---

### 1.4 Shipment Timeline/Audit Report

| Data Point          | Database Table | Column(s)        | Notes                                        |
| ------------------- | -------------- | ---------------- | -------------------------------------------- |
| Chronological log   | `audit_logs`   | All columns      | Primary source                               |
| Timestamp           | `audit_logs`   | `created_at`     | Timestamp                                    |
| Action type         | `audit_logs`   | `action`         | USER-DEFINED enum (45+ values)               |
| Outcome             | `audit_logs`   | `outcome`        | USER-DEFINED enum (SUCCESS, FAILURE)         |
| Actor user email    | `users`        | `email`          | Via `audit_logs.actor_user_id`               |
| Actor role          | `users`        | `role`           | Via `audit_logs.actor_user_id`               |
| Actor type          | `audit_logs`   | `actor_type`     | USER-DEFINED enum (USER, ADMIN, SYSTEM)      |
| IP address          | `audit_logs`   | `ip_address`     | Text field                                   |
| User agent details  | `user_agents`  | All columns      | Via `audit_logs.user_agent_id`               |
| Request ID          | `audit_logs`   | `request_id`     | Text field                                   |
| Correlation ID      | `audit_logs`   | `correlation_id` | Text field                                   |
| Changed fields      | `audit_logs`   | `details`        | JSONB field containing `changedFields` array |
| Before/after values | `audit_logs`   | `details`        | JSONB field containing `changes` object      |
| Subject type        | `audit_logs`   | `subject_type`   | Text field (e.g., "shipment", "product")     |
| Subject ID          | `audit_logs`   | `subject_id`     | Text field (UUID as string)                  |

**Related Tables:**

- `users` (via `audit_logs.actor_user_id`) - For actor details
- `user_agents` (via `audit_logs.user_agent_id`) - For device/browser info

**Filtering:** Filter by `subject_type = 'shipment'` and `subject_id = <shipment_id>`

---

## 2. Product Reports

### 2.1 Master Product Database Report

| Data Point             | Database Table | Column(s)                     | Notes                                |
| ---------------------- | -------------- | ----------------------------- | ------------------------------------ |
| Product name           | `products`     | `product_name`                | Primary name                         |
| Alternate name         | `products`     | `alternate_name`              | Secondary name                       |
| Client product number  | `products`     | `client_product_number`       | Text field                           |
| DIN                    | `products`     | `din`                         | Text field                           |
| NPN                    | `products`     | `npn`                         | Text field                           |
| UPC/GTIN               | `products`     | `upc_gtin`                    | Text field                           |
| Size                   | `products`     | `size`                        | Integer                              |
| Size unit              | `products`     | `size_unit`                   | USER-DEFINED enum                    |
| Dosage form            | `products`     | `dosage_form`                 | USER-DEFINED enum                    |
| Dosage strength        | `products`     | `dosage_strength`             | Text field                           |
| Active ingredients     | `products`     | `active_ingredients`          | Text field                           |
| Schedule               | `products`     | `schedule`                    | USER-DEFINED enum                    |
| MAH organization       | `products`     | `mah_organization_id`         | FK to `organizations.id`             |
| Shelf life             | `products`     | `shelf_life_months`           | Integer                              |
| Storage conditions     | `products`     | `labelled_storage_conditions` | Text field                           |
| Batch sizes            | `products`     | `batch_sizes`                 | Text field                           |
| Discontinuation status | `products`     | `discontinuation_status`      | USER-DEFINED enum                    |
| Discontinuation notes  | `products`     | `discontinuation_notes`       | Text field                           |
| Rework status          | `products`     | `is_reworked`                 | Boolean                              |
| Rework details         | `products`     | `rework_details`              | Text field                           |
| Original product ID    | `products`     | `original_product_id`         | FK to `products.id` (self-reference) |
| Created timestamp      | `products`     | `created_at`                  | Timestamp                            |
| Updated timestamp      | `products`     | `updated_at`                  | Timestamp                            |
| Last updated by        | `products`     | `last_updated_by`             | Text field                           |
| General comments       | `products`     | `general_comments`            | Text field                           |
| Approval/launch notes  | `products`     | `approval_launch_notes`       | Text field                           |
| Current status notes   | `products`     | `current_status_notes`        | Text field                           |
| On hold details        | `products`     | `on_hold_details`             | Text field                           |

**Related Tables:**

- `organizations` (via `products.mah_organization_id`) - For MAH details

---

### 2.2 Product Testing Requirements Report

| Data Point                  | Database Table                 | Column(s)                                                                                | Notes                                            |
| --------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Product name                | `products`                     | `product_name`                                                                           | Primary identifier                               |
| Product identifiers         | `products`                     | `din`, `npn`, `client_product_number`                                                    | Multiple fields                                  |
| Testing organizations       | `product_organization_roles`   | `organization_id`                                                                        | Where `role_type = 'TESTER'`                     |
| Organization details        | `organizations`                | All columns                                                                              | Via `product_organization_roles.organization_id` |
| Sample requirements         | `product_sample_requirements`  | All columns                                                                              | Linked by `product_id`                           |
| Sample type                 | `product_sample_requirements`  | `package_size`                                                                           | Text field                                       |
| Quantity for testing        | `product_sample_requirements`  | `qty_for_testing`                                                                        | Text field                                       |
| Quantity for QC             | `product_sample_requirements`  | `qty_for_qc`                                                                             | Text field                                       |
| Quantity for retains        | `product_sample_requirements`  | `qty_for_retains`                                                                        | Text field                                       |
| Quantity for ID testing     | `product_sample_requirements`  | `qty_for_id_testing`                                                                     | Text field                                       |
| Quantity for other samples  | `product_sample_requirements`  | `qty_for_other_samples`                                                                  | Text field                                       |
| Sample notes                | `product_sample_requirements`  | `notes`, `note_for_testing`, `note_for_qc`, `note_for_retains`, `note_for_other_samples` | Multiple note fields                             |
| Testing requirements        | `product_testing_requirements` | All columns                                                                              | Linked by `product_id`                           |
| Test type                   | `product_testing_requirements` | `test_type`                                                                              | Text field                                       |
| Is required                 | `product_testing_requirements` | `is_required`                                                                            | Boolean                                          |
| Frequency                   | `product_testing_requirements` | `frequency`                                                                              | Text field                                       |
| Testing organization        | `product_testing_requirements` | `testing_organization_id`                                                                | FK to `organizations.id`                         |
| UIC required                | `product_testing_requirements` | `uic_required`                                                                           | Boolean                                          |
| UIC exempt reason           | `product_testing_requirements` | `uic_exempt_reason`                                                                      | Text field                                       |
| UI cert expiry date         | `product_testing_requirements` | `ui_cert_expiry_date`                                                                    | Date field                                       |
| Certificate validation date | `product_testing_requirements` | `certificate_validation_date`                                                            | Date field                                       |
| Exemption notes             | `product_testing_requirements` | `exemption_notes`                                                                        | Text field                                       |
| Comments                    | `product_testing_requirements` | `comments`                                                                               | Text field                                       |
| Specifications              | `specifications`               | All columns                                                                              | Linked by `product_id`                           |
| Packaging components        | `packaging_components`         | All columns                                                                              | Linked by `product_id`                           |

**Related Tables:**

- `organizations` (via `product_organization_roles.organization_id` and `product_testing_requirements.testing_organization_id`)
- `specifications` (via `product_id`)
- `packaging_components` (via `product_id`)

---

### 2.3 Product Deviation Report

| Data Point        | Database Table       | Column(s)          | Notes                                  |
| ----------------- | -------------------- | ------------------ | -------------------------------------- |
| Deviation number  | `product_deviations` | `deviation_number` | Text field (unique)                    |
| Product ID        | `product_deviations` | `product_id`       | FK to `products.id`                    |
| Product name      | `products`           | `product_name`     | Via `product_deviations.product_id`    |
| Description       | `product_deviations` | `description`      | Text field                             |
| Impact            | `product_deviations` | `impact`           | Text field                             |
| Resolution        | `product_deviations` | `resolution`       | Text field                             |
| Reference notes   | `product_deviations` | `reference_note`   | Text field                             |
| Date opened       | `product_deviations` | `date_opened`      | Date field                             |
| Date closed       | `product_deviations` | `date_closed`      | Date field                             |
| Status            | `product_deviations` | `status`           | Text field (Open, In Progress, Closed) |
| Created timestamp | `product_deviations` | `created_at`       | Timestamp                              |
| Updated timestamp | `product_deviations` | `updated_at`       | Timestamp                              |

**Related Tables:**

- `products` (via `product_deviations.product_id`) - For product details

---

### 2.4 Product Usage Analytics Report

| Data Point              | Database Table       | Column(s)                                                                                     | Notes                                                           |
| ----------------------- | -------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Product name            | `products`           | `product_name`                                                                                | Primary identifier                                              |
| Total shipments         | `shipments`          | COUNT(\*)                                                                                     | Where `product_id = <product_id>`                               |
| Total lots/batches      | `shipments`          | (calculated)                                                                                  | May need to parse lot numbers from shipment data                |
| Avg time to disposition | Calculated           | -                                                                                             | From `shipments.receiving_date` to `quality_reviews.updated_at` |
| Most common fabricators | `shipments`          | `fabricator`                                                                                  | GROUP BY with COUNT                                             |
| Testing frequency       | `quality_reviews`    | `is_full_testing_required`, `is_annual_confirmatory_required`, `is_identity_testing_required` | Boolean flags                                                   |
| Deviation count         | `product_deviations` | COUNT(\*)                                                                                     | Where `product_id = <product_id>`                               |
| Last shipment date      | `shipments`          | MAX(`receiving_date`)                                                                         | Most recent shipment                                            |

**Related Tables:**

- `shipments` (via `product_id`)
- `quality_reviews` (via `shipment_id`)
- `product_deviations` (via `product_id`)

---

## 3. Organization Reports

### 3.1 Organization Directory Report

| Data Point                             | Database Table    | Column(s)                                | Notes                                                           |
| -------------------------------------- | ----------------- | ---------------------------------------- | --------------------------------------------------------------- |
| Organization name                      | `organizations`   | `organization_name`                      | Primary identifier                                              |
| Organization type                      | `organizations`   | `organization_type`                      | USER-DEFINED enum (CLIENT, FABRICATOR, TESTER, MAH, etc.)       |
| Address                                | `organizations`   | `address`                                | Text field                                                      |
| Country                                | `organizations`   | `country`                                | Text field                                                      |
| DEL number                             | `organizations`   | `del_number`                             | Text field                                                      |
| Has DEL                                | `organizations`   | `has_del`                                | Boolean                                                         |
| NHP site licence                       | `organizations`   | `nhp_site_licence`                       | Text field                                                      |
| Has NHP site licence                   | `organizations`   | `has_nhp_site_licence`                   | Boolean                                                         |
| MDEL number                            | `organizations`   | `mdel_number`                            | Text field                                                      |
| Has MDEL                               | `organizations`   | `has_mdel`                               | Boolean                                                         |
| Dealers licence                        | `organizations`   | `dealers_licence`                        | Text field                                                      |
| Has dealers licence                    | `organizations`   | `has_dealers_licence`                    | Boolean                                                         |
| Is MRA                                 | `organizations`   | `is_mra`                                 | Boolean                                                         |
| Testing services - API                 | `organizations`   | `testing_service_api`                    | Boolean                                                         |
| Testing services - ID                  | `organizations`   | `testing_service_id`                     | Boolean                                                         |
| Testing services - Confirmatory        | `organizations`   | `testing_service_confirmatory`           | Boolean                                                         |
| Lot release blocked until confirmatory | `organizations`   | `lot_release_blocked_until_confirmatory` | Boolean                                                         |
| Lot release comments                   | `organizations`   | `lot_release_comments`                   | Text field                                                      |
| Sample retention annex                 | `organizations`   | `sample_retention_annex`                 | USER-DEFINED enum                                               |
| Sample retention comments              | `organizations`   | `sample_retention_comments`              | Text field                                                      |
| Special lab notes                      | `organizations`   | `special_lab_notes`                      | Text field                                                      |
| Notes                                  | `organizations`   | `notes`                                  | Text field                                                      |
| Is license available                   | `organizations`   | `is_license_available`                   | Boolean                                                         |
| Created timestamp                      | `organizations`   | `created_at`                             | Timestamp                                                       |
| Updated timestamp                      | `organizations`   | `updated_at`                             | Timestamp                                                       |
| Associated contacts                    | `entity_contacts` | `contact_id`                             | Where `entity_type = 'organization'` and `entity_id = <org_id>` |
| Contact details                        | `contacts`        | All columns                              | Via `entity_contacts.contact_id`                                |

**Related Tables:**

- `entity_contacts` (via `entity_id` where `entity_type = 'organization'`)
- `contacts` (via `entity_contacts.contact_id`)

---

### 3.2 Organization Activity Report

| Data Point                    | Database Table               | Column(s)                    | Notes                                                             |
| ----------------------------- | ---------------------------- | ---------------------------- | ----------------------------------------------------------------- |
| Organization name             | `organizations`              | `organization_name`          | Primary identifier                                                |
| Organization type             | `organizations`              | `organization_type`          | USER-DEFINED enum                                                 |
| Role in system                | `product_organization_roles` | `role_type`                  | USER-DEFINED enum (CLIENT, FABRICATOR, TESTER, etc.)              |
| Total shipments as customer   | `shipments`                  | COUNT(\*)                    | Where `customer` matches organization name or ID                  |
| Total shipments as fabricator | `shipments`                  | COUNT(\*)                    | Where `fabricator` matches organization name                      |
| Total products associated     | `product_organization_roles` | COUNT(DISTINCT `product_id`) | Where `organization_id = <org_id>`                                |
| Active vs inactive            | `organizations`              | `deleted_at`                 | NULL = active, NOT NULL = inactive                                |
| Last activity date            | `audit_logs`                 | MAX(`created_at`)            | Where `subject_type = 'organization'` and `subject_id = <org_id>` |
| Primary contact               | `entity_contacts`            | `contact_id`                 | Via `entity_contacts` where `is_primary = true` (if field exists) |

**Related Tables:**

- `shipments` (via text matching on `customer` or `fabricator` fields)
- `product_organization_roles` (via `organization_id`)
- `audit_logs` (via `subject_id` where `subject_type = 'organization'`)
- `entity_contacts` and `contacts` (for contact info)

---

### 3.3 Testing Laboratory Performance Report

| Data Point                | Database Table                 | Column(s)                    | Notes                                              |
| ------------------------- | ------------------------------ | ---------------------------- | -------------------------------------------------- |
| Testing organization name | `organizations`                | `organization_name`          | Where `organization_type = 'TESTER'`               |
| Total tests requested     | `product_testing_requirements` | COUNT(\*)                    | Where `testing_organization_id = <org_id>`         |
| Avg turnaround time       | Calculated                     | -                            | From shipment timeline (needs complex calculation) |
| Tests by type             | `product_testing_requirements` | `test_type`                  | GROUP BY `test_type`                               |
| Products tested           | `product_testing_requirements` | COUNT(DISTINCT `product_id`) | Where `testing_organization_id = <org_id>`         |
| Deviation reports         | `product_deviations`           | COUNT(\*)                    | May need to link via shipments/products            |
| Special notes             | `organizations`                | `special_lab_notes`          | Text field                                         |

**Related Tables:**

- `product_testing_requirements` (via `testing_organization_id`)
- `products` (via `product_testing_requirements.product_id`)
- `shipments` (for turnaround time calculation - complex)

---

## 4. Audit & Compliance Reports

### 4.1 System Audit Log Report

| Data Point               | Database Table | Column(s)                                                              | Notes                                                                                    |
| ------------------------ | -------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Timestamp                | `audit_logs`   | `created_at`                                                           | Timestamp                                                                                |
| Action type              | `audit_logs`   | `action`                                                               | USER-DEFINED enum (45+ values: ACCOUNT_CREATED, LOGIN_FAILED, ADMIN_ROLE_ASSIGNED, etc.) |
| Actor user email         | `users`        | `email`                                                                | Via `audit_logs.actor_user_id`                                                           |
| Actor role               | `users`        | `role`                                                                 | Via `audit_logs.actor_user_id`                                                           |
| Actor type               | `audit_logs`   | `actor_type`                                                           | USER-DEFINED enum (USER, ADMIN, SYSTEM)                                                  |
| Subject type             | `audit_logs`   | `subject_type`                                                         | Text field (user, shipment, product, organization, etc.)                                 |
| Subject ID               | `audit_logs`   | `subject_id`                                                           | Text field (UUID as string)                                                              |
| Outcome                  | `audit_logs`   | `outcome`                                                              | USER-DEFINED enum (SUCCESS, FAILURE)                                                     |
| IP address               | `audit_logs`   | `ip_address`                                                           | Text field                                                                               |
| User agent ID            | `audit_logs`   | `user_agent_id`                                                        | FK to `user_agents.id`                                                                   |
| User agent details       | `user_agents`  | `full_user_agent`, `parsed_user_agent`, `browser`, `os`, `device_type` | Via `audit_logs.user_agent_id`                                                           |
| Request ID               | `audit_logs`   | `request_id`                                                           | Text field                                                                               |
| Correlation ID           | `audit_logs`   | `correlation_id`                                                       | Text field                                                                               |
| Details (changed fields) | `audit_logs`   | `details`                                                              | JSONB field containing `changedFields` array                                             |
| Details (old/new values) | `audit_logs`   | `details`                                                              | JSONB field containing `changes` object                                                  |

**Related Tables:**

- `users` (via `audit_logs.actor_user_id`)
- `user_agents` (via `audit_logs.user_agent_id`)

---

### 4.2 User Activity Report

| Data Point                  | Database Table  | Column(s)         | Notes                                                           |
| --------------------------- | --------------- | ----------------- | --------------------------------------------------------------- |
| User email                  | `users`         | `email`           | Primary identifier                                              |
| User role                   | `users`         | `role`            | USER-DEFINED enum                                               |
| Total actions               | `audit_logs`    | COUNT(\*)         | Where `actor_user_id = <user_id>`                               |
| Actions by type             | `audit_logs`    | `action`          | GROUP BY `action`                                               |
| Last login                  | `audit_logs`    | MAX(`created_at`) | Where `action = 'LOGIN_SUCCESS'` or similar                     |
| Last activity               | `audit_logs`    | MAX(`created_at`) | Most recent audit log entry                                     |
| Failed login attempts       | `audit_logs`    | COUNT(\*)         | Where `action = 'LOGIN_FAILED'` and `actor_user_id = <user_id>` |
| MFA status                  | `users`         | (not in schema)   | May be in separate table or user profile                        |
| Device trust status         | `users`         | (not in schema)   | May be in `auth_devices` table                                  |
| Audit log entries authored  | `audit_logs`    | COUNT(\*)         | Where `actor_user_id = <user_id>`                               |
| Notifications sent/received | `notifications` | COUNT(\*)         | Where `user_id = <user_id>`                                     |

**Related Tables:**

- `audit_logs` (via `actor_user_id`)
- `notifications` (via `user_id`)

---

### 4.3 Security Events Report

| Data Point                   | Database Table | Column(s)    | Notes                                                           |
| ---------------------------- | -------------- | ------------ | --------------------------------------------------------------- |
| Failed login attempts        | `audit_logs`   | All columns  | Where `action = 'LOGIN_FAILED'`                                 |
| MFA failures                 | `audit_logs`   | All columns  | Where `action = 'MFA_FAILED'`                                   |
| Password reset failures      | `audit_logs`   | All columns  | Where `action = 'PASSWORD_RESET_FAILED'`                        |
| Device verification failures | `audit_logs`   | All columns  | Where `action = 'DEVICE_VERIFICATION_FAILED'`                   |
| Account activations          | `audit_logs`   | All columns  | Where `action = 'ACCOUNT_ACTIVATED'`                            |
| Account deactivations        | `audit_logs`   | All columns  | Where `action = 'ACCOUNT_DEACTIVATED'`                          |
| Admin role changes           | `audit_logs`   | All columns  | Where `action IN ('ADMIN_ROLE_ASSIGNED', 'ADMIN_ROLE_REVOKED')` |
| Admin password resets        | `audit_logs`   | All columns  | Where `action = 'ADMIN_USER_PASSWORD_RESET'`                    |
| Admin MFA disabled           | `audit_logs`   | All columns  | Where `action = 'ADMIN_USER_MFA_DISABLED'`                      |
| IP address                   | `audit_logs`   | `ip_address` | For tracking unusual IPs                                        |
| User agent                   | `user_agents`  | All columns  | Via `audit_logs.user_agent_id`                                  |
| Multiple failed attempts     | Calculated     | -            | GROUP BY `ip_address` and `actor_user_id`                       |

**Related Tables:**

- `audit_logs` (filtered by security-related actions)
- `user_agents` (via `audit_logs.user_agent_id`)
- `users` (via `audit_logs.actor_user_id`)

---

### 4.4 Data Change History Report

| Data Point           | Database Table | Column(s)                   | Notes                                               |
| -------------------- | -------------- | --------------------------- | --------------------------------------------------- |
| Entity type          | `audit_logs`   | `subject_type`              | Text field (shipment, product, organization, user)  |
| Entity ID            | `audit_logs`   | `subject_id`                | Text field (UUID as string)                         |
| Entity name          | Various        | -                           | Resolved from entity tables based on `subject_type` |
| Change timestamp     | `audit_logs`   | `created_at`                | Timestamp                                           |
| User who made change | `users`        | `email`, `role`             | Via `audit_logs.actor_user_id`                      |
| Fields changed       | `audit_logs`   | `details->>'changedFields'` | JSONB extraction                                    |
| Old/new values       | `audit_logs`   | `details->>'changes'`       | JSONB extraction                                    |
| Change reason        | `audit_logs`   | `details->>'reason'`        | JSONB extraction (if exists)                        |
| Digital signature    | `audit_logs`   | `details->>'signature'`     | JSONB extraction (if exists)                        |

**Related Tables:**

- `audit_logs` (filtered by actions containing 'CREATED', 'UPDATED', 'DELETED', 'CHANGED')
- `users` (via `audit_logs.actor_user_id`)
- Entity tables (for resolving entity names based on `subject_type` and `subject_id`)

---

## 5. Operational Reports

### 5.1 Notification Activity Report

| Data Point          | Database Table  | Column(s)             | Notes                                  |
| ------------------- | --------------- | --------------------- | -------------------------------------- |
| Notification type   | `notifications` | `type`                | Text field                             |
| Category            | `notifications` | `category`            | Text field                             |
| Priority            | `notifications` | `priority`            | Text field                             |
| Title               | `notifications` | `title`               | Text field                             |
| Message             | `notifications` | `message`             | Text field                             |
| User recipient      | `users`         | `email`               | Via `notifications.user_id`            |
| Delivery channels   | `notifications` | `metadata`            | JSONB field (may contain channel info) |
| Created timestamp   | `notifications` | `created_at`          | Timestamp                              |
| Read status         | `notifications` | `is_read`             | Boolean                                |
| Read timestamp      | `notifications` | `read_at`             | Timestamp                              |
| Related entity ID   | `notifications` | `related_entity_id`   | UUID                                   |
| Related entity type | `notifications` | `related_entity_type` | Text field                             |
| Expiration date     | `notifications` | `expires_at`          | Timestamp                              |
| Action taken        | `notifications` | `action_url`          | Text field (if clicked)                |
| Metadata            | `notifications` | `metadata`            | JSONB field                            |

**Related Tables:**

- `users` (via `notifications.user_id`)

---

### 5.2 Document Processing Performance Report

| Data Point          | Database Table       | Column(s)                   | Notes                                               |
| ------------------- | -------------------- | --------------------------- | --------------------------------------------------- |
| Document type       | `shipment_documents` | `type`                      | Text field                                          |
| Filename            | `shipment_documents` | `filename`                  | Text field                                          |
| Upload timestamp    | `shipment_documents` | `uploaded_at`               | Timestamp                                           |
| ML job ID           | `shipment_documents` | `ml_job_id`                 | Text field                                          |
| ML job status       | `shipment_documents` | `parse_status`              | Text field (Pending, Processing, Completed, Failed) |
| Parse status        | `shipment_documents` | `parse_status`              | Text field                                          |
| Confidence score    | `shipment_documents` | `confidence`                | Numeric field                                       |
| ML error messages   | `shipment_documents` | `ml_error_message`          | Text field                                          |
| Processing time     | Calculated           | -                           | `parsed_at - uploaded_at`                           |
| Validation errors   | `shipments`          | `validation_errors_count`   | Via `shipment_documents.shipment_id`                |
| Validation warnings | `shipments`          | `validation_warnings_count` | Via `shipment_documents.shipment_id`                |
| Parsed timestamp    | `shipment_documents` | `parsed_at`                 | Timestamp                                           |

**Related Tables:**

- `shipments` (via `shipment_documents.shipment_id`)

---

### 5.3 Confirmatory Testing Schedule Report

| Data Point            | Database Table                      | Column(s)               | Notes               |
| --------------------- | ----------------------------------- | ----------------------- | ------------------- |
| Product brand name    | `confirmatory_testing_schedules`    | `product_brand_name`    | Text field          |
| Product number        | `confirmatory_testing_schedules`    | `product_number`        | Text field          |
| DIN                   | `confirmatory_testing_schedules`    | `din`                   | Text field          |
| NPN                   | `confirmatory_testing_schedules`    | `npn`                   | Text field          |
| Fabricator            | `confirmatory_testing_schedules`    | `fabricator`            | Text field          |
| Size                  | `confirmatory_testing_schedules`    | `size`                  | Text field          |
| Dosage form           | `confirmatory_testing_schedules`    | `dosage_form`           | Text field          |
| Qty for full test     | `confirmatory_testing_schedules`    | `qty_for_full_test`     | Text field          |
| Schedule status       | `confirmatory_testing_schedules`    | `is_active`             | Boolean             |
| Disabled reason       | `confirmatory_testing_schedules`    | `disabled_reason`       | Text field          |
| Yearly test records   | `confirmatory_testing_yearly_tests` | All columns             | Via `schedule_id`   |
| Year                  | `confirmatory_testing_yearly_tests` | `year`                  | Integer             |
| Scheduled date        | `confirmatory_testing_yearly_tests` | `scheduled_date`        | Timestamp           |
| Testing status        | `confirmatory_testing_yearly_tests` | `testing_status`        | USER-DEFINED enum   |
| Testing complete date | `confirmatory_testing_yearly_tests` | `testing_complete_date` | Timestamp           |
| Lot number            | `confirmatory_testing_yearly_tests` | `lot_number`            | Text field          |
| Bulk lot number       | `confirmatory_testing_yearly_tests` | `bulk_lot_number`       | Text field          |
| Notes                 | `confirmatory_testing_yearly_tests` | `notes`                 | Text field          |
| Product ID            | `confirmatory_testing_schedules`    | `product_id`            | FK to `products.id` |
| Created by            | `confirmatory_testing_schedules`    | `created_by`            | Text field          |
| Last updated by       | `confirmatory_testing_schedules`    | `last_updated_by`       | Text field          |

**Related Tables:**

- `confirmatory_testing_yearly_tests` (via `schedule_id`)
- `products` (via `confirmatory_testing_schedules.product_id`)
- `audit_logs` (for audit trail - filter by `subject_type = 'yearly_test_record'`)

---

### 5.4 System Usage Dashboard

| Data Point                   | Database Table       | Column(s)        | Notes                                                                           |
| ---------------------------- | -------------------- | ---------------- | ------------------------------------------------------------------------------- |
| Total users by role          | `users`              | `role`           | GROUP BY `role`                                                                 |
| Total users by status        | `users`              | `status`         | GROUP BY `status`                                                               |
| Total shipments by status    | `shipments`          | `project_status` | GROUP BY `project_status`                                                       |
| Total shipments by month     | `shipments`          | `created_at`     | GROUP BY DATE_TRUNC('month', `created_at`)                                      |
| Total products               | `products`           | COUNT(\*)        | Excluding deleted                                                               |
| Total organizations          | `organizations`      | COUNT(\*)        | Excluding deleted                                                               |
| Documents processed by type  | `shipment_documents` | `type`           | GROUP BY `type`                                                                 |
| Documents processed by month | `shipment_documents` | `uploaded_at`    | GROUP BY DATE_TRUNC('month', `uploaded_at`)                                     |
| Audit log entries by day     | `audit_logs`         | `created_at`     | GROUP BY DATE(`created_at`)                                                     |
| Avg shipment cycle time      | Calculated           | -                | From `shipments.receiving_date` to `quality_reviews.updated_at`                 |
| Active users (last 7 days)   | `audit_logs`         | `created_at`     | COUNT(DISTINCT `actor_user_id`) WHERE `created_at > NOW() - INTERVAL '7 days'`  |
| Active users (last 30 days)  | `audit_logs`         | `created_at`     | COUNT(DISTINCT `actor_user_id`) WHERE `created_at > NOW() - INTERVAL '30 days'` |
| Storage usage                | `shipment_documents` | `storage_uri`    | Count and sum of document sizes (if available)                                  |

**Related Tables:**

- Multiple tables aggregated for dashboard metrics

---

## 6. Client-Facing Reports

### 6.1 Client Information Record (CIR) Report

| Data Point                           | Database Table                                    | Column(s)                              | Notes                                                                  |
| ------------------------------------ | ------------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------- |
| Document number                      | `client_information_records`                      | `document_number`                      | Text field                                                             |
| As-of date                           | `client_information_records`                      | `as_of_date`                           | Date field                                                             |
| Client name                          | `client_information_records`                      | `client_name`                          | Text field                                                             |
| Client address                       | `client_information_records`                      | `client_address`                       | Text field                                                             |
| Client website                       | `client_information_records`                      | `client_website`                       | Text field                                                             |
| Services provided by QC              | `client_information_records`                      | `services_provided_by_qc`              | USER-DEFINED enum                                                      |
| General overview notes               | `client_information_records`                      | `general_overview_notes`               | Text field                                                             |
| Document control to client           | `client_information_records`                      | `document_control_to_client`           | USER-DEFINED enum                                                      |
| Document control contact             | `contacts`                                        | All columns                            | Via `client_information_records.document_control_to_client_contact_id` |
| SOP training delivery electronically | `client_information_records`                      | `sop_training_delivery_electronically` | Boolean                                                                |
| SOP training delivery onsite         | `client_information_records`                      | `sop_training_delivery_onsite`         | Boolean                                                                |
| SOP training arranged by             | `client_information_records`                      | `sop_training_arranged_by`             | Text field                                                             |
| Licensable activities                | `client_information_record_licensable_activities` | All columns                            | Via `client_information_record_id`                                     |
| Product list                         | `client_information_record_products`              | `product_id`                           | Via `client_information_record_id`                                     |
| Product details                      | `products`                                        | All columns                            | Via `client_information_record_products.product_id`                    |
| Storage information                  | `client_information_record_product_storage`       | All columns                            | Via `client_information_record_id`                                     |
| Document approvals                   | `client_information_record_document_approvals`    | All columns                            | Via `client_information_record_id`                                     |
| Approval signed by                   | `client_information_record_document_approvals`    | `signed_by`                            | Text field                                                             |
| Signer name                          | `client_information_record_document_approvals`    | `signer_name`                          | Text field                                                             |
| Signing reason                       | `client_information_record_document_approvals`    | `signing_reason`                       | Text field                                                             |
| Signing time                         | `client_information_record_document_approvals`    | `signing_time`                         | Timestamp                                                              |
| Signature hash                       | `client_information_record_document_approvals`    | `signature_hash`                       | Text field                                                             |
| Licensable activities                | `client_information_record_licensable_activities` | `activity_type`, `is_selected`         | Via `client_information_record_id`                                     |
| Organizations                        | `client_information_record_organizations`         | `organization_id`                      | Via `client_information_record_id`                                     |
| Organization details                 | `organizations`                                   | All columns                            | Via `client_information_record_organizations.organization_id`          |

**Related Tables:**

- `contacts` (via `document_control_to_client_contact_id`)
- `client_information_record_licensable_activities` (via `client_information_record_id`)
- `client_information_record_products` (via `client_information_record_id`)
- `products` (via `client_information_record_products.product_id`)
- `client_information_record_product_storage` (via `client_information_record_id`)
- `client_information_record_organizations` (via `client_information_record_id`)
- `organizations` (via `client_information_record_organizations.organization_id`)

---

### 6.2 Sample Request Form Report

| Data Point                   | Database Table                 | Column(s)                 | Notes                                                      |
| ---------------------------- | ------------------------------ | ------------------------- | ---------------------------------------------------------- |
| Shipment reference           | `shipments`                    | `shipment_ref`            | Text field                                                 |
| Receiving date               | `shipments`                    | `receiving_date`          | Date field                                                 |
| Receiving number             | `shipments`                    | `receiving_number`        | Text field                                                 |
| Product details              | `shipments`                    | `product_name_and_size`   | Text field                                                 |
| Product ID                   | `shipments`                    | `product_id`              | FK to `products.id`                                        |
| Product full details         | `products`                     | All columns               | Via `shipments.product_id`                                 |
| Customer information         | `shipments`                    | `customer`                | Text field                                                 |
| Sample requirements          | `product_sample_requirements`  | All columns               | Via `product_id`                                           |
| Quantity for testing         | `product_sample_requirements`  | `qty_for_testing`         | Text field                                                 |
| Quantity for ID testing      | `product_sample_requirements`  | `qty_for_id_testing`      | Text field                                                 |
| Quantity for retains         | `product_sample_requirements`  | `qty_for_retains`         | Text field                                                 |
| Testing organization         | `product_testing_requirements` | `testing_organization_id` | FK to `organizations.id`                                   |
| Testing organization details | `organizations`                | All columns               | Via `product_testing_requirements.testing_organization_id` |
| Requested by                 | `shipments`                    | `assignee_name`           | Text field                                                 |
| Approved by                  | `quality_reviews`              | (not in schema)           | May be in separate approval table                          |

**Related Tables:**

- `products` (via `shipments.product_id`)
- `product_sample_requirements` (via `product_id`)
- `product_testing_requirements` (via `product_id`)
- `organizations` (via `product_testing_requirements.testing_organization_id`)

---

### 6.3 Test Request Form Report

| Data Point             | Database Table                 | Column(s)                   | Notes                                                        |
| ---------------------- | ------------------------------ | --------------------------- | ------------------------------------------------------------ |
| Product information    | `products`                     | `product_name`, `din`, etc. | Primary source                                               |
| Batch number           | `batch_records`                | `batch_number`              | Via product                                                  |
| Testing type           | `product_testing_requirements` | `test_type`                 | Text field                                                   |
| Testing laboratory     | `organizations`                | All columns                 | Via `product_testing_requirements.testing_organization_id`   |
| All testing labs       | `product_organization_roles`   | `organization_id`           | Where `role_type = 'TESTER'` and `product_id = <product_id>` |
| Testing requirements   | `product_testing_requirements` | All columns                 | Via `product_id`                                             |
| Specifications         | `specifications`               | All columns                 | Via `product_id`                                             |
| Sample information     | `product_sample_requirements`  | All columns                 | Via `product_id`                                             |
| Requested by           | `shipments`                    | `assignee_name`             | Text field                                                   |
| Request date           | `shipments`                    | `created_at`                | Timestamp                                                    |
| Template configuration | `pdf_templates`                | All columns                 | Via `customer_id`                                            |
| Template type          | `pdf_templates`                | `template_type`             | Text field                                                   |
| Template name          | `pdf_templates`                | `template_name`             | Text field                                                   |
| HTML template path     | `pdf_templates`                | `html_template_path`        | Text field                                                   |
| Config path            | `pdf_templates`                | `config_path`               | Text field                                                   |
| Template version       | `pdf_templates`                | `version`                   | Text field                                                   |
| Is active              | `pdf_templates`                | `is_active`                 | Boolean                                                      |
| Template description   | `pdf_templates`                | `description`               | Text field                                                   |

**Related Tables:**

- `products` (primary source)
- `batch_records` (via `product_id`)
- `product_testing_requirements` (via `product_id`)
- `product_organization_roles` (via `product_id` where `role_type = 'TESTER'`)
- `organizations` (via `product_organization_roles.organization_id` or `product_testing_requirements.testing_organization_id`)
- `specifications` (via `product_id`)
- `product_sample_requirements` (via `product_id`)

---

## Summary of Key Database Tables

### Core Entity Tables

- `shipments` - Central table for shipment data
- `products` - Product master data
- `organizations` - Organization directory
- `users` - User accounts and authentication
- `audit_logs` - Complete audit trail
- `notifications` - User notifications

### Relationship Tables

- `shipment_assignees` - Links users to shipments
- `shipment_documents` - Documents attached to shipments
- `product_organization_roles` - Links products to organizations with roles
- `product_sample_requirements` - Sample requirements per product
- `product_testing_requirements` - Testing requirements per product
- `entity_contacts` - Links contacts to entities (organizations, etc.)
- `client_information_record_products` - Links products to CIRs
- `client_information_record_organizations` - Links organizations to CIRs

### Supporting Tables

- `quality_reviews` - Disposition records (review flags and testing requirements)
- `final_dispositions` - Final disposition outcomes (status, quantities, comments)
- `product_deviations` - Product deviation tracking
- `confirmatory_testing_schedules` - Annual testing schedules
- `confirmatory_testing_yearly_tests` - Yearly test records
- `specifications` - Product specifications
- `packaging_components` - Packaging component details
- `batch_records` - Batch/lot records
- `user_agents` - User agent/browser tracking
- `contacts` - Contact information
- `shipment_checklist_items` - Document checklist items
- `client_information_records` - CIR master records
- `client_information_record_document_approvals` - CIR approval signatures
- `client_information_record_licensable_activities` - CIR licensable activities
- `pdf_templates` - PDF template configurations for customer-specific forms

### JSONB Fields (Require Special Handling)

- `shipments.document_provisions` - Document requirement flags and document IDs
- `audit_logs.details` - Change tracking with `changedFields` and `changes` objects
- `notifications.metadata` - Additional notification data

---

## Data Flow Examples

### Example 1: Shipment Status Dashboard Data Flow

```
shipments (main table)
├── product_id → products (for product details)
├── document_provisions (JSONB) → determines required docs
├── shipment_assignees → users (for assignee details)
└── shipment_documents → documents attached
    └── shipment_checklist_items → document acceptance status
```

**Query Pattern:**

```sql
SELECT
    s.*,
    p.product_name,
    p.din,
    p.npn,
    u.email as assignee_email,
    COUNT(sd.id) as document_count
FROM shipments s
LEFT JOIN products p ON s.product_id = p.id
LEFT JOIN shipment_assignees sa ON s.id = sa.shipment_id
LEFT JOIN users u ON sa.user_id = u.id
LEFT JOIN shipment_documents sd ON s.id = sd.shipment_id
WHERE s.deleted_at IS NULL
GROUP BY s.id, p.id, u.id
```

### Example 2: Product Testing Requirements Data Flow

```
products (main table)
├── product_organization_roles (where role_type = 'TESTER')
│   └── organization_id → organizations (testing labs)
├── product_sample_requirements
│   └── qty_for_testing, qty_for_retains, etc.
├── product_testing_requirements
│   └── testing_organization_id → organizations
├── specifications
└── packaging_components
```

**Query Pattern:**

```sql
SELECT
    p.*,
    por.organization_id as tester_org_id,
    o.organization_name as tester_name,
    psr.qty_for_testing,
    ptr.test_type,
    ptr.is_required
FROM products p
LEFT JOIN product_organization_roles por
    ON p.id = por.product_id
    AND por.role_type = 'TESTER'
LEFT JOIN organizations o ON por.organization_id = o.id
LEFT JOIN product_sample_requirements psr ON p.id = psr.product_id
LEFT JOIN product_testing_requirements ptr ON p.id = ptr.product_id
WHERE p.deleted_at IS NULL
```

### Example 3: Audit Trail Data Flow

```
audit_logs (main table)
├── actor_user_id → users (actor details)
├── user_agent_id → user_agents (device/browser info)
└── details (JSONB)
    ├── changedFields (array)
    └── changes (object with old/new values)
```

**Query Pattern:**

```sql
SELECT
    al.*,
    u.email as actor_email,
    u.role as actor_role,
    ua.parsed_user_agent,
    ua.browser,
    ua.os,
    al.details->>'changedFields' as changed_fields,
    al.details->>'changes' as field_changes
FROM audit_logs al
LEFT JOIN users u ON al.actor_user_id = u.id
LEFT JOIN user_agents ua ON al.user_agent_id = ua.id
WHERE al.subject_type = 'shipment'
    AND al.subject_id = '<shipment_id>'
ORDER BY al.created_at DESC
```

### Example 4: Disposition Record Data Flow

```
shipments
└── quality_reviews (1:1 relationship via shipment_id)
    ├── All boolean flags (is_fab_coa_acceptable, etc.)
    └── final_dispositions (1:1 relationship via shipment_id)
        └── status, qty_value, qty_unit, comments_raw, etc.
```

**Query Pattern:**

```sql
SELECT
    s.shipment_ref,
    s.customer,
    qr.*,
    fd.status as final_status,
    fd.qty_value,
    fd.qty_unit,
    fd.comments_raw as final_comments
FROM shipments s
LEFT JOIN quality_reviews qr ON s.id = qr.shipment_id
LEFT JOIN final_dispositions fd ON s.id = fd.shipment_id
WHERE s.id = '<shipment_id>'
```

---

## Notes on Data Relationships

1. **Shipment to Product**: Direct FK via `shipments.product_id`
2. **Shipment to Organization**: Text matching on `customer` or `fabricator` fields (denormalized)
3. **Product to Organization**: Via `product_organization_roles` with `role_type` enum
4. **Audit Logs**: Links to any entity via `subject_type` (text) and `subject_id` (text UUID)
5. **Document Provision**: Stored as JSONB in `shipments.document_provisions` with status flags and document IDs
6. **Contacts**: Generic relationship via `entity_contacts` with `entity_type` and `entity_id`

---

## Frontend Implementation Notes

When building the frontend components, ensure:

1. **API Calls**: The frontend should call backend endpoints that handle the complex joins and JSONB parsing
2. **Data Transformation**: The backend should return normalized data structures, not raw database rows
3. **Filtering**: Complex filters (date ranges, multi-select) should be handled server-side
4. **Pagination**: Large result sets should be paginated at the database level
5. **Caching**: Consider caching frequently accessed reports (5-minute TTL as per plan)
