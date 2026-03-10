import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ProductsTabComponent } from './products-tab.component';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { of } from 'rxjs';

describe('ProductsTabComponent', () => {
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

    describe('status badge display', () => {
        it('should show green badge with "Active" for ACTIVE status', () => {
            component.products.set([
                { id: '1', productName: 'Drug A', discontinuationStatus: 'ACTIVE' } as any,
            ]);
            component.isLoading.set(false);
            fixture.detectChanges();

            const badge = fixture.nativeElement.querySelector('.bg-green-100');
            expect(badge).toBeTruthy();
            expect(badge.textContent.trim()).toBe('Active');
        });

        it('should show red badge with "Discontinued" for DISCONTINUED status', () => {
            component.products.set([
                { id: '2', productName: 'Drug B', discontinuationStatus: 'DISCONTINUED' } as any,
            ]);
            component.isLoading.set(false);
            fixture.detectChanges();

            const badge = fixture.nativeElement.querySelector('.bg-red-100');
            expect(badge).toBeTruthy();
            expect(badge.textContent.trim()).toBe('Discontinued');
        });

        it('should show yellow badge with "On Hold" for ON_HOLD status', () => {
            component.products.set([
                { id: '3', productName: 'Drug C', discontinuationStatus: 'ON_HOLD' } as any,
            ]);
            component.isLoading.set(false);
            fixture.detectChanges();

            const badge = fixture.nativeElement.querySelector('.bg-yellow-100');
            expect(badge).toBeTruthy();
            expect(badge.textContent.trim()).toBe('On Hold');
        });
    });

    describe('getStatusBadgeClass', () => {
        it('should return red classes for DISCONTINUED', () => {
            expect(component.getStatusBadgeClass('DISCONTINUED')).toBe('bg-red-100 text-red-800');
        });

        it('should return yellow classes for ON_HOLD', () => {
            expect(component.getStatusBadgeClass('ON_HOLD')).toBe('bg-yellow-100 text-yellow-800');
        });

        it('should return green classes for ACTIVE', () => {
            expect(component.getStatusBadgeClass('ACTIVE')).toBe('bg-green-100 text-green-800');
        });

        it('should return green classes for null/undefined', () => {
            expect(component.getStatusBadgeClass(null)).toBe('bg-green-100 text-green-800');
            expect(component.getStatusBadgeClass(undefined)).toBe('bg-green-100 text-green-800');
        });
    });
});
