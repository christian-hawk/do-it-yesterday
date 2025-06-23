-- Sample Client Information Record Data
-- Based on Jazz Pharmaceuticals Canada Client Information Record QR-043-5
-- This file contains complete sample data consistent with the backend entity model

BEGIN;

-- Client Information Records (main record)
INSERT INTO client_information_records (
    id, document_number, client_name, client_address, client_website, as_of_date,
    services_provided_by_qc, general_overview_notes, quality_manual_ref, brand_manager,
    document_control_to_client, document_delivery_method, document_control_contact_email,
    training_delivery_method, training_arranged_by, created_at, updated_at
) VALUES (
    '550e8400-e29b-41d4-a716-446655440000',
    'QR-043-5',
    'Jazz Pharmaceuticals Canada Inc.',
    '2275 Upper Middle Road East, Suite 300, Oakville, ON L6H 0C3',
    'https://www.jazzpharmaceuticals.com/patients-caregivers/',
    '2025-03-26',
    'Quality Control Officer (QCO) services',
    'Q&C''s SOPs & systems are used. Jazz Canada uses SAP & Veeva Vault QMS for document control.',
    'Jazz Canada Quality Manual (Veeva Vault)',
    'N/A',
    true,
    'Electronic',
    'canada.quality@jazzpharma.com',
    'Electronic',
    'QCO',
    NOW(),
    NOW()
);

-- Contacts
INSERT INTO contacts (id, full_name, position_title, email, phone, created_at, updated_at) VALUES
('6ba7b810-9dad-11d1-80b4-00c04fd430c8', 'Vaibhav Nayyar', 'Director, Quality and Regulatory (Canada)', 'vnayyar@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b811-9dad-11d1-80b4-00c04fd430c8', 'Gavin Lynch', 'Associate Director, Supply Chain', 'gavin.lynch@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b812-9dad-11d1-80b4-00c04fd430c8', 'Derry O''Farrell', 'Senior Manager, Logistics', 'derry.ofarrell@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b813-9dad-11d1-80b4-00c04fd430c8', 'Linda Howe', 'Manager, Regulatory Affairs', 'linda.howe@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b814-9dad-11d1-80b4-00c04fd430c8', 'Sarah Johnson', 'Quality Specialist', 'sarah.johnson@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b815-9dad-11d1-80b4-00c04fd430c8', 'Michael Chen', 'Senior Logistics Coordinator', 'michael.chen@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b816-9dad-11d1-80b4-00c04fd430c8', 'Emily Davis', 'Regulatory Affairs Specialist', 'emily.davis@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b817-9dad-11d1-80b4-00c04fd430c8', 'Robert Wilson', 'Quality Control Manager', 'robert.wilson@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b818-9dad-11d1-80b4-00c04fd430c8', 'Jennifer Brown', 'Supply Chain Analyst', 'jennifer.brown@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b819-9dad-11d1-80b4-00c04fd430c8', 'David Taylor', 'Compliance Officer', 'david.taylor@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b820-9dad-11d1-80b4-00c04fd430c8', 'Lisa Anderson', 'Quality Assurance Lead', 'lisa.anderson@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b821-9dad-11d1-80b4-00c04fd430c8', 'Mark Thompson', 'Senior Quality Engineer', 'mark.thompson@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b822-9dad-11d1-80b4-00c04fd430c8', 'Amanda White', 'Emergency Response Coordinator', 'amanda.white@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b823-9dad-11d1-80b4-00c04fd430c8', 'Kevin Miller', 'Inspection Coordinator', 'kevin.miller@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b824-9dad-11d1-80b4-00c04fd430c8', 'Rachel Green', 'Document Control Specialist', 'rachel.green@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b825-9dad-11d1-80b4-00c04fd430c8', 'James Rodriguez', 'Warehouse Operations Manager', 'james.rodriguez@lynden.com', '+1 905 856 1234', NOW(), NOW()),
('6ba7b826-9dad-11d1-80b4-00c04fd430c8', 'Maria Garcia', 'Quality Control Supervisor', 'maria.garcia@lynden.com', '+1 905 856 1234', NOW(), NOW()),
('6ba7b827-9dad-11d1-80b4-00c04fd430c8', 'Thomas Lee', 'Logistics Coordinator', 'thomas.lee@lynden.com', '+1 905 856 1234', NOW(), NOW()),
('6ba7b828-9dad-11d1-80b4-00c04fd430c8', 'Nicole Kim', 'Temperature Monitoring Specialist', 'nicole.kim@amphenol.com', '+1 416 555 0123', NOW(), NOW()),
('6ba7b829-9dad-11d1-80b4-00c04fd430c8', 'Daniel Park', 'Pest Control Specialist', 'daniel.park@orkin.com', '+1 416 555 0456', NOW(), NOW()),
('6ba7b82a-9dad-11d1-80b4-00c04fd430c8', 'Ashley Martinez', 'Health Canada Liaison', 'ashley.martinez@hc-sc.gc.ca', '+1 613 957 2991', NOW(), NOW()),
('6ba7b82b-9dad-11d1-80b4-00c04fd430c8', 'Christopher Jones', 'Regulatory Specialist', 'christopher.jones@hc-sc.gc.ca', '+1 613 957 2991', NOW(), NOW()),
('6ba7b82c-9dad-11d1-80b4-00c04fd430c8', 'Stephanie Clark', 'Inbound Logistics Coordinator', 'stephanie.clark@jazzpharma.com', '+1 905 337 2263', NOW(), NOW()),
('6ba7b82d-9dad-11d1-80b4-00c04fd430c8', 'Ryan Lewis', 'Outbound Logistics Coordinator', 'ryan.lewis@jazzpharma.com', '+1 905 337 2263', NOW(), NOW());

COMMIT; 