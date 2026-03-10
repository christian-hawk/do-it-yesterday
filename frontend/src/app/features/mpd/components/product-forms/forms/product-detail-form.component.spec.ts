import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ProductDetailFormComponent } from './product-detail-form.component';
import { ProductService } from '@/app/core/services/product.service';
import { ProductTestingRequirementsService } from '@/app/core/services/product-testing-requirements.service';
import { ProductSampleRequirementsService } from '@/app/core/services/product-sample-requirements.service';
import { ProductPreservativesService } from '@/app/core/services/product-preservatives.service';
import { ProductProcessValidationsService } from '@/app/core/services/product-process-validations.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { ProductSpecificationsService } from '@/app/core/services/product-specifications.service';
import { ProductPackagingComponentsService } from '@/app/core/services/product-packaging-components.service';
import { BatchRecordsService } from '@/app/core/services/batch-records.service';
import { DeviationsService } from '@/app/core/services/deviations.service';
import { ChangeControlFormsService } from '@/app/core/services/change-control-forms.service';

describe('ProductDetailFormComponent - Size field', () => {
    let component: ProductDetailFormComponent;
    let fixture: ComponentFixture<ProductDetailFormComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                ProductDetailFormComponent,
                ReactiveFormsModule,
                HttpClientTestingModule,
            ],
            providers: [
                { provide: ProductService, useValue: {} },
                { provide: ProductTestingRequirementsService, useValue: {} },
                { provide: ProductSampleRequirementsService, useValue: {} },
                { provide: ProductPreservativesService, useValue: {} },
                { provide: ProductProcessValidationsService, useValue: {} },
                { provide: ClientRecordsService, useValue: { getAllClientRecords: () => of([]) } },
                { provide: ProductSpecificationsService, useValue: {} },
                { provide: ProductPackagingComponentsService, useValue: {} },
                { provide: BatchRecordsService, useValue: {} },
                { provide: DeviationsService, useValue: {} },
                { provide: ChangeControlFormsService, useValue: {} },
            ],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductDetailFormComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should render text input for size field', () => {
        const sizeInput = fixture.nativeElement.querySelector('input[formControlName="size"]');
        expect(sizeInput).toBeTruthy();
    });

    it('should not render size unit dropdown', () => {
        const sizeUnitDropdown = fixture.nativeElement.querySelector('p-dropdown[formControlName="sizeUnit"]');
        expect(sizeUnitDropdown).toBeNull();
    });

    it('should show placeholder with examples', () => {
        const sizeInput = fixture.nativeElement.querySelector('input[formControlName="size"]');
        expect(sizeInput?.placeholder).toContain('500 mL');
        expect(sizeInput?.placeholder).toContain('30 tablets');
    });
});

describe('ProductDetailFormComponent - dosageForm field', () => {
    let component: ProductDetailFormComponent;
    let fixture: ComponentFixture<ProductDetailFormComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                ProductDetailFormComponent,
                ReactiveFormsModule,
                HttpClientTestingModule,
            ],
            providers: [
                { provide: ProductService, useValue: {} },
                { provide: ProductTestingRequirementsService, useValue: {} },
                { provide: ProductSampleRequirementsService, useValue: {} },
                { provide: ProductPreservativesService, useValue: {} },
                { provide: ProductProcessValidationsService, useValue: {} },
                { provide: ClientRecordsService, useValue: { getAllClientRecords: () => of([]) } },
                { provide: ProductSpecificationsService, useValue: {} },
                { provide: ProductPackagingComponentsService, useValue: {} },
                { provide: BatchRecordsService, useValue: {} },
                { provide: DeviationsService, useValue: {} },
                { provide: ChangeControlFormsService, useValue: {} },
            ],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductDetailFormComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should render text input for dosageForm field', () => {
        const dosageInput = fixture.nativeElement.querySelector('input[formControlName="dosageForm"]');
        expect(dosageInput).toBeTruthy();
    });

    it('should not render dosageForm dropdown', () => {
        const dosageDropdown = fixture.nativeElement.querySelector('p-dropdown[formControlName="dosageForm"]');
        expect(dosageDropdown).toBeNull();
    });

    it('should show placeholder with examples', () => {
        const dosageInput = fixture.nativeElement.querySelector('input[formControlName="dosageForm"]');
        expect(dosageInput?.placeholder).toContain('Film-Coated');
        expect(dosageInput?.placeholder).toContain('Tablet');
        expect(dosageInput?.placeholder).toContain('Capsule');
    });
});
