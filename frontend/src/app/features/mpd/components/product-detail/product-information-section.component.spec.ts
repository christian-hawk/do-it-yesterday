import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductInformationSectionComponent } from './product-information-section.component';

describe('ProductInformationSectionComponent - Size display', () => {
    let component: ProductInformationSectionComponent;
    let fixture: ComponentFixture<ProductInformationSectionComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductInformationSectionComponent, HttpClientTestingModule],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductInformationSectionComponent);
        component = fixture.componentInstance;
    });

    it('should display size string directly', () => {
        component.product = { size: '500 mL' } as any;
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('500 mL');
    });

    it('should display "Not specified" when size is null', () => {
        component.product = { size: null, productName: 'Drug A' } as any;
        fixture.detectChanges();

        const sizeLabel = fixture.nativeElement.querySelector('div');
        expect(fixture.nativeElement.textContent).toContain('Not specified');
    });

    it('should not render sizeUnit anywhere', () => {
        component.product = { size: '500 mL' } as any;
        fixture.detectChanges();

        const html = fixture.nativeElement.innerHTML;
        expect(html).not.toContain('sizeUnit');
    });
});
