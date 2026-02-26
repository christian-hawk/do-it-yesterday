import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DeviationDetectionService } from './deviation-detection.service';
import { DeviationDetectionEntity } from '../entities/deviation-detection.entity';
import { ShipmentDocumentEntity } from '../entities/shipment-document.entity';
import { DocumentParsedFieldEntity } from '../entities/document-parsed-field.entity';

jest.mock('@google/generative-ai', () => ({
    GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
        getGenerativeModel: jest.fn().mockReturnValue({
            generateContent: jest.fn(),
        }),
    })),
}));

describe('DeviationDetectionService', () => {
    let service: DeviationDetectionService;
    let deviationRepo: any;
    let shipmentDocRepo: any;
    let parsedFieldsRepo: any;

    const mockDocument = {
        id: 'doc-1',
        type: 'CertificateOfAnalysis',
        filename: 'coa.pdf',
        confidence: 0.95,
        updatedAt: new Date('2025-01-01T00:00:00Z'),
        parseStatus: 'Parsed',
        createdAt: new Date('2025-01-01T00:00:00Z'),
    };

    const mockDocument2 = {
        id: 'doc-2',
        type: 'CertificateOfManufacture',
        filename: 'com.pdf',
        confidence: 0.88,
        updatedAt: new Date('2025-01-02T00:00:00Z'),
        parseStatus: 'Parsed',
        createdAt: new Date('2025-01-02T00:00:00Z'),
    };

    const mockField1 = {
        id: 'f-1',
        documentId: 'doc-1',
        fieldKey: 'lotNumber',
        valueText: 'LOT-001',
    };

    const mockField2 = {
        id: 'f-2',
        documentId: 'doc-2',
        fieldKey: 'lotNumber',
        valueText: 'LOT-002',
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                DeviationDetectionService,
                {
                    provide: getRepositoryToken(DeviationDetectionEntity),
                    useValue: {
                        findOne: jest.fn(),
                        find: jest.fn(),
                        create: jest.fn().mockImplementation((data) => ({ id: 'det-1', ...data })),
                        save: jest.fn().mockImplementation((entity) => Promise.resolve(entity)),
                    },
                },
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

        service = module.get<DeviationDetectionService>(DeviationDetectionService);
        deviationRepo = module.get(getRepositoryToken(DeviationDetectionEntity));
        shipmentDocRepo = module.get(getRepositoryToken(ShipmentDocumentEntity));
        parsedFieldsRepo = module.get(getRepositoryToken(DocumentParsedFieldEntity));
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('analyzeShipmentIfNeeded', () => {
        it('should return null when no parsed documents exist', async () => {
            shipmentDocRepo.find.mockResolvedValue([]);

            const result = await service.analyzeShipmentIfNeeded('ship-1');

            expect(result).toBeNull();
        });

        it('should return cached result when hash matches', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([mockField1]);

            const existingDetection = {
                id: 'det-existing',
                shipmentId: 'ship-1',
                status: 'completed',
                analysisType: 'cross_document',
            };
            deviationRepo.findOne.mockResolvedValue(existingDetection);

            const result = await service.analyzeShipmentIfNeeded('ship-1');

            expect(result!.id).toBe('det-existing');
            expect(result!.status).toBe('completed');
            expect(deviationRepo.create).not.toHaveBeenCalled();
        });

        it('should run new analysis when no cache hit', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument, mockDocument2]);
            parsedFieldsRepo.find.mockResolvedValue([]);
            deviationRepo.findOne.mockResolvedValue(null); // No cache

            const result = await service.analyzeShipmentIfNeeded('ship-1');

            expect(deviationRepo.create).toHaveBeenCalledTimes(1);
            expect(deviationRepo.save).toHaveBeenCalled();
            expect(result).toBeDefined();
            expect(result!.status).toBe('completed');
        });

        it('should default to cross_document analysis type', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([]);
            deviationRepo.findOne.mockResolvedValue(null);

            await service.analyzeShipmentIfNeeded('ship-1');

            const createArgs = deviationRepo.create.mock.calls[0][0];
            expect(createArgs.analysisType).toBe('cross_document');
        });

        it('should accept mentions analysis type', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([]);
            deviationRepo.findOne.mockResolvedValue(null);

            await service.analyzeShipmentIfNeeded('ship-1', 'mentions');

            const createArgs = deviationRepo.create.mock.calls[0][0];
            expect(createArgs.analysisType).toBe('mentions');
        });

        it('should set fallback summary when Gemini is not configured', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([]);
            deviationRepo.findOne.mockResolvedValue(null);

            const result = await service.analyzeShipmentIfNeeded('ship-1');

            expect(result!.aiSummary).toContain('not available');
            expect(result!.deviationsFound).toEqual([]);
            expect(result!.confidence).toBeNull();
        });
    });

    describe('forceAnalyzeShipment', () => {
        it('should return null when no parsed documents', async () => {
            shipmentDocRepo.find.mockResolvedValue([]);

            const result = await service.forceAnalyzeShipment('ship-1');

            expect(result).toBeNull();
        });

        it('should run analysis without checking cache', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([]);

            await service.forceAnalyzeShipment('ship-1');

            // findOne should not be called to check cache
            expect(deviationRepo.findOne).not.toHaveBeenCalled();
            expect(deviationRepo.create).toHaveBeenCalledTimes(1);
        });

        it('should include document metadata in detection record', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument, mockDocument2]);
            parsedFieldsRepo.find.mockResolvedValue([]);

            await service.forceAnalyzeShipment('ship-1');

            const createArgs = deviationRepo.create.mock.calls[0][0];
            expect(createArgs.documentsAnalyzed.length).toBe(2);
            expect(createArgs.documentsAnalyzed[0].id).toBe('doc-1');
            expect(createArgs.documentsAnalyzed[1].filename).toBe('com.pdf');
        });
    });

    describe('getDetectionResults', () => {
        it('should return single result when analysisType specified', async () => {
            const mockResult = { id: 'det-1', analysisType: 'cross_document' };
            deviationRepo.findOne.mockResolvedValue(mockResult);

            const result = await service.getDetectionResults('ship-1', 'cross_document') as any;

            expect(result.id).toBe('det-1');
            expect(deviationRepo.findOne).toHaveBeenCalledWith({
                where: { shipmentId: 'ship-1', analysisType: 'cross_document' },
                order: { createdAt: 'DESC' },
            });
        });

        it('should return grouped results when no analysisType specified', async () => {
            deviationRepo.find.mockResolvedValue([
                { id: 'det-1', analysisType: 'cross_document' },
                { id: 'det-2', analysisType: 'mentions' },
            ]);

            const result = await service.getDetectionResults('ship-1') as any;

            expect(result.crossDocument).toBeDefined();
            expect(result.crossDocument.id).toBe('det-1');
            expect(result.mentions).toBeDefined();
            expect(result.mentions.id).toBe('det-2');
        });

        it('should return null for missing analysis types', async () => {
            deviationRepo.find.mockResolvedValue([
                { id: 'det-1', analysisType: 'cross_document' },
            ]);

            const result = await service.getDetectionResults('ship-1') as any;

            expect(result.crossDocument).toBeDefined();
            expect(result.mentions).toBeNull();
        });

        it('should return nulls when no results exist', async () => {
            deviationRepo.find.mockResolvedValue([]);

            const result = await service.getDetectionResults('ship-1') as any;

            expect(result.crossDocument).toBeNull();
            expect(result.mentions).toBeNull();
        });
    });

    describe('document hash caching', () => {
        it('should query only Parsed documents', async () => {
            shipmentDocRepo.find.mockResolvedValue([]);

            await service.analyzeShipmentIfNeeded('ship-1');

            const findArgs = shipmentDocRepo.find.mock.calls[0][0];
            expect(findArgs.where.parseStatus).toBe('Parsed');
        });

        it('should query documents ordered by createdAt ASC', async () => {
            shipmentDocRepo.find.mockResolvedValue([]);

            await service.analyzeShipmentIfNeeded('ship-1');

            const findArgs = shipmentDocRepo.find.mock.calls[0][0];
            expect(findArgs.order.createdAt).toBe('ASC');
        });

        it('should generate different hashes for different analysis types', async () => {
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([]);
            deviationRepo.findOne.mockResolvedValue(null);

            // Run cross_document analysis
            await service.analyzeShipmentIfNeeded('ship-1', 'cross_document');
            const crossDocHash = deviationRepo.create.mock.calls[0][0].documentsHash;

            jest.clearAllMocks();
            shipmentDocRepo.find.mockResolvedValue([mockDocument]);
            parsedFieldsRepo.find.mockResolvedValue([]);
            deviationRepo.findOne.mockResolvedValue(null);
            deviationRepo.create.mockImplementation((data: any) => ({ id: 'det-2', ...data }));
            deviationRepo.save.mockImplementation((entity: any) => Promise.resolve(entity));

            // Run mentions analysis
            await service.analyzeShipmentIfNeeded('ship-1', 'mentions');
            const mentionsHash = deviationRepo.create.mock.calls[0][0].documentsHash;

            expect(crossDocHash).not.toBe(mentionsHash);
        });
    });
});
