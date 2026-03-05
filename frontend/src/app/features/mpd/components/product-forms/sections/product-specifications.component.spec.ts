import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductSpecificationsComponent } from './product-specifications.component';

describe('ProductSpecificationsComponent', () => {
    let component: ProductSpecificationsComponent;
    let fixture: ComponentFixture<ProductSpecificationsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductSpecificationsComponent, HttpClientTestingModule],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductSpecificationsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should have exactly 6 specification types with correct values', () => {
        const expectedValues = [
            'Finished Product Specification',
            'Bulk Specification',
            'Confirmatory Specification',
            'Master Manufacturing Document',
            'Master Packaging Document',
            'Master Formula',
        ];

        expect(component.specificationTypes.length).toBe(6);
        expect(component.specificationTypes.map((t) => t.value)).toEqual(expectedValues);
    });

    it('should render "Master Document and Specifications" as section header', () => {
        const header = fixture.nativeElement.querySelector('h3');
        expect(header.textContent).toContain('Master Document and Specifications');
    });

    it('should render "Document Number or Ref. Number" as table header', () => {
        const headers = fixture.nativeElement.querySelectorAll('th');
        const headerTexts = Array.from(headers).map((h: any) => h.textContent.trim());
        expect(headerTexts).toContain('Document Number or Ref. Number');
    });
});
