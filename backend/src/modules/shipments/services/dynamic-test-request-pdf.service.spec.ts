import { DynamicTestRequestPdfService } from './dynamic-test-request-pdf.service';
import { ProductEntity } from '@qc/modules/products/entities/product.entity';

describe('DynamicTestRequestPdfService - perUnitSize', () => {
    let service: DynamicTestRequestPdfService;

    beforeEach(() => {
        // Instantiate with null deps - we only test private buildTemplateData via casting
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        service = Object.create(DynamicTestRequestPdfService.prototype);
    });

    it('should use product.size directly for perUnitSize', () => {
        const product = { size: '30 tablets', productName: 'Drug A' } as ProductEntity;

        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
        const result = (service as any).buildTemplateData(product, [], [], {}, '0', '0');

        expect(result.perUnitSize).toBe('30 tablets');
    });

    it('should default to N/A when size is null', () => {
        const product = { size: null, productName: 'Drug B' } as unknown as ProductEntity;

        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call
        const result = (service as any).buildTemplateData(product, [], [], {}, '0', '0');

        expect(result.perUnitSize).toBe('N/A');
    });
});
