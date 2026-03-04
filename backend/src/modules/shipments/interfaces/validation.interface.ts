/**
 * Validation result interface for field cross-verification
 */
export interface ValidationResult {
    isValid: boolean;
    confidence: ValidationConfidence;
    issues: ValidationIssue[];
    suggestions: string[];
}

/**
 * Confidence level for validation results
 */
export type ValidationConfidence = 'high' | 'medium' | 'low';

/**
 * Individual validation issue
 */
export interface ValidationIssue {
    severity: ValidationSeverity;
    field: string;
    message: string;
    expected?: any;
    actual?: any;
    autoFixable: boolean;
}

/**
 * Severity level for validation issues
 */
export type ValidationSeverity = 'error' | 'warning' | 'info';

/**
 * Type of validation being performed
 */
export enum ValidationType {
    PRODUCT_NAME_MATCH = 'product_name_match',
    PRODUCT_CODE_MATCH = 'product_code_match',
    FABRICATOR_MATCH = 'fabricator_match',
    BATCH_SIZE_MATCH = 'batch_size_match',
    EXPIRY_DATE_CALCULATION = 'expiry_date_calculation',
    MANUFACTURING_DATE_MATCH = 'manufacturing_date_match',
    DIN_NPN_MATCH = 'din_npn_match',
    WAREHOUSE_APPROVAL = 'warehouse_approval',
    TESTING_REQUIREMENTS = 'testing_requirements',
    TEST_RESULTS_SPECIFICATION_MATCH = 'test_results_specification_match',
    TEST_RESULTS_REQUIREMENTS_COUNT = 'test_results_requirements_count',
    TESTING_LABORATORY_MATCH = 'testing_laboratory_match',
    TESTING_LABORATORY_ADDRESS_MATCH = 'testing_laboratory_address_match',
    LOT_NUMBER_CONSISTENCY = 'lot_number_consistency',
    STORAGE_CONDITIONS = 'storage_conditions',
    DOSAGE_FORM_MATCH = 'dosage_form_match',
    ACTIVE_INGREDIENTS = 'active_ingredients',

    // Receiving Report specific validations
    CARRIER_APPROVAL = 'carrier_approval', // Validate carrier against Approved Carriers Form in CIR
    PACKAGE_SIZE_MATCH = 'package_size_match', // Validate package size against MPD
    INSPECTION_CONDITIONS = 'inspection_conditions', // AI-based validation of inspection notes
    CROSS_DOCUMENT_LOT_NUMBER = 'cross_document_lot_number', // Validate lot numbers across documents

    // Batch Certificate specific validations
    STRENGTH_DOSAGE_MATCH = 'strength_dosage_match', // Validate strength/potency/dosage against MPD
    MANUFACTURER_SITE_MATCH = 'manufacturer_site_match', // Validate manufacturing site name against approved manufacturers
    MANUFACTURER_ADDRESS_MATCH = 'manufacturer_address_match', // Validate manufacturing site address

    // Cross-document product consistency
    SHIPMENT_PRODUCT_CONSISTENCY = 'shipment_product_consistency', // Validate document product matches shipment's linked product

    // Certificate of Conformance specific validations
    COC_MANUFACTURER_NAME = 'coc_manufacturer_name', // Validate manufacturer name against approved manufacturers in product_organization_roles
    COC_MANUFACTURER_ADDRESS = 'coc_manufacturer_address', // Validate manufacturer address against organization records
    COC_PRODUCT_DESCRIPTION = 'coc_product_description', // Validate product description against MPD product name
    COC_CERTIFICATION_STANDARDS = 'coc_certification_standards', // Validate certification standards (informational)
    COC_REGULATORY_NUMBERS = 'coc_regulatory_numbers', // Validate DIN/NPN regulatory numbers against MPD
    COC_LOT_NUMBER_CONSISTENCY = 'coc_lot_number_consistency', // Validate lot number matches other documents in shipment

    // Certificate of Manufacture specific validations
    COM_PRODUCT_NAME = 'com_product_name', // Validate product_identification.product_name against MPD
    COM_STRENGTH_POTENCY = 'com_strength_potency', // Validate product_identification.strength_potency against MPD
    COM_PACKAGE_SIZE_TYPE = 'com_package_size_type', // Validate product_identification.package_size_type against MPD
    COM_MARKETING_AUTH_NUMBER = 'com_marketing_auth_number', // Validate regulatory_information.marketing_authorization_number (DIN/NPN) against MPD
    COM_MANUFACTURING_SITE_NAME = 'com_manufacturing_site_name', // Validate manufacturing_site_information.site_name against approved manufacturers
    COM_MANUFACTURING_SITE_ADDRESS = 'com_manufacturing_site_address', // Validate manufacturing_site_information.site_address against organization records
    COM_MASTER_MANUFACTURING_DOC = 'com_master_manufacturing_doc', // Validate documentation_references.master_manufacturing_document against MPD
    COM_MASTER_MANUFACTURING_REVISION = 'com_master_manufacturing_revision', // Validate documentation_references.master_manufacturing_revision against MPD
    COM_MASTER_PACKAGING_DOC = 'com_master_packaging_doc', // Validate documentation_references.master_packaging_document against MPD
    COM_MASTER_PACKAGING_REVISION = 'com_master_packaging_revision', // Validate documentation_references.master_packaging_revision against MPD
    COM_LOT_NUMBER_CONSISTENCY = 'com_lot_number_consistency', // Validate product_identification.lot_batch_number matches other documents in shipment

    // Physical Inspection Photo (Package Inspection) specific validations - Simplified for OCR extraction
    PIP_DIN = 'pip_din', // Validate DIN against product.marketing_authorization_number
    PIP_NPN = 'pip_npn', // Validate NPN against product.marketing_authorization_number
    PIP_LOT_NUMBER = 'pip_lot_number', // Validate lot number consistency across documents
    PIP_EXPIRY_DATE = 'pip_expiry_date', // Validate expiry date against product expiry
    PIP_LABEL_CODE = 'pip_label_code', // Informational only - no validation

    // Certificate of Analysis specific validations
    FINISHED_PRODUCT_SPEC_MATCH = 'finished_product_spec_match', // Validate finished product specification document number and version match
    // Physical Inspection Checklist specific validations
    EXPIRY_DATE_SHOWN = 'expiry_date_shown', // Validate expiry date shown on product against other documents

    UNIQUE_IDENTIFIER_DESCRIPTION_MATCH = 'unique_identifier_description_match', // Validate unique_identifier_description against product.uicDescription
}

/**
 * Options for validation execution
 */
export interface ValidationOptions {
    skipAutoFixable?: boolean;
    strictMode?: boolean;
    clientId?: string;
    productId?: string;
}

/**
 * Validation summary for a shipment or document
 */
export interface ValidationSummary {
    totalValidations: number;
    passed: number;
    failed: number;
    errorCount: number;
    warningCount: number;
    infoCount: number;
    validatedAt: Date;
    results: ValidationResult[];
}
