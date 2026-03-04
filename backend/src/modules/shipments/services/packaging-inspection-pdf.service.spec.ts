import { PackagingInspectionPdfService } from './packaging-inspection-pdf.service';
import { ProductEntity } from '@qc/modules/products/entities/product.entity';

describe('PackagingInspectionPdfService - sizeWithUnit', () => {
    let service: PackagingInspectionPdfService;

    beforeEach(() => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        service = Object.create(PackagingInspectionPdfService.prototype);
        // Provide minimal mock for pdfGeneratorService used inside buildTemplateData
        (service as any).pdfGeneratorService = {
            formatSigningDateTime: jest.fn().mockReturnValue('03/03/2026'),
        };
    });

    it('should use product.size directly for sizeWithUnit', () => {
        const product = {
            productName: 'Drug C',
            size: '100 mL',
            dosageStrength: '50mg/mL',
            clientProductNumber: 'CLT-003',
        } as ProductEntity;

        const formData = {};
        const parsedData = {
            quantityReceived: '10',
            dinNpn: '02242893',
            lotNumber: 'LOT-001',
            expiryDate: '2027-01',
            labelCode: 'LC-001',
        };

        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
        const result = (service as any).buildTemplateData(product, formData, parsedData);

        expect(result.brandProductNameStrength).toContain('100 mL');
    });

    it('should default to N/A when size is null', () => {
        const product = {
            productName: 'Drug D',
            size: null,
            dosageStrength: null,
            clientProductNumber: 'CLT-004',
        } as unknown as ProductEntity;

        const formData = {};
        const parsedData = {
            quantityReceived: '5',
            dinNpn: '',
            lotNumber: 'LOT-002',
            expiryDate: '2027-06',
            labelCode: 'LC-002',
        };

        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
        const result = (service as any).buildTemplateData(product, formData, parsedData);

        expect(result.brandProductNameStrength).toContain('N/A');
    });
});
