import { Injectable } from '@angular/core';
import { FormValidationConfig, FieldValidationConfig } from './validation-rule.interface';
import { createFormValidation } from './validation-builder';

@Injectable({
    providedIn: 'root'
})
export class CirValidationConfigsService {
    
    getBasicInformationValidationConfig(): FormValidationConfig {
        return createFormValidation('basic-information')
            .field('legalName', 'Legal Name')
                .required()
                .maxLength(255)
                .build()
            .field('tradeName', 'Trade Name')
                .maxLength(255)
                .build()
            .field('businessNumber', 'Business Number')
                .required()
                .pattern(/^[0-9]{9}$/, 'Business number must be 9 digits')
                .build()
            .field('registrationNumber', 'Registration Number')
                .maxLength(50)
                .build()
            .field('incorporationDate', 'Incorporation Date')
                .dateRange(new Date('1900-01-01'), new Date())
                .build()
            .field('businessType', 'Business Type')
                .required()
                .build()
            .field('companyStatus', 'Company Status')
                .required()
                .build()
            .field('website', 'Website')
                .pattern(/^https?:\/\/[\w\-_.]+(\.[\w\-_]+)+([\w\-\.,@?^=%&:/~\+#]*[\w\-\@?^=%&/~\+#])?$/, 'Please enter a valid website URL')
                .build()
            .field('description', 'Description')
                .maxLength(1000)
                .build()
            .build();
    }
    
    getOrganizationValidationConfig(): FormValidationConfig {
        return createFormValidation('organization')
            .field('name', 'Organization Name')
                .required()
                .maxLength(255)
                .build()
            .field('type', 'Organization Type')
                .required()
                .build()
            .field('description', 'Description')
                .maxLength(500)
                .build()
            .field('address', 'Address')
                .required()
                .maxLength(255)
                .build()
            .field('city', 'City')
                .required()
                .maxLength(100)
                .build()
            .field('province', 'Province')
                .required()
                .maxLength(100)
                .build()
            .field('postalCode', 'Postal Code')
                .required()
                .pattern(/^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/, 'Please enter a valid postal code')
                .build()
            .field('country', 'Country')
                .required()
                .maxLength(100)
                .build()
            .field('phoneNumber', 'Phone Number')
                .pattern(/^(\+\d{1,3}[- ]?)?\(?\d{1,4}\)?[- ]?\d{1,4}[- ]?\d{1,9}$/, 'Please enter a valid phone number')
                .build()
            .field('email', 'Email')
                .email()
                .build()
            .build();
    }
    
    getContactValidationConfig(): FormValidationConfig {
        return createFormValidation('contact')
            .field('fullName', 'Full Name')
                .required()
                .maxLength(255)
                .build()
            .field('positionTitle', 'Position Title')
                .maxLength(255)
                .build()
            .field('email', 'Email')
                .email()
                .build()
            .field('phone', 'Phone')
                .pattern(/^(\+\d{1,3}[- ]?)?\(?\d{1,4}\)?[- ]?\d{1,4}[- ]?\d{1,9}$/, 'Please enter a valid phone number')
                .build()
            .field('context', 'Context')
                .maxLength(255)
                .build()
            .field('roleDescription', 'Role Description')
                .maxLength(255)
                .build()
            .build();
    }
    
    getProductValidationConfig(): FormValidationConfig {
        return createFormValidation('product')
            .field('name', 'Product Name')
                .required()
                .maxLength(255)
                .build()
            .field('type', 'Product Type')
                .required()
                .build()
            .field('description', 'Description')
                .maxLength(1000)
                .build()
            .field('brandName', 'Brand Name')
                .maxLength(255)
                .build()
            .field('manufacturerName', 'Manufacturer Name')
                .maxLength(255)
                .build()
            .field('modelNumber', 'Model Number')
                .maxLength(100)
                .build()
            .field('serialNumber', 'Serial Number')
                .maxLength(100)
                .build()
            .field('lotNumber', 'Lot Number')
                .maxLength(100)
                .build()
            .field('expiryDate', 'Expiry Date')
                .dateRange(new Date(), new Date('2100-12-31'))
                .build()
            .field('countryOfOrigin', 'Country of Origin')
                .maxLength(100)
                .build()
            .field('regulatoryApprovalNumber', 'Regulatory Approval Number')
                .maxLength(100)
                .build()
            .build();
    }
    
    getComplaintValidationConfig(): FormValidationConfig {
        return createFormValidation('complaint')
            .field('complaintNumber', 'Complaint Number')
                .required()
                .maxLength(50)
                .build()
            .field('dateReceived', 'Date Received')
                .required()
                .dateRange(new Date('2000-01-01'), new Date())
                .build()
            .field('source', 'Source')
                .required()
                .build()
            .field('category', 'Category')
                .required()
                .build()
            .field('severity', 'Severity')
                .required()
                .build()
            .field('description', 'Description')
                .required()
                .maxLength(2000)
                .build()
            .field('immediateAction', 'Immediate Action')
                .maxLength(1000)
                .build()
            .field('rootCause', 'Root Cause')
                .maxLength(1000)
                .build()
            .field('correctiveAction', 'Corrective Action')
                .maxLength(1000)
                .build()
            .field('preventiveAction', 'Preventive Action')
                .maxLength(1000)
                .build()
            .field('closureDate', 'Closure Date')
                .dateRange(new Date('2000-01-01'), new Date('2100-12-31'))
                .build()
            .field('investigator', 'Investigator')
                .maxLength(255)
                .build()
            .build();
    }
    
    getPharmacovigilanceValidationConfig(): FormValidationConfig {
        return createFormValidation('pharmacovigilance')
            .field('reportNumber', 'Report Number')
                .required()
                .maxLength(50)
                .build()
            .field('dateOfReport', 'Date of Report')
                .required()
                .dateRange(new Date('2000-01-01'), new Date())
                .build()
            .field('reportType', 'Report Type')
                .required()
                .build()
            .field('severity', 'Severity')
                .required()
                .build()
            .field('outcome', 'Outcome')
                .required()
                .build()
            .field('patientAge', 'Patient Age')
                .numericRange(0, 150)
                .build()
            .field('patientWeight', 'Patient Weight')
                .numericRange(0, 500)
                .build()
            .field('adverseEvent', 'Adverse Event')
                .required()
                .maxLength(1000)
                .build()
            .field('medicationName', 'Medication Name')
                .required()
                .maxLength(255)
                .build()
            .field('dosage', 'Dosage')
                .maxLength(100)
                .build()
            .field('administrationRoute', 'Administration Route')
                .maxLength(100)
                .build()
            .field('startDate', 'Start Date')
                .dateRange(new Date('1900-01-01'), new Date())
                .build()
            .field('endDate', 'End Date')
                .dateRange(new Date('1900-01-01'), new Date())
                .build()
            .field('concomitantMedications', 'Concomitant Medications')
                .maxLength(1000)
                .build()
            .field('medicalHistory', 'Medical History')
                .maxLength(1000)
                .build()
            .field('reporterName', 'Reporter Name')
                .maxLength(255)
                .build()
            .field('reporterQualification', 'Reporter Qualification')
                .maxLength(255)
                .build()
            .build();
    }
    
    getMandatoryReportingValidationConfig(): FormValidationConfig {
        return createFormValidation('mandatory-reporting')
            .field('reportNumber', 'Report Number')
                .required()
                .maxLength(50)
                .build()
            .field('reportType', 'Report Type')
                .required()
                .build()
            .field('dateOfIncident', 'Date of Incident')
                .required()
                .dateRange(new Date('2000-01-01'), new Date())
                .build()
            .field('dateOfReport', 'Date of Report')
                .required()
                .dateRange(new Date('2000-01-01'), new Date())
                .build()
            .field('reportingEntity', 'Reporting Entity')
                .required()
                .maxLength(255)
                .build()
            .field('regulatoryAuthority', 'Regulatory Authority')
                .required()
                .maxLength(255)
                .build()
            .field('incidentDescription', 'Incident Description')
                .required()
                .maxLength(2000)
                .build()
            .field('impactAssessment', 'Impact Assessment')
                .required()
                .maxLength(1000)
                .build()
            .field('correctiveActions', 'Corrective Actions')
                .required()
                .maxLength(1000)
                .build()
            .field('preventiveActions', 'Preventive Actions')
                .maxLength(1000)
                .build()
            .field('followUpRequired', 'Follow Up Required')
                .required()
                .build()
            .field('submissionDeadline', 'Submission Deadline')
                .dateRange(new Date(), new Date('2100-12-31'))
                .build()
            .field('submissionStatus', 'Submission Status')
                .required()
                .build()
            .field('acknowledgmentNumber', 'Acknowledgment Number')
                .maxLength(100)
                .build()
            .build();
    }
    
    getFieldValidationConfig(formType: string, fieldName: string): FieldValidationConfig | null {
        let config: FormValidationConfig | null = null;
        
        switch (formType) {
            case 'basic-information':
                config = this.getBasicInformationValidationConfig();
                break;
            case 'organization':
                config = this.getOrganizationValidationConfig();
                break;
            case 'contact':
                config = this.getContactValidationConfig();
                break;
            case 'product':
                config = this.getProductValidationConfig();
                break;
            case 'complaint':
                config = this.getComplaintValidationConfig();
                break;
            case 'pharmacovigilance':
                config = this.getPharmacovigilanceValidationConfig();
                break;
            case 'mandatory-reporting':
                config = this.getMandatoryReportingValidationConfig();
                break;
            default:
                return null;
        }
        
        return config?.fields.find(field => field.fieldName === fieldName) || null;
    }
} 