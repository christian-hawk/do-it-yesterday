import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DocumentComparisonService } from './document-comparison.service';
import { ShipmentDocumentEntity } from '../entities/shipment-document.entity';
import { DocumentParsedFieldEntity } from '../entities/document-parsed-field.entity';

jest.mock('@google/generative-ai', () => ({
    GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
        getGenerativeModel: jest.fn().mockReturnValue({
            generateContent: jest.fn(),
        }),
    })),
}));

describe('DocumentComparisonService', () => {
    let service: DocumentComparisonService;
    let docRepo: any;
    let fieldsRepo: any;

    const mockDoc1: Partial<ShipmentDocumentEntity> = {
        id: 'doc-1',
        shipmentId: 'ship-1',
        filename: 'coa-report.pdf',
        type: 'CertificateOfAnalysis',
        storageUri: 's3://bucket/coa.pdf',
        confidence: 0.95,
        parsedAt: new Date(),
        fields: [],
    };

    const mockDoc2: Partial<ShipmentDocumentEntity> = {
        id: 'doc-2',
        shipmentId: 'ship-1',
        filename: 'com-report.pdf',
        type: 'CertificateOfManufacture',
        storageUri: 's3://bucket/com.pdf',
        confidence: 0.88,
        parsedAt: new Date(),
        fields: [],
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                DocumentComparisonService,
                {
                    provide: getRepositoryToken(ShipmentDocumentEntity),
                    useValue: {
                        find: jest.fn(),
                    },
                },
                {
                    provide: getRepositoryToken(DocumentParsedFieldEntity),
                    useValue: {
                        find: jest.fn(),
                    },
                },
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn().mockReturnValue(null), // No Gemini key = fallback
                    },
                },
            ],
        }).compile();

        service = module.get<DocumentComparisonService>(DocumentComparisonService);
        docRepo = module.get(getRepositoryToken(ShipmentDocumentEntity));
        fieldsRepo = module.get(getRepositoryToken(DocumentParsedFieldEntity));
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('compareDocuments', () => {
        it('should throw BadRequestException when not exactly 2 documents', async () => {
            let threw = false;
            try {
                await service.compareDocuments('ship-1', ['doc-1']);
            } catch (e) {
                threw = true;
                expect(e).toBeInstanceOf(BadRequestException);
            }
            expect(threw).toBe(true);
        });

        it('should throw BadRequestException for 3 documents', async () => {
            let threw = false;
            try {
                await service.compareDocuments('ship-1', ['d1', 'd2', 'd3']);
            } catch (e) {
                threw = true;
                expect(e).toBeInstanceOf(BadRequestException);
            }
            expect(threw).toBe(true);
        });

        it('should throw NotFoundException when documents not found', async () => {
            docRepo.find.mockResolvedValue([mockDoc1]); // Only 1 found

            let threw = false;
            try {
                await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);
            } catch (e) {
                threw = true;
                expect(e).toBeInstanceOf(NotFoundException);
            }
            expect(threw).toBe(true);
        });

        it('should return comparison result with document metadata', async () => {
            docRepo.find.mockResolvedValue([mockDoc1, mockDoc2]);

            const result = await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);

            expect(result.document1).toBeDefined();
            expect(result.document1!.id).toBe('doc-1');
            expect(result.document1!.filename).toBe('coa-report.pdf');
            expect(result.document2).toBeDefined();
            expect(result.document2!.id).toBe('doc-2');
        });

        it('should return fallback summary when Gemini is not configured', async () => {
            docRepo.find.mockResolvedValue([mockDoc1, mockDoc2]);

            const result = await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);

            // Since no Gemini key, should use fallback
            expect(result.aiSummary).toBeDefined();
            expect(typeof result.aiSummary).toBe('string');
            expect(result.keyDifferences).toBeInstanceOf(Array);
            expect(result.recommendations).toBeInstanceOf(Array);
        });

        it('should return empty field comparisons for disposition documents', async () => {
            docRepo.find.mockResolvedValue([mockDoc1, mockDoc2]);

            const result = await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);

            // Disposition documents skip field-by-field comparison
            expect(result.fieldComparisons).toEqual([]);
        });

        it('should query documents with shipmentId filter', async () => {
            docRepo.find.mockResolvedValue([mockDoc1, mockDoc2]);

            await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);

            const findArgs = docRepo.find.mock.calls[0][0];
            expect(findArgs.where.shipmentId).toBe('ship-1');
            expect(findArgs.relations).toContain('fields');
        });

        it('should include confidence in document metadata', async () => {
            docRepo.find.mockResolvedValue([mockDoc1, mockDoc2]);

            const result = await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);

            expect(result.document1!.confidence).toBe(0.95);
            expect(result.document2!.confidence).toBe(0.88);
        });

        it('should include storageUri in document metadata', async () => {
            docRepo.find.mockResolvedValue([mockDoc1, mockDoc2]);

            const result = await service.compareDocuments('ship-1', ['doc-1', 'doc-2']);

            expect(result.document1!.storageUri).toBe('s3://bucket/coa.pdf');
        });
    });
});
