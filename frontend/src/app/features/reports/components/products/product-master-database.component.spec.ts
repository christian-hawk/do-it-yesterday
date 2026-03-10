import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ProductMasterDatabaseComponent } from './product-master-database.component';
import { ProductService } from '@/app/core/services';

describe('ProductMasterDatabaseComponent', () => {
    let component: ProductMasterDatabaseComponent;
    let fixture: ComponentFixture<ProductMasterDatabaseComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [
                ProductMasterDatabaseComponent,
                ReactiveFormsModule,
                HttpClientTestingModule,
                RouterTestingModule,
            ],
            providers: [
                {
                    provide: ProductService,
                    useValue: {
                        getAllProducts: () => of([]),
                    },
                },
            ],
            schemas: [CUSTOM_ELEMENTS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductMasterDatabaseComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should display size as text in table', () => {
        component.filteredProducts.set([
            { id: '1', productName: 'Drug A', size: '500 mL' } as any,
        ]);
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent;
        expect(text).toContain('500 mL');
    });

    it('should not include Size Unit column in CSV headers', () => {
        component.filteredProducts.set([
            { id: '1', productName: 'Drug A', size: '500 mL' } as any,
        ]);

        const createObjectURLSpy = spyOn(window.URL, 'createObjectURL').and.returnValue('blob:fake');
        const revokeObjectURLSpy = spyOn(window.URL, 'revokeObjectURL');

        component.exportToCsv();

        const blobArg = createObjectURLSpy.calls.mostRecent().args[0] as Blob;
        const reader = new FileReader();
        reader.readAsText(blobArg);

        return new Promise<void>((resolve) => {
            reader.onload = () => {
                const csvContent = reader.result as string;
                const headerLine = csvContent.split('\n')[0];
                expect(headerLine).toContain('Size');
                expect(headerLine).not.toContain('Size Unit');
                resolve();
            };
        });
    });

    it('should export size as single column in CSV', () => {
        component.filteredProducts.set([
            { id: '1', productName: 'Drug A', size: '500 mL', dosageForm: 'Tablet' } as any,
        ]);

        const createObjectURLSpy = spyOn(window.URL, 'createObjectURL').and.returnValue('blob:fake');
        spyOn(window.URL, 'revokeObjectURL');

        component.exportToCsv();

        const blobArg = createObjectURLSpy.calls.mostRecent().args[0] as Blob;
        const reader = new FileReader();
        reader.readAsText(blobArg);

        return new Promise<void>((resolve) => {
            reader.onload = () => {
                const csvContent = reader.result as string;
                const dataLine = csvContent.split('\n')[1];
                expect(dataLine).toContain('500 mL');
                resolve();
            };
        });
    });

    describe('status filter', () => {
        const activeProduct = {
            id: '1', productName: 'Active Drug',
            discontinuationStatus: 'ACTIVE', isReworked: false,
        } as any;
        const discontinuedProduct = {
            id: '2', productName: 'Old Drug',
            discontinuationStatus: 'DISCONTINUED', isReworked: false,
        } as any;
        const onHoldProduct = {
            id: '3', productName: 'Paused Drug',
            discontinuationStatus: 'ON_HOLD', isReworked: false,
        } as any;

        beforeEach(() => {
            component.products.set([activeProduct, discontinuedProduct, onHoldProduct]);
        });

        it('should filter active products by explicit ACTIVE status', () => {
            component.filterForm.patchValue({ status: 'active' });
            const names = component.filteredProducts().map(p => p.productName);
            expect(names).toContain('Active Drug');
            expect(names).not.toContain('Old Drug');
            expect(names).not.toContain('Paused Drug');
        });

        it('should filter discontinued products by DISCONTINUED status', () => {
            component.filterForm.patchValue({ status: 'discontinued' });
            const names = component.filteredProducts().map(p => p.productName);
            expect(names).toContain('Old Drug');
            expect(names).not.toContain('Active Drug');
        });

        it('should filter on-hold products by ON_HOLD status', () => {
            component.filterForm.patchValue({ status: 'on_hold' });
            const names = component.filteredProducts().map(p => p.productName);
            expect(names).toContain('Paused Drug');
            expect(names).not.toContain('Active Drug');
        });
    });

    describe('discontinued count', () => {
        it('should count only DISCONTINUED products', () => {
            component.filteredProducts.set([
                { discontinuationStatus: 'ACTIVE' } as any,
                { discontinuationStatus: 'DISCONTINUED' } as any,
                { discontinuationStatus: 'ON_HOLD' } as any,
            ]);
            expect(component.discontinuedProducts()).toBe(1);
        });
    });

    describe('CSV export - Product Status', () => {
        it('should use Product Status header instead of Discontinuation Status', () => {
            component.filteredProducts.set([
                { id: '1', productName: 'Drug', discontinuationStatus: 'ACTIVE' } as any,
            ]);

            const createObjectURLSpy = spyOn(window.URL, 'createObjectURL').and.returnValue('blob:fake');
            spyOn(window.URL, 'revokeObjectURL');

            component.exportToCsv();

            const blobArg = createObjectURLSpy.calls.mostRecent().args[0] as Blob;
            const reader = new FileReader();
            reader.readAsText(blobArg);

            return new Promise<void>((resolve) => {
                reader.onload = () => {
                    const csvContent = reader.result as string;
                    const headerLine = csvContent.split('\n')[0];
                    expect(headerLine).toContain('Product Status');
                    expect(headerLine).not.toContain('Discontinuation Status');
                    resolve();
                };
            });
        });

        it('should export Title Case status labels in CSV data', () => {
            component.filteredProducts.set([
                { id: '1', productName: 'Drug A', discontinuationStatus: 'ON_HOLD' } as any,
            ]);

            const createObjectURLSpy = spyOn(window.URL, 'createObjectURL').and.returnValue('blob:fake');
            spyOn(window.URL, 'revokeObjectURL');

            component.exportToCsv();

            const blobArg = createObjectURLSpy.calls.mostRecent().args[0] as Blob;
            const reader = new FileReader();
            reader.readAsText(blobArg);

            return new Promise<void>((resolve) => {
                reader.onload = () => {
                    const csvContent = reader.result as string;
                    const dataLine = csvContent.split('\n')[1];
                    expect(dataLine).toContain('On Hold');
                    resolve();
                };
            });
        });
    });
});
