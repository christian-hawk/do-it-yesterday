import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ProductRegulatorySectionComponent } from './product-regulatory-section.component';

describe('ProductRegulatorySectionComponent', () => {
    let component: ProductRegulatorySectionComponent;
    let fixture: ComponentFixture<ProductRegulatorySectionComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductRegulatorySectionComponent],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductRegulatorySectionComponent);
        component = fixture.componentInstance;
    });

    describe('getStatusLabel', () => {
        it('should return "Active" for ACTIVE status', () => {
            expect(component.getStatusLabel('ACTIVE')).toBe('Active');
        });

        it('should return "Discontinued" for DISCONTINUED status', () => {
            expect(component.getStatusLabel('DISCONTINUED')).toBe('Discontinued');
        });

        it('should return "On Hold" for ON_HOLD status', () => {
            expect(component.getStatusLabel('ON_HOLD')).toBe('On Hold');
        });

        it('should return "Active" for undefined status', () => {
            expect(component.getStatusLabel(undefined)).toBe('Active');
        });
    });

    describe('getStatusSeverity', () => {
        it('should return success for ACTIVE', () => {
            expect(component.getStatusSeverity('ACTIVE')).toBe('success');
        });

        it('should return danger for DISCONTINUED', () => {
            expect(component.getStatusSeverity('DISCONTINUED')).toBe('danger');
        });

        it('should return warning for ON_HOLD', () => {
            expect(component.getStatusSeverity('ON_HOLD')).toBe('warning');
        });
    });

    describe('template labels', () => {
        it('should display "Product Status" label', () => {
            component.product = { discontinuationStatus: 'ACTIVE' } as any;
            fixture.detectChanges();

            const text = fixture.nativeElement.textContent;
            expect(text).toContain('Product Status');
        });

        it('should display "Product Status Notes" when notes exist', () => {
            component.product = {
                discontinuationStatus: 'ACTIVE',
                discontinuationNotes: 'Some notes',
            } as any;
            fixture.detectChanges();

            const text = fixture.nativeElement.textContent;
            expect(text).toContain('Product Status Notes');
        });

        it('should not display "Current Status Notes" label', () => {
            component.product = { discontinuationStatus: 'ACTIVE' } as any;
            fixture.detectChanges();

            const text = fixture.nativeElement.textContent;
            expect(text).not.toContain('Current Status Notes');
        });
    });
});
