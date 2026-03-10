import { ProductEntity } from './product.entity';

describe('ProductEntity', () => {
    let product: ProductEntity;

    beforeEach(() => {
        product = new ProductEntity();
    });

    describe('size field', () => {
        it('should accept a free-text string value', () => {
            product.size = '500 mL';

            expect(product.size).toBe('500 mL');
        });

        it('should accept decimal values in text', () => {
            product.size = '0.5 mL syringe';

            expect(product.size).toBe('0.5 mL syringe');
        });

        it('should accept complex size descriptions', () => {
            product.size = '30 tablets per blister pack';

            expect(product.size).toBe('30 tablets per blister pack');
        });

        it('should accept null', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            product.size = null as any;

            expect(product.size).toBeNull();
        });
    });

    describe('sizeUnit removal', () => {
        it('should not have a sizeUnit property', () => {
            expect('sizeUnit' in product).toBe(false);
            expect((product as any).sizeUnit).toBeUndefined();
        });
    });

    describe('dosageForm field', () => {
        it('should accept a free-text string value', () => {
            product.dosageForm = 'Tablet';

            expect(product.dosageForm).toBe('Tablet');
        });

        it('should accept alphanumeric values', () => {
            product.dosageForm = 'Capsule500';

            expect(product.dosageForm).toBe('Capsule500');
        });

        it('should accept values with spaces and hyphens', () => {
            product.dosageForm = 'Film-Coated Tablet';

            expect(product.dosageForm).toBe('Film-Coated Tablet');
        });

        it('should accept values with special characters', () => {
            product.dosageForm = 'Gel (2.5%)';

            expect(product.dosageForm).toBe('Gel (2.5%)');
        });

        it('should accept null', () => {
            product.dosageForm = null as any;

            expect(product.dosageForm).toBeNull();
        });
    });
});
