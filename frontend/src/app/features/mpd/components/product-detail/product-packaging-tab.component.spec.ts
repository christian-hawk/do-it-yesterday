import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductPackagingTabComponent } from './product-packaging-tab.component';

describe('ProductPackagingTabComponent', () => {
    let component: ProductPackagingTabComponent;
    let fixture: ComponentFixture<ProductPackagingTabComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductPackagingTabComponent, HttpClientTestingModule],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductPackagingTabComponent);
        component = fixture.componentInstance;
        component.productId = 'test-id';
        fixture.detectChanges();
    });

    it('should render "Code" label when component loaded', () => {
        component.isLoading.set(false);
        component.components.set([
            {
                id: '1',
                productId: 'test-id',
                componentType: 'Insert',
                componentNumberCode: 'CODE-001',
                isCurrentVersion: true,
            } as any,
        ]);
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('Code');
        expect(text).not.toContain('Component Code');
    });
});
