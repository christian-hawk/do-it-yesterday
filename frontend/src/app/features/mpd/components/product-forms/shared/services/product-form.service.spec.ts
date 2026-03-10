import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductFormService } from './product-form.service';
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

describe('ProductFormService - Size field', () => {
    let service: ProductFormService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, HttpClientTestingModule],
            providers: [
                ProductFormService,
                { provide: ProductService, useValue: {} },
                { provide: ProductTestingRequirementsService, useValue: {} },
                { provide: ProductSampleRequirementsService, useValue: {} },
                { provide: ProductPreservativesService, useValue: {} },
                { provide: ProductProcessValidationsService, useValue: {} },
                { provide: ClientRecordsService, useValue: {} },
                { provide: ProductSpecificationsService, useValue: {} },
                { provide: ProductPackagingComponentsService, useValue: {} },
                { provide: BatchRecordsService, useValue: {} },
                { provide: DeviationsService, useValue: {} },
                { provide: ChangeControlFormsService, useValue: {} },
            ],
        });

        service = TestBed.inject(ProductFormService);
    });

    it('should create form with size as text control', () => {
        const form = service.createFullProductForm();

        expect(form.get('size')).toBeTruthy();
        form.get('size')!.setValue('500 mL');
        expect(form.get('size')!.value).toBe('500 mL');
    });

    it('should not have sizeUnit form control', () => {
        const form = service.createFullProductForm();

        expect(form.get('sizeUnit')).toBeNull();
    });

    it('should not have sizeUnitOptions property', () => {
        expect((service as any).sizeUnitOptions).toBeUndefined();
    });

    it('should validate size maxLength of 255', () => {
        const form = service.createFullProductForm();

        form.get('size')!.setValue('a'.repeat(256));
        expect(form.get('size')!.valid).toBeFalse();

        form.get('size')!.setValue('a'.repeat(255));
        expect(form.get('size')!.valid).toBeTrue();
    });

    it('should accept empty size', () => {
        const form = service.createFullProductForm();

        form.get('size')!.setValue('');
        expect(form.get('size')!.valid).toBeTrue();
    });
});

describe('ProductFormService - dosageForm field', () => {
    let service: ProductFormService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, HttpClientTestingModule],
            providers: [
                ProductFormService,
                { provide: ProductService, useValue: {} },
                { provide: ProductTestingRequirementsService, useValue: {} },
                { provide: ProductSampleRequirementsService, useValue: {} },
                { provide: ProductPreservativesService, useValue: {} },
                { provide: ProductProcessValidationsService, useValue: {} },
                { provide: ClientRecordsService, useValue: {} },
                { provide: ProductSpecificationsService, useValue: {} },
                { provide: ProductPackagingComponentsService, useValue: {} },
                { provide: BatchRecordsService, useValue: {} },
                { provide: DeviationsService, useValue: {} },
                { provide: ChangeControlFormsService, useValue: {} },
            ],
        });

        service = TestBed.inject(ProductFormService);
    });

    it('should create form with dosageForm as text control', () => {
        const form = service.createFullProductForm();

        expect(form.get('dosageForm')).toBeTruthy();
        form.get('dosageForm')!.setValue('Tablet');
        expect(form.get('dosageForm')!.value).toBe('Tablet');
    });

    it('should validate dosageForm maxLength of 30', () => {
        const form = service.createFullProductForm();

        form.get('dosageForm')!.setValue('a'.repeat(31));
        expect(form.get('dosageForm')!.valid).toBeFalse();

        form.get('dosageForm')!.setValue('a'.repeat(30));
        expect(form.get('dosageForm')!.valid).toBeTrue();
    });

    it('should validate dosageForm allows alphanumeric and special characters', () => {
        const form = service.createFullProductForm();

        form.get('dosageForm')!.setValue('Tablet500');
        expect(form.get('dosageForm')!.valid).toBeTrue();
    });

    it('should accept dosageForm with allowed special characters', () => {
        const form = service.createFullProductForm();

        form.get('dosageForm')!.setValue('Film-Coated');
        expect(form.get('dosageForm')!.valid).toBeTrue();
    });

    it('should accept dosageForm with spaces periods percent parentheses', () => {
        const form = service.createFullProductForm();

        form.get('dosageForm')!.setValue('Gel (2.5%)');
        expect(form.get('dosageForm')!.valid).toBeTrue();
    });

    it('should reject dosageForm with disallowed special characters', () => {
        const form = service.createFullProductForm();

        form.get('dosageForm')!.setValue('Tablet@!');
        expect(form.get('dosageForm')!.valid).toBeFalse();
    });

    it('should accept empty dosageForm', () => {
        const form = service.createFullProductForm();

        form.get('dosageForm')!.setValue('');
        expect(form.get('dosageForm')!.valid).toBeTrue();
    });

    it('should not have dosageFormOptions property', () => {
        expect((service as any).dosageFormOptions).toBeUndefined();
    });
});

describe('ProductFormService - productStatusOptions', () => {
    let service: ProductFormService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ReactiveFormsModule, HttpClientTestingModule],
            providers: [
                ProductFormService,
                { provide: ProductService, useValue: {} },
                { provide: ProductTestingRequirementsService, useValue: {} },
                { provide: ProductSampleRequirementsService, useValue: {} },
                { provide: ProductPreservativesService, useValue: {} },
                { provide: ProductProcessValidationsService, useValue: {} },
                { provide: ClientRecordsService, useValue: {} },
                { provide: ProductSpecificationsService, useValue: {} },
                { provide: ProductPackagingComponentsService, useValue: {} },
                { provide: BatchRecordsService, useValue: {} },
                { provide: DeviationsService, useValue: {} },
                { provide: ChangeControlFormsService, useValue: {} },
            ],
        });

        service = TestBed.inject(ProductFormService);
    });

    it('should have 4 options including placeholder', () => {
        expect(service.productStatusOptions.length).toBe(4);
    });

    it('should have "Select status" as first option with null value', () => {
        expect(service.productStatusOptions[0]).toEqual({ label: 'Select status', value: null });
    });

    it('should display labels in Title Case', () => {
        const labels = service.productStatusOptions.map(o => o.label);
        expect(labels).toContain('Active');
        expect(labels).toContain('Discontinued');
        expect(labels).toContain('On Hold');
    });

    it('should store enum values as option values', () => {
        const values = service.productStatusOptions.map(o => o.value).filter(Boolean) as string[];
        expect(values).toEqual(['ACTIVE', 'DISCONTINUED', 'ON_HOLD'] as string[]);
    });

    it('should not have old discontinuationStatusOptions', () => {
        expect((service as any).discontinuationStatusOptions).toBeUndefined();
    });
});
