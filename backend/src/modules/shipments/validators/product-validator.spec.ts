import { ProductValidator } from './product-validator';
import { ProductService } from '@qc/modules/products/services/products.service';

jest.mock('@qc/modules/products/services/products.service', () => ({
    ProductService: jest.fn().mockImplementation(() => ({
        findOne: jest.fn(),
    })),
}));

describe('ProductValidator - validatePackageSize', () => {
    let validator: ProductValidator;
    let productsService: any;

    beforeEach(() => {
        productsService = { findOne: jest.fn() };
        validator = new ProductValidator(productsService as unknown as ProductService);
    });

    it('should validate using size string directly without sizeUnit', async () => {
        productsService.findOne.mockResolvedValue({
            productName: 'Test Drug',
            size: '10 vials',
        });

        const result = await validator.validatePackageSize('prod-1', '10 vials');

        expect(result.isValid).toBe(true);
    });

    it('should return low confidence when size is null', async () => {
        productsService.findOne.mockResolvedValue({
            productName: 'Test Drug',
            size: null,
        });

        const result = await validator.validatePackageSize('prod-1', '10 vials');

        expect(result.isValid).toBe(false);
        expect(result.confidence).toBe('low');
        expect(result.issues[0].field).toBe('package_size');
        expect(result.issues[0].message).toContain('No package size information');
    });

    it('should detect mismatch between MPD size and parsed value', async () => {
        productsService.findOne.mockResolvedValue({
            productName: 'Test Drug',
            size: '500 mL bottle',
        });

        const result = await validator.validatePackageSize('prod-1', '10 vials');

        expect(result.isValid).toBe(false);
    });
});
