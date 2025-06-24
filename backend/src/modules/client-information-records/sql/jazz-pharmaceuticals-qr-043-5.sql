-- Jazz Pharmaceuticals Canada Client Information Record QR-043-5
-- SQL Import based on the example CIR document
-- This script recreates the exact data from the QR-043-5 document

BEGIN;

-- =============================================================================
-- 1. CLIENT INFORMATION RECORD (Main record)
-- =============================================================================
INSERT INTO client_information_records (
    id, document_number, client_name, client_address, client_website, as_of_date,
    services_provided_by_qc, general_overview_notes, quality_manual_ref, brand_manager,
    document_control_to_client, document_delivery_method, document_control_contact_email,
    training_delivery_method, training_arranged_by, created_at, updated_at
) VALUES (
    '550e8400-e29b-41d4-a716-446655440099',
    'QR-043-5',
    'Jazz Pharmaceuticals Canada Inc.',
    '602-4080 Confederation Parkway, Mississauga, ON L5B 0G1',
    'www.jazzpharma.com/about/global-footprint/canada/',
    '2025-03-26',
    'Quality Control Officer (QCO) services',
    'SAP, Q&Cs SOPs & systems are used for dispositions, annual activities, and variable activities related to Jazz Canada products.',
    'N/A',
    'N/A',
    false,
    'eCopy',
    'N/A',
    'Electronically',
    'QCO',
    NOW(),
    NOW()
);

-- =============================================================================
-- 2. CONTACTS
-- =============================================================================
INSERT INTO contacts (id, full_name, position_title, email, phone, created_at, updated_at) VALUES
('100e8400-e29b-41d4-a716-446655449901', 'Laurel Christmann', 'Director, Quality and Regulatory (Canada)', 'laurel.christmann@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449902', 'Duncan Ferguson', 'Interim General Manager (Canada)', 'TBD', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449903', 'Steve Stuart', 'Senior Director, In-Market Affiliate Quality', 'steve.stuart@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449904', 'Tharshini Jeyasothi', 'Account Service Representative (Lynden)', 'tjey@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449905', 'Jaskaran Kaur', 'Account Service Representative (Lynden)', 'jaskaran@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449906', 'Ben Houghton', 'Director Global RA QMC', 'Ben.Houghton@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449907', 'Andrew Sweet', 'Director Regulatory Affairs & QA', 'asweet@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449908', 'Robbie Prest', 'Director Regulatory Affairs & QA', 'rprest@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449909', 'Thusy Jeyapirathap', 'Senior QA Coordinator', 'thusyk@Lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449910', 'Nigel Brooke', 'Director of Operations', 'nbrooke@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449911', 'Elisa Monetti', 'Gentium Sr. QA Compliance Specialist', 'Elisa.Monetti@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449912', 'Pierfrancesco Nannipieri', 'Gentium QA', 'Pierfrancesco.Nannipieri@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449913', 'Dino Muravec', 'Sr. QA Manager, Commercial Operations', 'Dino.Muravec@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449914', 'Fosi Palaamo', 'Senior QA Analyst', 'fosi.palaamo@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449915', 'Paul Murtagh', 'Associate Director QA (QP)', 'Paul.Murtagh@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449916', 'Danielle Mulqueen', 'Sr. Manager QA', 'Danielle.Mulqueen@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449917', 'James Parker', 'Associate Director QA', 'james.parker@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449918', 'Sara Long', 'QA Manager QP', 'Sarah.Long@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449919', 'Maria Mayordomo', 'Manager, QC, Commercial QA', 'maria.mayordomo@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449920', 'Mary McKeon', 'Manager, QC, Commercial QA', 'mary.mckeon@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449921', 'Enda Noone', 'Director Quality External Manufacturing', 'enda.noone@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449922', 'Suhas Godkhindi', 'Transportation Manager', 'suhas@Lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449923', 'Hélène Rousseau', 'Client Partnering Manager', 'helene@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449924', 'Chris Oles', 'Director of Business Relations', 'chris@lynden.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449925', 'Derry OFarrell', 'Client Logistics', 'Derry.OFarrell@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449926', 'Gavin Lynch', 'Client Logistics', 'Gavin.Lynch@jazzpharma.com', NULL, NOW(), NOW()),
('100e8400-e29b-41d4-a716-446655449927', 'Allison Westlake', 'Director Quality Services', 'awestlake@qualityandcompliance.com', NULL, NOW(), NOW());

-- =============================================================================
-- 3. ORGANIZATIONS
-- =============================================================================
INSERT INTO organizations (id, organization_name, address, organization_type, del_number, nhp_site_licence, mdel_number, dealers_licence, notes, created_at, updated_at) VALUES
('200e8400-e29b-41d4-a716-446655449901', 'Jazz Pharmaceuticals Canada Inc.', '602-4080 Confederation Parkway, Mississauga, ON L5B 0G1', 'IMPORTER', '3-002453-B', 'NHP Site Licence', NULL, NULL, 'Canadian importer', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449902', 'Jazz Pharmaceuticals Ireland Limited', '5th Floor, Waterloo Exchange, Waterloo Rd., Dublin, Ireland', 'MAH', NULL, NULL, NULL, NULL, 'Marketing Authorization Holder', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449903', 'Lynden International Logistics Co.', '10 Corrine Ct., Vaughan, ON L4K 4T7', 'THIRD_PARTY_LOGISTICS', '3-DEL', 'NHP Site Licence', 'MDEL', 'Dealers License', 'On Jazz Canadas DEL warehouse annex', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449904', 'PATHEON ITALIA S.p.A.', '2 TRAV. SX VIA MOROLENSE 5, 03013 FERENTINO (FR), Italy', 'WHOLESALER', NULL, NULL, 'MDEL', NULL, 'Fabricator for Defitelio', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449905', 'Baxter Oncology GmbH', 'Kantstrasse 2, 33790 Halle/Westfalen Germany', 'WHOLESALER', NULL, NULL, 'MDEL', NULL, 'Primary Packager for Zepzelca', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449906', 'Anderson Brecon Inc.', '1635 New Milford School Road, Rockford, Illinois, USA 61109', 'WHOLESALER', NULL, NULL, 'MDEL', NULL, 'Secondary Packager/Labeler', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449907', 'Patheon Manufacturing Services, LLC', '5900 Martin Luther King Jr. Highway, Greenville, NC 27834 USA', 'WHOLESALER', NULL, NULL, 'MDEL', NULL, 'Fabricator for Rylaze', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449908', 'Pharma Mar SAU', 'Avda. De los Reyes 1, Polígono Industrial La Mina, 28770 Colmenar Viejo, Madrid, Spain', 'WHOLESALER', NULL, NULL, 'Controlled Drug & Narcotic Licence', 'Precursor', 'Tester for Zepzelca', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449909', 'Solvias AG', 'Römerpark 2 Kaiseraugst 4303 Switzerland', 'WHOLESALER', NULL, NULL, 'Controlled Drug & Narcotic Licence', 'Precursor', 'Testing service for Rylaze', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449910', 'Gentium S.r.L', 'Piazza XX Settembre, 2, Villa Guardia, 22079, Italy', 'WHOLESALER', NULL, NULL, 'Controlled Drug & Narcotic Licence', 'Precursor', 'Testing service for Defitelio', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449911', 'Eurofins Biolab SRL', 'Via B. Buozzi, 2 Vimodrone (MI), 20055, Italy', 'WHOLESALER', NULL, NULL, 'Controlled Drug & Narcotic Licence', 'Precursor', 'Testing service', NOW(), NOW()),
('200e8400-e29b-41d4-a716-446655449912', 'AGC Biologics', 'Vandtaarnsvej 83b, Soeborg, Copenhagen, DK-2860, Denmark', 'WHOLESALER', NULL, NULL, 'Controlled Drug & Narcotic Licence', 'Precursor', 'Testing service', NOW(), NOW());

-- =============================================================================
-- 4. SITES
-- =============================================================================
INSERT INTO sites (id, site_name, address, country, has_del, has_nhp_site_licence, has_mdel, is_mra, notes, created_at, updated_at) VALUES
('300e8400-e29b-41d4-a716-446655449901', 'PATHEON ITALIA S.p.A.', '2 TRAV. SX VIA MOROLENSE 5, 03013 FERENTINO (FR), Italy', 'Italy', false, false, true, true, 'MRA site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449902', 'Baxter Oncology GmbH', 'Kantstrasse 2, 33790 Halle/Westfalen Germany', 'Germany', false, false, true, true, 'MRA site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449903', 'Anderson Brecon Inc.', '1635 New Milford School Road, Rockford, Illinois, USA 61109', 'USA', false, false, true, false, 'Non-MRA site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449904', 'Patheon Manufacturing Services, LLC', '5900 Martin Luther King Jr. Highway, Greenville, NC 27834 USA', 'USA', false, false, true, false, 'Non-MRA site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449905', 'Lynden Warehouse', '10 Corrine Ct., Vaughan, ON L4K 4T7', 'Canada', true, true, true, false, 'On Jazz Canadas DEL warehouse annex', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449906', 'Pharma Mar SAU', 'Avda. De los Reyes 1, Polígono Industrial La Mina, 28770 Colmenar Viejo, Madrid, Spain', 'Spain', false, false, true, false, 'Testing site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449907', 'Solvias AG', 'Römerpark 2 Kaiseraugst 4303 Switzerland', 'Switzerland', false, false, true, false, 'Testing site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449908', 'Gentium S.r.L', 'Piazza XX Settembre, 2, Villa Guardia, 22079, Italy', 'Italy', false, false, true, false, 'Testing site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449909', 'Eurofins Biolab SRL', 'Via B. Buozzi, 2 Vimodrone (MI), 20055, Italy', 'Italy', false, false, true, false, 'Testing site', NOW(), NOW()),
('300e8400-e29b-41d4-a716-446655449910', 'AGC Biologics', 'Vandtaarnsvej 83b, Soeborg, Copenhagen, DK-2860, Denmark', 'Denmark', false, false, true, false, 'Testing site', NOW(), NOW());

-- =============================================================================
-- 5. PRODUCTS
-- =============================================================================
INSERT INTO products (id, product_name, alternate_name, mah_organization_id, discontinuation_notes, approval_launch_notes, created_at, updated_at) VALUES
('400e8400-e29b-41d4-a716-446655449901', 'Defitelio', NULL, '200e8400-e29b-41d4-a716-446655449902', NULL, 'Health Canada approval and launch details', NOW(), NOW()),
('400e8400-e29b-41d4-a716-446655449902', 'Vyxeos', NULL, '200e8400-e29b-41d4-a716-446655449902', NULL, 'Health Canada approval on 30Apr2021 & launched in June 2021', NOW(), NOW()),
('400e8400-e29b-41d4-a716-446655449903', 'Zepzelca', NULL, '200e8400-e29b-41d4-a716-446655449902', NULL, 'Health Canada approval on 29Sep2021 & launched in Nov 2021', NOW(), NOW()),
('400e8400-e29b-41d4-a716-446655449904', 'Rylaze', 'JZP-458', '200e8400-e29b-41d4-a716-446655449902', NULL, 'Health Canada approval on 02 Sep 2022 & launched in Feb 2023', NOW(), NOW());

-- =============================================================================
-- 6. PRODUCT-SITE ROLES
-- =============================================================================
INSERT INTO product_site_roles (id, product_id, site_id, role_type, is_primary_site_for_role, notes, created_at, updated_at) VALUES
('500e8400-e29b-41d4-a716-446655449901', '400e8400-e29b-41d4-a716-446655449901', '300e8400-e29b-41d4-a716-446655449901', 'FABRICATOR', true, 'Defitelio fabricator', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449902', '400e8400-e29b-41d4-a716-446655449902', '300e8400-e29b-41d4-a716-446655449902', 'FABRICATOR', true, 'Vyxeos fabricator', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449903', '400e8400-e29b-41d4-a716-446655449903', '300e8400-e29b-41d4-a716-446655449902', 'PRIMARY_PACKAGER', true, 'Zepzelca primary packager', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449904', '400e8400-e29b-41d4-a716-446655449904', '300e8400-e29b-41d4-a716-446655449904', 'FABRICATOR', true, 'Rylaze fabricator', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449905', '400e8400-e29b-41d4-a716-446655449901', '300e8400-e29b-41d4-a716-446655449902', 'SECONDARY_PACKAGER', false, 'Defitelio secondary packager', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449906', '400e8400-e29b-41d4-a716-446655449902', '300e8400-e29b-41d4-a716-446655449903', 'SECONDARY_PACKAGER', false, 'Vyxeos secondary packager', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449907', '400e8400-e29b-41d4-a716-446655449903', '300e8400-e29b-41d4-a716-446655449903', 'SECONDARY_PACKAGER', false, 'Zepzelca secondary packager', NOW(), NOW()),
('500e8400-e29b-41d4-a716-446655449908', '400e8400-e29b-41d4-a716-446655449904', '300e8400-e29b-41d4-a716-446655449903', 'SECONDARY_PACKAGER', false, 'Rylaze secondary packager', NOW(), NOW());

-- =============================================================================
-- 7. CLIENT RECORD - PRODUCT ASSOCIATIONS
-- =============================================================================
INSERT INTO client_information_record_products (client_information_record_id, product_id) VALUES
('550e8400-e29b-41d4-a716-446655440099', '400e8400-e29b-41d4-a716-446655449901'),
('550e8400-e29b-41d4-a716-446655440099', '400e8400-e29b-41d4-a716-446655449902'),
('550e8400-e29b-41d4-a716-446655440099', '400e8400-e29b-41d4-a716-446655449903'),
('550e8400-e29b-41d4-a716-446655440099', '400e8400-e29b-41d4-a716-446655449904');

-- =============================================================================
-- 8. CLIENT RECORD - ORGANIZATION ASSOCIATIONS
-- =============================================================================
INSERT INTO client_information_record_organizations (client_information_record_id, organization_id) VALUES
('550e8400-e29b-41d4-a716-446655440099', '200e8400-e29b-41d4-a716-446655449901'),
('550e8400-e29b-41d4-a716-446655440099', '200e8400-e29b-41d4-a716-446655449902'),
('550e8400-e29b-41d4-a716-446655440099', '200e8400-e29b-41d4-a716-446655449903');

-- =============================================================================
-- 9. LICENSABLE ACTIVITIES
-- =============================================================================
INSERT INTO client_information_record_licensable_activities (id, client_information_record_id, activity_type, is_selected, product_storage_detail, created_at, updated_at) VALUES
('600e8400-e29b-41d4-a716-446655449901', '550e8400-e29b-41d4-a716-446655440099', 'IMPORTER', true, '3PL warehouse', NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449902', '550e8400-e29b-41d4-a716-446655440099', 'OTC_DRUG', false, NULL, NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449903', '550e8400-e29b-41d4-a716-446655440099', 'NON_PRESCRIPTION_DRUGS_NOT_SUBJECT_TO_TESTING', false, NULL, NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449904', '550e8400-e29b-41d4-a716-446655440099', 'PRESCRIPTION_DRUG', true, 'Own warehouse', NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449905', '550e8400-e29b-41d4-a716-446655440099', 'ETHICAL_DRUG', false, NULL, NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449906', '550e8400-e29b-41d4-a716-446655440099', 'SCHEDULE_C_RADIOPHARMACEUTICAL', false, NULL, NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449907', '550e8400-e29b-41d4-a716-446655440099', 'SCHEDULE_D_BIOLOGIC_VACCINE', true, NULL, NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449908', '550e8400-e29b-41d4-a716-446655440099', 'DISINFECTANT_DRUG', false, NULL, NOW(), NOW()),
('600e8400-e29b-41d4-a716-446655449909', '550e8400-e29b-41d4-a716-446655440099', 'SPECIAL_ACCESS_PROGRAM', true, NULL, NOW(), NOW());

-- =============================================================================
-- 10. ENTITY CONTACTS
-- =============================================================================
INSERT INTO entity_contacts (id, contact_id, entity_id, entity_type, role_description, context, created_at, updated_at) VALUES
('700e8400-e29b-41d4-a716-446655449901', '100e8400-e29b-41d4-a716-446655449901', '550e8400-e29b-41d4-a716-446655440099', 'CLIENT_RECORD', 'Main Contact', 'Customer Update', NOW(), NOW()),
('700e8400-e29b-41d4-a716-446655449902', '100e8400-e29b-41d4-a716-446655449902', '550e8400-e29b-41d4-a716-446655440099', 'CLIENT_RECORD', 'Customer Update', 'Customer Update', NOW(), NOW()),
('700e8400-e29b-41d4-a716-446655449903', '100e8400-e29b-41d4-a716-446655449903', '550e8400-e29b-41d4-a716-446655440099', 'CLIENT_RECORD', 'Customer Service', 'Customer Update', NOW(), NOW()),
('700e8400-e29b-41d4-a716-446655449904', '100e8400-e29b-41d4-a716-446655449004', '550e8400-e29b-41d4-a716-446655440099', 'CLIENT_RECORD', 'Customer Service', 'Customer Update', NOW(), NOW()),
('700e8400-e29b-41d4-a716-446655449905', '100e8400-e29b-41d4-a716-446655449005', '550e8400-e29b-41d4-a716-446655440099', 'CLIENT_RECORD', 'Customer Service', 'Customer Update', NOW(), NOW());

-- =============================================================================
-- 11. WAREHOUSE DETAILS
-- =============================================================================
INSERT INTO warehouse_details (
    id, client_information_record_id, warehouse_name, warehouse_address, storage_type,
    has_security, has_cctv, client_importer_del_annex, has_own_qms, uses_qnc_qms,
    temp_monitoring_vendor, temp_monitoring_report_frequency, temp_monitoring_automated_alerts,
    temp_monitoring_client_downloads, temp_monitoring_self_inspection,
    sanitation_performed_by, sanitation_self_inspection_freq,
    pest_control_vendor, pest_control_self_inspection_freq,
    notes, created_at, updated_at
) VALUES (
    '800e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    'Lynden International Logistics Co.',
    '10 Corrine Ct., Vaughan, ON L4K 4T7',
    'THIRD_PARTY_WAREHOUSE',
    true, true, true, true, false,
    'Amphenol Advanced Sensors',
    'Annually',
    true, false, true,
    'N/A',
    'Annually',
    'Orkin',
    'Weekly',
    'Lynden provides a short-dated report on a monthly basis to Jazz Canada.',
    NOW(), NOW()
);

-- =============================================================================
-- 12. WAREHOUSE PRODUCT MANAGEMENT
-- =============================================================================
INSERT INTO warehouse_product_management (
    id, warehouse_id, status_control_primary, wms_system_name, placard_control_ref,
    new_product_setup_process, storage_ambient15_30_c, storage_ambient15_25_c,
    storage_cold_chain2_8_c, storage_aerosol_cage, storage_controlled_drug_cage,
    storage_other_desc, product_tracking_unit, wms_screenshot_on_receipt,
    wms_screenshot_on_disposition, has_quarantine_area, has_cold_storage,
    has_humidity_control, inventory_on_zen_qms, notes, created_at, updated_at
) VALUES (
    '900e8400-e29b-41d4-a716-446655449901',
    '800e8400-e29b-41d4-a716-446655449901',
    'System (electronic WMS)',
    'Robocom (customized)',
    'W3-02',
    'Managed by Lynden Team.',
    true, true, true, false, false,
    '_EA (each)',
    'Other',
    true, true, true, true, true, true,
    'System printouts provided.',
    NOW(), NOW()
);

-- =============================================================================
-- 13. HC LOT RELEASE CONFIG
-- =============================================================================
INSERT INTO hc_lot_release_configs (
    id, client_information_record_id, product_id, submitted_by, submission_email_to,
    can_override_lot_release, product_can_ship, days_lot_not_shippable,
    notes_for_disposition, notes, created_at, updated_at
) VALUES 
('a00e8400-e29b-41d4-a716-446655449901', '550e8400-e29b-41d4-a716-446655440099', '400e8400-e29b-41d4-a716-446655449902', 'Q&C', 'cerb.lot_release-liberation_des_lots@hc-sc.gc.ca', true, true, NULL, 'N/A', 'Q&C submits Defitelio documents that are supplied by Gentium QA', NOW(), NOW());

-- =============================================================================
-- 14. DISPOSITION PROCESS CONFIG
-- =============================================================================
INSERT INTO disposition_process_configs (
    id, client_information_record_id, product_id, qa_doc_package_provider_contact_id,
    receiving_docs_provider_contact_id, temp_data_logger_contact_id,
    requires_client_action_plan, requires_qco_disposition, requires_client_disposition,
    sampling_required, sampling_notes, packaging_inspection_by_qnc,
    test_sample_requires_datalogger, sample_request_email_to, sample_request_email_cc,
    release_notification_format, approval_email_to, approval_email_cc,
    assessment_notes, notes, created_at, updated_at
) VALUES (
    'b00e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    '400e8400-e29b-41d4-a716-446655449901',
    '100e8400-e29b-41d4-a716-446655449911',
    '100e8400-e29b-41d4-a716-446655449909',
    '100e8400-e29b-41d4-a716-446655449911',
    false, true, false,
    true, 'Refer to QR-015, Sample Requirement Summary',
    true, false,
    'thusyk@Lynden.com', 'mahta@lynden.com',
    'Release Notification - Jazz – Product Name (L) xxx - ASN xxx',
    'thusyk@Lynden.com', 'mahta@lynden.com',
    'Performed by Lynden as specified in Jazz Client Manual',
    'Performed by Lynden as specified in Jazz Client Manual',
    NOW(), NOW()
);

-- =============================================================================
-- 15. COMPLAINTS PROCESS CONFIG
-- =============================================================================
INSERT INTO complaints_process_configs (
    id, client_information_record_id, qco_is_responsible_party, intake_report_phone,
    reconciliation_required, investigation_report_from, notes, created_at, updated_at
) VALUES (
    'c00e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    false,
    '+1 800 520 5568',
    false,
    'Jazz Pharmaceuticals Quality Systems team',
    'Eversana reports received through a Medical Information system called iEnvision',
    NOW(), NOW()
);

-- =============================================================================
-- 16. PV PROCESS CONFIG
-- =============================================================================
INSERT INTO pv_process_configs (
    id, client_information_record_id, ae_assessment_organization_id, ae_reporting_email,
    pms_organization_id, pms_email, literature_search_organization_id,
    notes, created_at, updated_at
) VALUES (
    'd00e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    '200e8400-e29b-41d4-a716-446655449902',
    'aereporting@jazzpharma.com',
    '200e8400-e29b-41d4-a716-446655449902',
    'aereporting@jazzpharma.com',
    '200e8400-e29b-41d4-a716-446655449902',
    'Jazz is responsible for AE; Q&C not involved.',
    NOW(), NOW()
);

-- =============================================================================
-- 17. RECALL PROCESS CONFIG
-- =============================================================================
INSERT INTO recall_process_configs (
    id, client_information_record_id, emergency_contact1_id, emergency_contact2_id,
    reporting_to_hc_contact_id, follow_up_to_hc_contact_id, notes, created_at, updated_at
) VALUES (
    'e00e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    '100e8400-e29b-41d4-a716-446655449927',
    '100e8400-e29b-41d4-a716-446655449901',
    '100e8400-e29b-41d4-a716-446655449901',
    '100e8400-e29b-41d4-a716-446655449901',
    'Emergency recall procedures established',
    NOW(), NOW()
);

-- =============================================================================
-- 18. TEMP EXCURSION POST RELEASE CONFIG
-- =============================================================================
INSERT INTO temp_excursion_post_release_configs (
    id, client_information_record_id, how_event_logged, intake_organization_id,
    client_qa_contact_email, client_procedure_ref, notes, created_at, updated_at
) VALUES (
    'f00e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    'Deviation',
    '200e8400-e29b-41d4-a716-446655449903',
    'Refer to product-applicable Jazz Ireland QA contacts',
    'Refer to "Notes" below for reference to applicable Jazz procedure',
    'If a temperature excursion occurs at the 3PL, Jazz Canada QA will raise a deviation',
    NOW(), NOW()
);

-- =============================================================================
-- 19. SHIPPING PROCESS CONFIG
-- =============================================================================
INSERT INTO shipping_process_configs (
    id, client_information_record_id, shipping_direction, shipping_couriers,
    client_logistics_contact_id, shipment_notification_email, advance_notification_req,
    delivery_schedule_restrictions, special_handling_instructions, notes,
    created_at, updated_at
) VALUES 
('600e8400-e29b-41d4-a716-446655449901', '550e8400-e29b-41d4-a716-446655440099', 'INBOUND', 'Defitelio: Topa Thermal GTS-15L5D & GTS-30L5D (passive system), Vyxeos: CSafe RKN (active system), Zepzelca: N/A, temperature-controlled vehicle, Rylaze: N/A, temperature-controlled vehicle', '100e8400-e29b-41d4-a716-446655449925', 'Derry.OFarrell@jazzpharma.com', 'N/A', 'N/A', 'Follow cold chain requirements', 'Inbound shipping process', NOW(), NOW()),
('700e8400-e29b-41d4-a716-446655449902', '550e8400-e29b-41d4-a716-446655440099', 'OUTBOUND', 'ATS', '100e8400-e29b-41d4-a716-446655449922', 'thusyk@Lynden.com', 'N/A', 'N/A', 'Standard shipping procedures', 'Outbound shipping process', NOW(), NOW());

-- =============================================================================
-- 20. RETURNS PROCESS CONFIG
-- =============================================================================
INSERT INTO returns_process_configs (
    id, client_information_record_id, warehouse_detail_id, no_return_policy_for_sterile,
    allow_return_to_stock, returns_form_used_ref, notes, created_at, updated_at
) VALUES (
    '800e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    '800e8400-e29b-41d4-a716-446655449901',
    true, true,
    'QR-022, using Lynden Product Return Inspection Report W-022',
    'For a potential return to stock, Q&C uses Returned Product Form',
    NOW(), NOW()
);

-- =============================================================================
-- 21. DESTRUCTION PROCESS CONFIG
-- =============================================================================
INSERT INTO destruction_process_configs (
    id, client_information_record_id, warehouse_detail_id, approved_by_qnc_only,
    approved_by_qnc_and_client, warehouse_damage_report_ref, product_on_hold_report_details,
    short_dated_report_details, certificate_of_destruction_req, notes,
    created_at, updated_at
) VALUES (
    '900e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    '800e8400-e29b-41d4-a716-446655449901',
    true, false,
    'W-017',
    'Lynden generates a Product on Hold by Location report',
    'Lynden generates a monthly Short-Dated report from the WMS',
    true,
    'Warehouse Damage Report W-017; to be "Approved for destruction" by QCO',
    NOW(), NOW()
);

-- =============================================================================
-- 22. MEDICAL DEVICE RELEASE CONFIG
-- =============================================================================
INSERT INTO medical_device_release_configs (
    id, client_information_record_id, received_into_quarantine, verification_by_qc_required,
    destruction_approved_by_qc, comments, created_at, updated_at
) VALUES (
    'a10e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    false, false, false,
    'N/A',
    NOW(), NOW()
);

-- =============================================================================
-- 23. MANDATORY PROBLEM REPORTING CONFIG
-- =============================================================================
INSERT INTO mandatory_problem_reporting_configs (
    id, client_information_record_id, company_doing_assessment_id, assessment_email,
    company_responsible_for_reporting_id, reporting_email, notes, created_at, updated_at
) VALUES (
    'b10e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    NULL,
    NULL,
    NULL,
    NULL,
    'N/A',
    NOW(), NOW()
);

-- =============================================================================
-- 24. DOCUMENT APPROVALS (Digital signatures)
-- =============================================================================
INSERT INTO client_information_record_document_approvals (
    id, client_information_record_id, signed_by, signer_name, signing_reason,
    signing_time, signature_hash, created_at, updated_at
) VALUES (
    'c10e8400-e29b-41d4-a716-446655449901',
    '550e8400-e29b-41d4-a716-446655440099',
    'vaibhav.nayyar@qualityandcompliance.com',
    'Vaibhav Nayyar',
    'I approve this document',
    '2025-03-26 12:11:52',
    '17FDB9F7-33C3-42B8-9550-74DA9733D409',
    NOW(), NOW()
);

COMMIT; 