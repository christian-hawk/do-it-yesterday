import { Test, TestingModule } from '@nestjs/testing';
import { SchemaConverterService } from './schema-converter.service';
import * as fs from 'fs';

jest.mock('fs');

describe('SchemaConverterService', () => {
    let service: SchemaConverterService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [SchemaConverterService],
        }).compile();

        service = module.get<SchemaConverterService>(SchemaConverterService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('hasSchema', () => {
        it('should return true for known document types', () => {
            expect(service.hasSchema('CertificateOfAnalysis')).toBe(true);
            expect(service.hasSchema('CertificateOfManufacture')).toBe(true);
            expect(service.hasSchema('LabReport')).toBe(true);
        });

        it('should return false for unknown document types', () => {
            expect(service.hasSchema('UnknownType')).toBe(false);
            expect(service.hasSchema('')).toBe(false);
        });

        it('should return true for all mapped document types', () => {
            const knownTypes = [
                'CertificateOfAnalysis',
                'CertificateOfConformance',
                'BatchCertificate',
                'CertificateOfCalibration',
                'FabricatorDeviation',
                'HealthGroupReleaseLetter',
                'LabDeviation',
                'ReceivingInspectionForm',
                'PhysicalInspectionPhoto',
                'PhysicalInspectionChecklist',
                'ClientInformationRecord',
                'MasterProductDatabase',
                'ApprovedCarrier',
                'FinishedProductSpecification',
            ];
            for (const type of knownTypes) {
                expect(service.hasSchema(type)).toBe(true);
            }
        });
    });

    describe('loadSchema', () => {
        it('should throw for unknown document type', async () => {
            let threw = false;
            try {
                await service.loadSchema('UnknownType');
            } catch (e) {
                threw = true;
                expect((e as Error).message).toContain('No schema defined');
            }
            expect(threw).toBe(true);
        });

        it('should throw when schema file does not exist', async () => {
            (fs.existsSync as jest.Mock).mockReturnValue(false);

            let threw = false;
            try {
                await service.loadSchema('CertificateOfAnalysis');
            } catch (e) {
                threw = true;
                expect((e as Error).message).toContain('Schema file not found');
            }
            expect(threw).toBe(true);
        });

        it('should return JSON Schema directly when $schema property exists', async () => {
            const jsonSchema = {
                $schema: 'https://json-schema.org/draft/2020-12/schema',
                type: 'object',
                properties: { name: { type: 'string' } },
            };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(jsonSchema));

            const result = await service.loadSchema('CertificateOfAnalysis');

            expect(result).toEqual(jsonSchema);
        });

        it('should return schema-like format when type and properties exist', async () => {
            const schemaLike = {
                type: 'object',
                properties: { name: { type: 'string' } },
            };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(schemaLike));

            const result = await service.loadSchema('CertificateOfAnalysis');

            expect(result).toEqual(schemaLike);
        });

        it('should convert OpenAPI format to JSON Schema', async () => {
            const openApiSchema = {
                info: { title: 'COA Schema' },
                components: {
                    schemas: {
                        CoaExtraction: {
                            type: 'object',
                            description: 'COA extraction schema',
                            properties: {
                                lotNumber: { type: 'string', example: 'LOT-001' },
                                quantity: { type: 'number', example: 100 },
                            },
                            required: ['lotNumber'],
                        },
                    },
                },
            };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(openApiSchema));

            const result = await service.loadSchema('CertificateOfAnalysis') as any;

            expect(result.$schema).toBe('https://json-schema.org/draft/2020-12/schema');
            expect(result.title).toBe('COA Schema');
            expect(result.type).toBe('object');
            expect(result.required).toEqual(['lotNumber']);
            // example fields should be removed
            expect(result.properties.lotNumber.example).toBeUndefined();
            expect(result.properties.lotNumber.type).toBe('string');
        });

        it('should throw for unrecognized schema format', async () => {
            const unrecognized = { foo: 'bar' };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(unrecognized));

            let threw = false;
            try {
                await service.loadSchema('CertificateOfAnalysis');
            } catch (e) {
                threw = true;
                expect((e as Error).message).toContain('Unrecognized schema format');
            }
            expect(threw).toBe(true);
        });

        it('should throw when OpenAPI schema name is not found', async () => {
            const openApiSchema = {
                info: { title: 'Test' },
                components: {
                    schemas: {
                        WrongName: { type: 'object' },
                    },
                },
            };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(openApiSchema));

            let threw = false;
            try {
                await service.loadSchema('CertificateOfAnalysis');
            } catch (e) {
                threw = true;
                expect((e as Error).message).toContain('not found in OpenAPI definition');
            }
            expect(threw).toBe(true);
        });

        it('should handle nested objects in OpenAPI conversion', async () => {
            const openApiSchema = {
                info: { title: 'Test' },
                components: {
                    schemas: {
                        CoaExtraction: {
                            type: 'object',
                            properties: {
                                address: {
                                    type: 'object',
                                    properties: {
                                        street: { type: 'string', example: '123 Main' },
                                        city: { type: 'string' },
                                    },
                                },
                            },
                        },
                    },
                },
            };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(openApiSchema));

            const result = await service.loadSchema('CertificateOfAnalysis') as any;

            expect(result.properties.address.properties.street.example).toBeUndefined();
            expect(result.properties.address.properties.street.type).toBe('string');
        });

        it('should handle array items in OpenAPI conversion', async () => {
            const openApiSchema = {
                info: { title: 'Test' },
                components: {
                    schemas: {
                        CoaExtraction: {
                            type: 'object',
                            properties: {
                                items: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            name: { type: 'string', example: 'Item 1' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            };
            (fs.existsSync as jest.Mock).mockReturnValue(true);
            (fs.readFileSync as jest.Mock).mockReturnValue(JSON.stringify(openApiSchema));

            const result = await service.loadSchema('CertificateOfAnalysis') as any;

            expect(result.properties.items.type).toBe('array');
            expect(result.properties.items.items.properties.name.example).toBeUndefined();
        });
    });
});
