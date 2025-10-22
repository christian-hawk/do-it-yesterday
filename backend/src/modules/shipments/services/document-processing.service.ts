import { Injectable } from '@nestjs/common';

type MockDoc = Record<string, any>;

const MOCK_TEMPLATES: Record<string, MockDoc> = {
    CertificateOfAnalysis: {
        type: 'CertificateOfAnalysis',
        lotNumber: 'LOT-MOCK-123',
        productName: 'Mock Product',
        strengthOrSize: '6 mg',
        manufactureDate: '2025-01-01',
        expiryDate: '2027-01-01',
        resultsTable: [
            { test: 'Assay', spec: '>=95%', result: '98.2%', passFail: 'Pass' },
            { test: 'Dissolution', spec: '>=80% in 30 min', result: '92.5%', passFail: 'Pass' },
            { test: 'pH', spec: '5.0-7.0', result: '6.2', passFail: 'Pass' },
        ],
        conclusion: 'Meets Specification',
    },
    CertificateOfConformance: {
        type: 'CertificateOfConformance',
        lotNumber: 'LOT-MOCK-123',
        productName: 'Mock Product',
        standardsReferenced: ['USP'],
        statementOfConformance: 'Conforms to specification',
    },
    BatchCertificate: {
        type: 'BatchCertificate',
        lotNumber: 'LOT-MOCK-123',
        productName: 'Mock Product',
        quantityReleased: { value: 1000, unit: 'units' },
        releaseDate: '2025-01-15',
    },
    ExecutedBatchRecord: {
        type: 'ExecutedBatchRecord',
        lotNumber: 'LOT-MOCK-123',
        manufacturingSteps: [
            { step: 'Granulation', timestamp: '2025-01-02 10:00', operator: 'JD', notes: 'OK' },
            { step: 'Drying', timestamp: '2025-01-02 14:00', operator: 'JD', notes: 'OK' },
            { step: 'Compression', timestamp: '2025-01-03 09:00', operator: 'KL', notes: 'OK' },
        ],
    },
    CertificateOfManufacture: {
        type: 'CertificateOfManufacture',
        lotNumber: 'LOT-MOCK-123',
        productName: 'Mock Product',
        manufactureDate: '2025-01-01',
        site: 'Mock Site',
    },
    CertificateOfCalibration: {
        type: 'CertificateOfCalibration',
        instrumentId: 'CAL-001',
        calibrationDate: '2025-01-10',
        calibrationDueDate: '2026-01-10',
        result: 'Pass',
        lab: 'Mock Lab',
    },
    ReceivingInspectionForm: {
        type: 'ReceivingInspectionForm',
        receivingDate: '2025-01-03',
        receivingNumber: 'REC-0001',
        warehouse: 'Mock Warehouse',
        conditionOnReceipt: 'Good',
        temperatureBreaches: 'None',
        acceptReject: 'Accept',
        totalUnitsReceived: 1000,
    },
    LabReport: {
        type: 'LabReport',
        lotNumber: 'LOT-MOCK-123',
        labName: 'Mock Lab',
        reportDate: '2025-01-10',
        testsPerformed: [
            { test: 'Identity', spec: 'Match', result: 'Match', passFail: 'Pass' },
            { test: 'Sterility', spec: 'No growth', result: 'No growth', passFail: 'Pass' },
            { test: 'Endotoxin', spec: '<0.5 EU/mL', result: '0.12 EU/mL', passFail: 'Pass' },
        ],
        overallConclusion: 'Pass',
    },
    LabDeviation: {
        type: 'LabDeviation',
        deviationNumber: 'LD-001',
        title: 'Mock Lab Deviation',
        status: 'Open',
    },
    FabricatorDeviation: {
        type: 'FabricatorDeviation',
        deviationNumber: 'FD-001',
        title: 'Mock Fabricator Deviation',
        status: 'Open',
    },
    HealthGroupReleaseLetter: {
        type: 'HealthGroupReleaseLetter',
        authorization: 'Authorized',
        conditions: 'None',
        issueDate: '2025-01-12',
    },
    DataLoggerReport: {
        type: 'DataLoggerReport',
        tripStart: '2025-01-01',
        tripEnd: '2025-01-03',
        temperatureRange: { min: 2, max: 8, unit: 'C' },
        excursions: [],
        overallStatus: 'OK',
    },
    PhysicalInspectionLabel: {
        type: 'PhysicalInspectionLabel',
        lotNumber: 'LOT-MOCK-123',
        sku: 'SKU-001',
        unitsForInspection: 50,
        inspectionDate: '2025-01-04',
    },
    SampleRequestForm: {
        type: 'SampleRequestForm',
        lotNumber: 'LOT-MOCK-123',
        requestDate: '2025-01-04',
        unitsForRetains: 100,
        unitsForInspection: 50,
        requestedBy: 'QC Team',
    },
    PhysicalInspectionPhoto: {
        type: 'PhysicalInspectionPhoto',
        notes: 'Photo archive - no structured data',
    },
    Other: {
        type: 'Other',
        notes: 'No structured data',
    },
};

@Injectable()
export class DocumentProcessingService {
    generateMockParsed(documentType: string): Record<string, any> {
        return MOCK_TEMPLATES[documentType] || MOCK_TEMPLATES['Other'];
    }
}


