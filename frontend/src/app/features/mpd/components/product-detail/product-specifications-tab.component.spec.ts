import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductSpecificationsTabComponent } from './product-specifications-tab.component';

describe('ProductSpecificationsTabComponent', () => {
    let component: ProductSpecificationsTabComponent;
    let fixture: ComponentFixture<ProductSpecificationsTabComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductSpecificationsTabComponent, HttpClientTestingModule],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductSpecificationsTabComponent);
        component = fixture.componentInstance;
        component.productId = 'test-id';
        fixture.detectChanges();
    });

    it('should render "Document Number or Reference Number" label', () => {
        component.isLoading.set(false);
        component.specifications.set([
            { id: '1', productId: 'test-id', specificationType: 'Test', documentNumber: 'DOC-001' } as any,
        ]);
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Document Number or Reference Number');
    });

    it('should render "Revision Number" label when spec has revision', () => {
        component.isLoading.set(false);
        component.specifications.set([
            { id: '1', productId: 'test-id', specificationType: 'Test', documentNumber: 'DOC-001', revision: 'Rev. 01' } as any,
        ]);
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Revision Number');
    });

    it('should render "Batch Size" label when spec has relatedSpecQty', () => {
        component.isLoading.set(false);
        component.specifications.set([
            { id: '1', productId: 'test-id', specificationType: 'Test', documentNumber: 'DOC-001', relatedSpecQty: '800 kg' } as any,
        ]);
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Batch Size');
    });

    it('should not render "Revision Date" label', () => {
        component.isLoading.set(false);
        component.specifications.set([
            { id: '1', productId: 'test-id', specificationType: 'Test', documentNumber: 'DOC-001', revisionDate: '2024-01-15' } as any,
        ]);
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).not.toContain('Revision Date');
    });
});
