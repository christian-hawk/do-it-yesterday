import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductPackagingComponentsComponent } from './product-packaging-components.component';

describe('ProductPackagingComponentsComponent', () => {
    let component: ProductPackagingComponentsComponent;
    let fixture: ComponentFixture<ProductPackagingComponentsComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductPackagingComponentsComponent, HttpClientTestingModule],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductPackagingComponentsComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should have exactly 7 component types with correct values', () => {
        const expectedValues = [
            'Primary Label \u2013 Front',
            'Primary Label \u2013 Back',
            'Secondary Label \u2013 Front',
            'Secondary Label \u2013 Back',
            'Insert',
            'French Insert',
            'Other Component',
        ];

        expect(component.componentTypes.length).toBe(7);
        expect(component.componentTypes.map((t) => t.value)).toEqual(expectedValues);
    });

    it('should render "Master Labels and Inserts" as section header', () => {
        const header = fixture.nativeElement.querySelector('h3');
        expect(header.textContent).toContain('Master Labels and Inserts');
    });

    it('should render "Code" as table header', () => {
        const headers = fixture.nativeElement.querySelectorAll('th');
        const headerTexts = Array.from(headers).map((h: any) => h.textContent.trim());
        expect(headerTexts).toContain('Code');
        expect(headerTexts).not.toContain('Component Code');
    });

    it('should use correct terminology in delete confirmation', () => {
        const confirmSpy = spyOn(component['confirmationService'], 'confirm');
        component.deferSave = true;
        component.deleteComponent({ id: '1', componentType: 'Insert' } as any);
        expect(confirmSpy).toHaveBeenCalledWith(
            jasmine.objectContaining({
                message: 'Are you sure you want to delete "Insert"?',
            }),
        );
    });
});
