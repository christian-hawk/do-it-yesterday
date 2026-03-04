import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { RouterTestingModule } from '@angular/router/testing';
import { of } from 'rxjs';
import { ProductMasterDatabaseComponent } from './product-master-database.component';
import { ProductService } from '@/app/core/services';

describe('ProductMasterDatabaseComponent - Size display and CSV', () => {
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
});
