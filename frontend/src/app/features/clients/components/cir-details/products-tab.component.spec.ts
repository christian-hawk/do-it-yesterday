import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductsTabComponent } from './products-tab.component';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { of } from 'rxjs';

describe('ProductsTabComponent - Size display', () => {
    let component: ProductsTabComponent;
    let fixture: ComponentFixture<ProductsTabComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ProductsTabComponent, HttpClientTestingModule],
            providers: [
                {
                    provide: ClientRecordsService,
                    useValue: {
                        getProductsForClient: () => of([]),
                        getProductOrganizationRolesBatch: () => of([]),
                    },
                },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(ProductsTabComponent);
        component = fixture.componentInstance;
    });

    it('should display size string when available', () => {
        component.products.set([
            { id: '1', productName: 'Drug A', size: '30 tablets' } as any,
        ]);
        component.isLoading.set(false);
        fixture.detectChanges();

        const sizeDiv = fixture.nativeElement.querySelector('.text-gray-600');
        expect(sizeDiv).toBeTruthy();
        expect(sizeDiv.textContent.trim()).toBe('30 tablets');
    });

    it('should hide size div when size is falsy', () => {
        component.products.set([
            { id: '2', productName: 'Drug B', size: null, dosageForm: 'Tablet' } as any,
        ]);
        component.isLoading.set(false);
        fixture.detectChanges();

        const rows = fixture.nativeElement.querySelectorAll('tr');
        const dataRow = rows[1];
        const dosageCell = dataRow?.querySelectorAll('td')[2];
        const sizeDiv = dosageCell?.querySelector('.text-gray-600');
        expect(sizeDiv).toBeNull();
    });
});
