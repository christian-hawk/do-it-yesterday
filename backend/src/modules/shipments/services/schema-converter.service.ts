import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class SchemaConverterService {
    private readonly logger = new Logger(SchemaConverterService.name);
    // Use process.cwd() to get the project root, then navigate to src/api-schemas
    private readonly schemasPath = path.join(process.cwd(), 'src', 'api-schemas');

    // Map document types to schema files
    private readonly fileMap: Record<string, string> = {
        CertificateOfAnalysis: 'coa.json',
        CertificateOfManufacture: 'com.json',
        CertificateOfConformance: 'coc.json',
        BatchCertificate: 'batch-cert.json',
        CertificateOfCalibration: 'certificate-of-calibration.json',
        FabricatorDeviation: 'fabricator-deviation.json',
        HealthGroupReleaseLetter: 'health-group.json',
        LabDeviation: 'lab-deviation.json',
        LabReport: 'lab-report.json',
        ReceivingInspectionForm: 'receiving-form.json',
        PhysicalInspectionPhoto: 'package-inspection.json',
        PhysicalInspectionChecklist: 'package-inspection-checklist.json',
        ClientInformationRecord: 'cir.json',
        MasterProductDatabase: 'mpd.json',
        ApprovedCarrier: 'approved-carrier.json',
        FinishedProductSpecification: 'finished-product-specification.json',
        SampleRequestSummary: 'sample-request-summary.json'
    };

    // Map document types to schema names within OpenAPI
    private readonly schemaNameMap: Record<string, string> = {
        CertificateOfAnalysis: 'CoaExtraction',
        CertificateOfManufacture: 'ComExtraction',
        CertificateOfConformance: 'CocExtraction',
        BatchCertificate: 'BatchCertificateExtraction',
        CertificateOfCalibration: 'CalibrationCertificateExtraction',
        FabricatorDeviation: 'FabricatorDeviationExtraction',
        HealthGroupReleaseLetter: 'RegulatoryReleaseLetterExtraction',
        LabDeviation: 'OosLabInvestigationExtraction',
        LabReport: 'ThirdPartyLabReportExtraction',
        ReceivingInspectionForm: 'ReceivingReportExtraction',
        PhysicalInspectionPhoto: 'PackageInspectionExtraction',
        ClientInformationRecord: 'ClientRecordExtraction',
        MasterProductDatabase: 'MpdExtraction',
        SampleRequestSummary: 'SampleRequestSummaryExtraction',
    };

    /**
     * Load schema for ML pipeline (handles both JSON Schema and OpenAPI formats)
     */
    async loadSchema(documentType: string): Promise<object> {
        const filename = this.fileMap[documentType];
        if (!filename) {
            throw new Error(`No schema defined for document type: ${documentType}`);
        }

        const filePath = path.join(this.schemasPath, filename);

        if (!fs.existsSync(filePath)) {
            throw new Error(`Schema file not found: ${filePath}`);
        }

        const fileContent = fs.readFileSync(filePath, 'utf8');
        const schema: any = JSON.parse(fileContent);

        // Check if it's already a JSON Schema (has $schema property) or OpenAPI format
        if (schema.$schema) {
            // Already in JSON Schema format, return as-is
            this.logger.log(`Loaded JSON Schema for ${documentType} from ${filename}`);
            return schema;
        } else if (schema.type && schema.properties) {
            // JSON-Schema-like format (no $schema field). Accept as-is.
            this.logger.log(`Loaded JSON schema-like format for ${documentType} from ${filename}`);
            return schema;
        } else if (schema.components && schema.components.schemas) {
            // OpenAPI format, convert it
            const schemaName = this.schemaNameMap[documentType];
            const jsonSchema = this.convertToJsonSchema(schema, schemaName);
            this.logger.log(`Converted OpenAPI schema for ${documentType} from ${filename}`);
            return jsonSchema;
        } else {
            throw new Error(`Unrecognized schema format in ${filename}. Expected JSON Schema or OpenAPI format.`);
        }
    }

    /**
     * Convert OpenAPI schema to pure JSON Schema
     */
    private convertToJsonSchema(openApiSchema: any, schemaName: string): object {
        const schema = openApiSchema.components.schemas[schemaName];

        if (!schema) {
            throw new Error(`Schema ${schemaName} not found in OpenAPI definition`);
        }

        return {
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            title: openApiSchema.info.title,
            type: schema.type,
            description: schema.description,
            properties: this.convertProperties(schema.properties || {}),
            required: schema.required || [],
        };
    }

    /**
     * Recursively convert properties, removing OpenAPI-specific fields
     */
    private convertProperties(properties: any): any {
        const converted: any = {};

        for (const [key, value] of Object.entries(properties)) {
            const prop: any = typeof value === 'object' && value !== null ? { ...value } : value;

            // Remove OpenAPI-specific fields
            delete prop.example;

            // Recursively convert nested objects
            if (prop.properties) {
                prop.properties = this.convertProperties(prop.properties);
            }

            // Handle array items
            if (prop.type === 'array' && prop.items) {
                if (prop.items.properties) {
                    prop.items = {
                        ...prop.items,
                        properties: this.convertProperties(prop.items.properties),
                    };
                }
            }

            converted[key] = prop;
        }

        return converted;
    }

    /**
     * Check if schema exists for document type
     */
    hasSchema(documentType: string): boolean {
        return documentType in this.fileMap;
    }
}
