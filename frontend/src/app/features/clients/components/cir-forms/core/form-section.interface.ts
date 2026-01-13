export interface FormSection {
    id: string;
    title: string;
    description: string;
    icon: string;
    order: number;
    isRequired: boolean;
    isCompleted: boolean;
    allowMultiple: boolean;
    hasData: boolean;
    count: number;
}

export interface FormSectionComponent {
    sectionId: string;
    isValid: boolean;
    isDirty: boolean;
    validate(): boolean;
    getFormData(): any;
    resetForm(): void;
}

export interface FormFieldError {
    field: string;
    message: string;
}

export interface FormValidationDetails {
    isValid: boolean;
    errors: FormFieldError[];
}

export interface NavigationItem {
    id: string;
    title: string;
    subtitle?: string | null;
    isActive: boolean;
    isCompleted: boolean;
    isRequired: boolean;
    hasErrors: boolean;
}

export interface FormConfiguration {
    sections: FormSection[];
    allowedSections: FormSection[];
    navigationItems: NavigationItem[];
}

export enum FormSectionType {
    BASIC_INFORMATION = 'basic-information',
    PRODUCTS = 'products',
    ORGANIZATIONS = 'organizations',
    CONTACTS = 'contacts',
    WAREHOUSE_DETAILS = 'warehouse-details',
    DISPOSITION_PROCESS = 'disposition-process',
    HC_LOT_RELEASE = 'hc-lot-release',
    REGULATORY_DETAILS = 'regulatory-details',
    COMPLAINTS_PROCESS = 'complaints-process',
    PV_PROCESS = 'pv-process',
    RECALL_PROCESS = 'recall-process',
    RETURNS_PROCESS = 'returns-process',
    DESTRUCTION_PROCESS = 'destruction-process',
    MEDICAL_DEVICE_RELEASE = 'medical-device-release',
    MANDATORY_PROBLEM_REPORTING = 'mandatory-problem-reporting',
    SHIPPING_PROCESS = 'shipping-process',
    TEMP_EXCURSION_POST_RELEASE = 'temp-excursion-post-release',
    DOCUMENT_APPROVALS = 'document-approvals',
}
