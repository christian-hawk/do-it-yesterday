import { Test, TestingModule } from '@nestjs/testing';
import { PdfGeneratorService } from './pdf-generator.service';

// Mock puppeteer
const mockPdf = jest.fn().mockResolvedValue(Buffer.from('pdf-content'));
const mockSetContent = jest.fn().mockResolvedValue(undefined);
const mockNewPage = jest.fn().mockResolvedValue({
    setContent: mockSetContent,
    pdf: mockPdf,
});
const mockClose = jest.fn().mockResolvedValue(undefined);
const mockLaunch = jest.fn().mockResolvedValue({
    newPage: mockNewPage,
    close: mockClose,
});

jest.mock('puppeteer', () => {
    const obj = {
        launch: (...args: any[]) => mockLaunch(...args),
    };
    return {
        __esModule: true,
        default: obj,
        ...obj,
    };
});

describe('PdfGeneratorService', () => {
    let service: PdfGeneratorService;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [PdfGeneratorService],
        }).compile();

        service = module.get<PdfGeneratorService>(PdfGeneratorService);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('formatSigningDateTime', () => {
        it('should format date in en-US locale with time', () => {
            const date = new Date('2025-04-16T17:01:15.000Z');
            const result = service.formatSigningDateTime(date);

            // Should include date components
            expect(result).toContain('2025');
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(10);
        });

        it('should include AM/PM indicator', () => {
            const morning = new Date('2025-01-15T08:30:00.000Z');
            const result = service.formatSigningDateTime(morning);

            // Should contain AM or PM
            expect(result).toMatch(/AM|PM/);
        });
    });

    describe('generatePdfFromHtml', () => {
        it('should launch puppeteer with headless mode', async () => {
            await service.generatePdfFromHtml('<html><body>Test</body></html>');

            expect(mockLaunch).toHaveBeenCalledTimes(1);
            const launchArgs = mockLaunch.mock.calls[0][0];
            expect(launchArgs.headless).toBe(true);
            expect(launchArgs.args).toContain('--no-sandbox');
        });

        it('should set HTML content on page', async () => {
            const html = '<html><body><h1>Hello</h1></body></html>';
            await service.generatePdfFromHtml(html);

            expect(mockSetContent).toHaveBeenCalledWith(html, { waitUntil: 'networkidle0' });
        });

        it('should generate PDF with A4 format', async () => {
            await service.generatePdfFromHtml('<html></html>');

            expect(mockPdf).toHaveBeenCalledTimes(1);
            const pdfArgs = mockPdf.mock.calls[0][0];
            expect(pdfArgs.format).toBe('A4');
            expect(pdfArgs.printBackground).toBe(true);
        });

        it('should return a Buffer', async () => {
            const result = await service.generatePdfFromHtml('<html></html>');

            expect(Buffer.isBuffer(result)).toBe(true);
        });

        it('should close browser after generating PDF', async () => {
            await service.generatePdfFromHtml('<html></html>');

            expect(mockClose).toHaveBeenCalledTimes(1);
        });

        it('should close browser even when an error occurs', async () => {
            mockPdf.mockRejectedValueOnce(new Error('PDF generation failed'));

            let threw = false;
            try {
                await service.generatePdfFromHtml('<html></html>');
            } catch (e) {
                threw = true;
                expect((e as Error).message).toBe('PDF generation failed');
            }
            expect(threw).toBe(true);
            expect(mockClose).toHaveBeenCalledTimes(1);
        });
    });

    describe('generateSampleRequestHTML', () => {
        const sampleData = [
            {
                product: {
                    clientProductNumber: 'PROD-001',
                    productName: 'Aspirin 100mg',
                },
                sampleRequirements: [
                    {
                        qtyForFullTesting: 10,
                        qtyForIdTesting: 5,
                        qtyForQc: 3,
                        qtyForRetainsFull: 2,
                        qtyForOtherSamples: 1,
                        noteForTesting: '',
                        noteForQc: '',
                        noteForRetains: '',
                        noteForOtherSamples: '',
                    },
                ],
            },
        ];

        it('should include document number in HTML', () => {
            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('DOC-001');
        });

        it('should include product name in table rows', () => {
            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('Aspirin 100mg');
        });

        it('should include lot number', () => {
            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('LOT-123');
        });

        it('should include product code', () => {
            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('PROD-001');
        });

        it('should render N/A for empty data', () => {
            const emptyData = [
                {
                    product: {},
                    sampleRequirements: [{}],
                },
            ];

            const html = service.generateSampleRequestHTML(
                emptyData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('N/A');
        });

        it('should use default QC address when none provided', () => {
            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('Mississauga');
        });

        it('should use custom QC address when provided', () => {
            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
                '123 Custom St\nToronto, ON',
            );

            expect(html).toContain('123 Custom St');
            expect(html).toContain('Toronto');
        });

        it('should include signature block when signature data provided', () => {
            const signatureData = {
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'John Doe',
                signingReason: 'I approve',
                signingTime: new Date('2025-04-16T17:01:15.000Z'),
                signatureId: 'SIG-123-HASH',
            };

            const html = service.generateSampleRequestHTML(
                sampleData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
                'Q&C',
                null,
                signatureData,
            );

            expect(html).toContain('John Doe');
            expect(html).toContain('I approve');
            expect(html).toContain('SIG-123-HASH');
        });

        it('should handle items with no sample requirements', () => {
            const noReqData = [
                {
                    product: { productName: 'Test' },
                    sampleRequirements: [],
                },
            ];

            const html = service.generateSampleRequestHTML(
                noReqData,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            // Should still generate valid HTML without errors
            expect(html).toContain('Sample Request Form');
        });

        it('should include notes in special instructions when provided', () => {
            const dataWithNotes = [
                {
                    product: { productName: 'Test' },
                    sampleRequirements: [
                        {
                            qtyForTesting: 1,
                            noteForTesting: 'Keep refrigerated',
                            noteForQc: '',
                            noteForRetains: '',
                            noteForOtherSamples: '',
                        },
                    ],
                },
            ];

            const html = service.generateSampleRequestHTML(
                dataWithNotes,
                '2025-01-15',
                'DOC-001',
                'LOT-123',
            );

            expect(html).toContain('Keep refrigerated');
        });
    });

    describe('generateOverviewHTML', () => {
        const overviewData = {
            shipmentInfo: { 'Shipment ID': 'SHIP-001', 'Status': 'Active' },
            qcoReview: { 'Reviewer': 'Jane' },
            documentsProvided: { 'COA': 'Yes' },
            testingRequirements: { 'Lab Test': 'Required' },
            disposition: { 'Status': 'Pending' },
        };

        it('should include shipment ID in HTML', () => {
            const html = service.generateOverviewHTML('ship-1', overviewData);

            expect(html).toContain('ship-1');
        });

        it('should include all section titles', () => {
            const html = service.generateOverviewHTML('ship-1', overviewData);

            expect(html).toContain('Shipment Information');
            expect(html).toContain('Quality Control Officer');
            expect(html).toContain('Documents Provided');
            expect(html).toContain('Testing Requirements');
            expect(html).toContain('Disposition');
        });

        it('should include field values from overview data', () => {
            const html = service.generateOverviewHTML('ship-1', overviewData);

            expect(html).toContain('SHIP-001');
            expect(html).toContain('Active');
            expect(html).toContain('Jane');
        });

        it('should render N/A for null values', () => {
            const dataWithNulls = {
                shipmentInfo: { 'Status': null },
                qcoReview: {},
                documentsProvided: {},
                testingRequirements: {},
                disposition: {},
            };

            const html = service.generateOverviewHTML('ship-1', dataWithNulls);

            expect(html).toContain('N/A');
        });
    });

    describe('buildSignatureBlockHtml', () => {
        it('should return empty string when no signature data', () => {
            const result = service.buildSignatureBlockHtml(null);

            expect(result).toBe('');
        });

        it('should include signer name in output', () => {
            const result = service.buildSignatureBlockHtml({
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'Alice Smith',
                signingReason: 'Approval',
                signingTime: new Date('2025-01-15T10:00:00Z'),
                signatureId: 'HASH-ABC',
            });

            expect(result).toContain('Alice Smith');
        });

        it('should include signing reason', () => {
            const result = service.buildSignatureBlockHtml({
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'Alice',
                signingReason: 'Document Review',
                signingTime: new Date('2025-01-15T10:00:00Z'),
                signatureId: 'HASH-ABC',
            });

            expect(result).toContain('Document Review');
        });

        it('should include integrity hash', () => {
            const result = service.buildSignatureBlockHtml({
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'Alice',
                signingReason: 'Approval',
                signingTime: new Date('2025-01-15T10:00:00Z'),
                signatureId: 'F9D141B8F7C748A2',
            });

            expect(result).toContain('Integrity Hash');
            expect(result).toContain('F9D141B8F7C748A2');
        });

        it('should include version when provided', () => {
            const result = service.buildSignatureBlockHtml({
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'Alice',
                signingReason: 'Approval',
                signingTime: new Date('2025-01-15T10:00:00Z'),
                signatureId: 'HASH-ABC',
                version: 2,
            });

            expect(result).toContain('(v2)');
        });

        it('should include signature image', () => {
            const result = service.buildSignatureBlockHtml({
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'Alice',
                signingReason: 'Approval',
                signingTime: new Date('2025-01-15T10:00:00Z'),
                signatureId: 'HASH-ABC',
            });

            expect(result).toContain('https://example.com/sig.png');
        });

        it('should include signatureRecordId when provided', () => {
            const result = service.buildSignatureBlockHtml({
                signatureUrl: 'https://example.com/sig.png',
                signerName: 'Alice',
                signingReason: 'Approval',
                signingTime: new Date('2025-01-15T10:00:00Z'),
                signatureId: 'HASH-ABC',
                signatureRecordId: 'REC-001',
            } as any);

            expect(result).toContain('REC-001');
            expect(result).toContain('Signature ID');
        });
    });
});
