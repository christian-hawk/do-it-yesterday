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
});
