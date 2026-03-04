import { ReleaseDetailComponent } from './release-detail.component';

describe('ReleaseDetailComponent - Size formatting', () => {
    let component: ReleaseDetailComponent;

    beforeEach(() => {
        component = Object.create(ReleaseDetailComponent.prototype);
    });

    it('should append size to formatted product name', () => {
        (component as any).shipment = {
            product: {
                id: '1',
                productName: 'Drug A',
                size: '500 mL',
            },
        };

        const result = component.getFieldValue({
            label: 'Product Name',
            useProduct: true,
            productField: 'productName',
        });

        expect(result).toBe('Drug A 500 mL');
    });

    it('should not append anything when size is null', () => {
        (component as any).shipment = {
            product: {
                id: '2',
                productName: 'Drug B',
                size: null,
            },
        };

        const result = component.getFieldValue({
            label: 'Product Name',
            useProduct: true,
            productField: 'productName',
        });

        expect(result).toBe('Drug B');
    });
});
