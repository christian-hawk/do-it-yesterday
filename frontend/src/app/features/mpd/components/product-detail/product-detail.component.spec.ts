import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { provideMockStore } from '@ngrx/store/testing';
import { ProductDetailComponent } from './product-detail.component';

describe('ProductDetailComponent', () => {
    let component: ProductDetailComponent;
    let fixture: ComponentFixture<ProductDetailComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductDetailComponent, HttpClientTestingModule, RouterTestingModule],
            providers: [provideMockStore()],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductDetailComponent);
        component = fixture.componentInstance;
    });

    it('should have masterDocumentAndSpecifications tab with correct label', () => {
        const tab = component.tabs.find((t) => t.id === 'masterDocumentAndSpecifications');
        expect(tab).toBeTruthy();
        expect(tab!.label).toBe('Master Document and Specifications');
    });

    it('should have masterLabelsAndInserts tab with correct label', () => {
        const tab = component.tabs.find((t) => t.id === 'masterLabelsAndInserts');
        expect(tab).toBeTruthy();
        expect(tab!.label).toBe('Master Labels and Inserts');
    });
});
