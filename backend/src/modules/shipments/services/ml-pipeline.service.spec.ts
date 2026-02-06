import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { MLPipelineService, MLProcessingRequest } from './ml-pipeline.service';
import { SchemaConverterService } from './schema-converter.service';

describe('MLPipelineService', () => {
    let service: MLPipelineService;
    let httpService: jest.Mocked<HttpService>;
    let schemaConverter: jest.Mocked<SchemaConverterService>;

    const mockRequest: MLProcessingRequest = {
        documentId: 'doc-123',
        storageUri: 's3://bucket/doc.pdf',
        documentType: 'CertificateOfAnalysis',
        callbackUrl: 'http://backend/callback',
    };

    function createService(overrides: Record<string, string> = {}) {
        const configMap: Record<string, string> = {
            ML_PIPELINE_ENDPOINT: 'http://ml-service/process',
            BACKEND_URL: 'http://backend',
            ...overrides,
        };
        return Test.createTestingModule({
            providers: [
                MLPipelineService,
                {
                    provide: ConfigService,
                    useValue: {
                        get: jest.fn((key: string) => configMap[key]),
                    },
                },
                {
                    provide: HttpService,
                    useValue: {
                        post: jest.fn(),
                    },
                },
                {
                    provide: SchemaConverterService,
                    useValue: {
                        loadSchema: jest.fn().mockResolvedValue({ type: 'object', properties: {} }),
                    },
                },
            ],
        }).compile();
    }

    beforeEach(async () => {
        const module: TestingModule = await createService();

        service = module.get<MLPipelineService>(MLPipelineService);
        httpService = module.get(HttpService);
        schemaConverter = module.get(SchemaConverterService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('constructor', () => {
        it('should throw when ML_PIPELINE_ENDPOINT is not set', async () => {
            let threw = false;
            try {
                await createService({ ML_PIPELINE_ENDPOINT: '' });
            } catch (e) {
                threw = true;
                expect((e as Error).message).toContain('ML_PIPELINE_ENDPOINT');
            }
            expect(threw).toBe(true);
        });

        it('should throw when BACKEND_URL is not set', async () => {
            let threw = false;
            try {
                await createService({ BACKEND_URL: '' });
            } catch (e) {
                threw = true;
                expect((e as Error).message).toContain('BACKEND_URL');
            }
            expect(threw).toBe(true);
        });
    });

    describe('processDocument', () => {
        it('should return mock response for localhost endpoint', async () => {
            const module = await createService({ ML_PIPELINE_ENDPOINT: 'http://localhost:5000/process' });
            const localService = module.get<MLPipelineService>(MLPipelineService);

            const result = await localService.processDocument(mockRequest);

            expect(result.status).toBe('PENDING');
            expect(result.jobId).toContain('mock-job-');
            expect(result.message).toContain('Mock');
        });

        it('should send request to ML endpoint', async () => {
            httpService.post.mockReturnValue(
                of({ data: { jobId: 'job-456', status: 'PENDING' } } as any),
            );

            const result = await service.processDocument(mockRequest);

            expect(httpService.post).toHaveBeenCalledTimes(1);
            expect(result.jobId).toBe('job-456');
            expect(result.status).toBe('PENDING');
        });

        it('should load schema from converter', async () => {
            httpService.post.mockReturnValue(
                of({ data: { jobId: 'job-1', status: 'PENDING' } } as any),
            );

            await service.processDocument(mockRequest);

            expect(schemaConverter.loadSchema).toHaveBeenCalledWith('CertificateOfAnalysis');
        });

        it('should send correct payload to ML endpoint', async () => {
            httpService.post.mockReturnValue(
                of({ data: { jobId: 'j', status: 'PENDING' } } as any),
            );

            await service.processDocument(mockRequest);

            const callArgs = httpService.post.mock.calls[0];
            expect(callArgs[0]).toBe('http://ml-service/process');
            const payload = callArgs[1] as any;
            expect(payload.file_url).toBe('s3://bucket/doc.pdf');
            expect(payload.callback_url).toBe('http://backend/callback');
            expect(payload.extraction_schema).toBeDefined();
        });

        it('should fall back to mock response on HTTP error', async () => {
            httpService.post.mockReturnValue(
                throwError(() => ({ message: 'Network error', response: { status: 500, data: 'fail' } })),
            );

            const result = await service.processDocument(mockRequest);

            expect(result.status).toBe('PENDING');
            expect(result.jobId).toContain('mock-job-');
        });
    });

    describe('processDocumentWithCustomSchema', () => {
        it('should use custom schema instead of loading from converter', async () => {
            httpService.post.mockReturnValue(
                of({ data: { jobId: 'j', status: 'PENDING' } } as any),
            );
            const customSchema = { type: 'object', properties: { custom: { type: 'string' } } };

            await service.processDocumentWithCustomSchema(mockRequest, customSchema);

            expect(schemaConverter.loadSchema).not.toHaveBeenCalled();
            const payload = httpService.post.mock.calls[0][1] as any;
            expect(payload.extraction_schema).toEqual(customSchema);
        });

        it('should return mock response for localhost endpoint', async () => {
            const module = await createService({ ML_PIPELINE_ENDPOINT: 'http://localhost:5000/process' });
            const localService = module.get<MLPipelineService>(MLPipelineService);

            const result = await localService.processDocumentWithCustomSchema(mockRequest, {});

            expect(result.status).toBe('PENDING');
            expect(result.jobId).toContain('mock-job-');
        });
    });

    describe('loadAndEnrichSchema', () => {
        it('should merge enrichment data with base schema', async () => {
            schemaConverter.loadSchema.mockResolvedValue({
                type: 'object',
                properties: { field1: { type: 'string' } },
            });

            const result = await service.loadAndEnrichSchema('CertificateOfAnalysis', {
                additionalContext: 'test',
            }) as any;

            expect(result.type).toBe('object');
            expect(result.additionalContext).toBe('test');
        });
    });

    describe('getCallbackUrl', () => {
        it('should generate callback URL without oldDocumentId', () => {
            const url = service.getCallbackUrl('ship-1', 'doc-1');

            expect(url).toBe('http://backend/api/v1/shipments/ship-1/documents/doc-1/ml-callback');
        });

        it('should include oldDocumentId as query param', () => {
            const url = service.getCallbackUrl('ship-1', 'doc-1', 'old-doc-1');

            expect(url).toContain('?oldDocumentId=old-doc-1');
        });

        it('should URL-encode oldDocumentId', () => {
            const url = service.getCallbackUrl('ship-1', 'doc-1', 'doc with spaces');

            expect(url).toContain('?oldDocumentId=doc%20with%20spaces');
        });
    });

    describe('validateCallbackPayload', () => {
        it('should return true for valid COMPLETED payload', () => {
            expect(service.validateCallbackPayload({ jobId: 'j1', status: 'COMPLETED' })).toBe(true);
        });

        it('should return true for valid FAILED payload', () => {
            expect(service.validateCallbackPayload({ jobId: 'j1', status: 'FAILED' })).toBe(true);
        });

        it('should return false for PENDING status', () => {
            expect(service.validateCallbackPayload({ jobId: 'j1', status: 'PENDING' })).toBe(false);
        });

        it('should return false for missing jobId', () => {
            expect(service.validateCallbackPayload({ status: 'COMPLETED' })).toBe(false);
        });

        it('should return false for null payload', () => {
            expect(service.validateCallbackPayload(null)).toBeFalsy();
        });

        it('should return false for undefined payload', () => {
            expect(service.validateCallbackPayload(undefined)).toBeFalsy();
        });
    });
});
