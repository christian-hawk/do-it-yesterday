import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ReleaseListComponent } from './release-list.component';
import { PermissionsService } from '@/app/shared/services/permissions.service';
import { APP_CONFIG } from '@environments/environment';

describe('ReleaseListComponent', () => {
    let component: ReleaseListComponent;
    let fixture: ComponentFixture<ReleaseListComponent>;
    let httpMock: HttpTestingController;
    const apiUrl = APP_CONFIG.apiUrl;

    const mockShipments = [
        {
            id: 'ship-1',
            customerName: 'Acme Corp',
            shipmentRef: 'DAP-001',
            lotNumbers: ['LOT-A', 'LOT-B'],
            createdAt: '2025-06-15T10:00:00Z',
            isDraft: true,
            progressPercent: 10,
            projectStatus: 'Draft',
        },
        {
            id: 'ship-2',
            customerName: 'Beta Industries',
            shipmentRef: 'DAP-002',
            lotNumbers: ['LOT-C'],
            createdAt: '2025-07-20T14:30:00Z',
            isDraft: false,
            progressPercent: 50,
            projectStatus: 'In Progress',
        },
        {
            id: 'ship-3',
            customerName: 'Gamma LLC',
            shipmentRef: 'REF-003',
            lotNumbers: null as any,
            createdAt: '2025-08-01T08:00:00Z',
            isDraft: false,
            progressPercent: 100,
            projectStatus: 'Completed',
        },
        {
            id: 'ship-4',
            customerName: null as any,
            shipmentRef: null as any,
            lotNumbers: [],
            createdAt: '2025-05-10T12:00:00Z',
            isDraft: false,
            progressPercent: 0,
            projectStatus: 'On Hold',
        },
        {
            id: 'ship-5',
            customerName: 'Delta Co',
            shipmentRef: 'DAP-005',
            lotNumbers: ['LOT-D', 'LOT-E'],
            createdAt: '2025-09-15T16:00:00Z',
            isDraft: false,
            progressPercent: 30,
            projectStatus: 'Pending Review',
        },
    ];

    const mockPermissionsService = {
        can$: () => of(true),
        cannot$: () => of(false),
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ReleaseListComponent, HttpClientTestingModule, NoopAnimationsModule],
            providers: [
                { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
                { provide: PermissionsService, useValue: mockPermissionsService },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(ReleaseListComponent);
        component = fixture.componentInstance;
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    function initComponentWithData(data = mockShipments): void {
        fixture.detectChanges();
        const req = httpMock.expectOne(`${apiUrl}/shipments`);
        req.flush({ data });
    }

    describe('component creation', () => {
        it('should create the component', () => {
            initComponentWithData();
            expect(component).toBeTruthy();
        });

        it('should initialize the filter form with all controls', () => {
            initComponentWithData();
            expect(component.filterForm.get('shipmentRef')).toBeTruthy();
            expect(component.filterForm.get('customerName')).toBeTruthy();
            expect(component.filterForm.get('lotNumbers')).toBeTruthy();
            expect(component.filterForm.get('projectStatus')).toBeTruthy();
            expect(component.filterForm.get('progressRange')).toBeTruthy();
            expect(component.filterForm.get('dateRange')).toBeTruthy();
        });

        it('should load shipments on init', () => {
            initComponentWithData();
            expect(component.allShipments().length).toBe(5);
            expect(component.filteredShipments().length).toBe(5);
        });
    });

    describe('shipmentRef filter', () => {
        it('should filter by shipment reference', () => {
            initComponentWithData();
            component.filterForm.patchValue({ shipmentRef: 'DAP-001' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-1');
        });

        it('should be case-insensitive', () => {
            initComponentWithData();
            component.filterForm.patchValue({ shipmentRef: 'dap' });
            expect(component.filteredShipments().length).toBe(3);
        });

        it('should handle null shipmentRef gracefully', () => {
            initComponentWithData();
            component.filterForm.patchValue({ shipmentRef: 'DAP' });
            const ship4 = component.filteredShipments().find((s) => s.id === 'ship-4');
            expect(ship4).toBeUndefined();
        });
    });

    describe('customerName filter', () => {
        it('should filter by customer name', () => {
            initComponentWithData();
            component.filterForm.patchValue({ customerName: 'Beta' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-2');
        });

        it('should handle null customerName gracefully', () => {
            initComponentWithData();
            component.filterForm.patchValue({ customerName: 'NonExistent' });
            expect(component.filteredShipments().length).toBe(0);
        });
    });

    describe('lotNumbers filter', () => {
        it('should filter by lot number', () => {
            initComponentWithData();
            component.filterForm.patchValue({ lotNumbers: 'LOT-A' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-1');
        });

        it('should match partial lot numbers', () => {
            initComponentWithData();
            component.filterForm.patchValue({ lotNumbers: 'LOT' });
            expect(component.filteredShipments().length).toBe(3);
        });

        it('should handle null lotNumbers array gracefully', () => {
            initComponentWithData();
            component.filterForm.patchValue({ lotNumbers: 'something' });
            const ship3 = component.filteredShipments().find((s) => s.id === 'ship-3');
            expect(ship3).toBeUndefined();
        });
    });

    describe('projectStatus filter', () => {
        it('should filter by Draft status', () => {
            initComponentWithData();
            component.filterForm.patchValue({ projectStatus: 'Draft' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-1');
        });

        it('should filter by In Progress status', () => {
            initComponentWithData();
            component.filterForm.patchValue({ projectStatus: 'In Progress' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-2');
        });

        it('should filter by Completed status', () => {
            initComponentWithData();
            component.filterForm.patchValue({ projectStatus: 'Completed' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-3');
        });

        it('should show all when status is null', () => {
            initComponentWithData();
            component.filterForm.patchValue({ projectStatus: null });
            expect(component.filteredShipments().length).toBe(5);
        });

        it('should default shipments with undefined status to Draft', () => {
            const shipmentWithNoStatus = {
                ...mockShipments[0],
                id: 'ship-no-status',
                projectStatus: undefined as any,
            };
            initComponentWithData([...mockShipments, shipmentWithNoStatus]);
            component.filterForm.patchValue({ projectStatus: 'Draft' });
            expect(component.filteredShipments().length).toBe(2);
        });
    });

    describe('progressRange filter', () => {
        it('should filter by 0-25% range', () => {
            initComponentWithData();
            component.filterForm.patchValue({ progressRange: '0-25' });
            expect(component.filteredShipments().length).toBe(2);
        });

        it('should filter by 25-50% range', () => {
            initComponentWithData();
            component.filterForm.patchValue({ progressRange: '25-50' });
            expect(component.filteredShipments().length).toBe(2);
        });

        it('should filter by 75-100% range', () => {
            initComponentWithData();
            component.filterForm.patchValue({ progressRange: '75-100' });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-3');
        });

        it('should handle undefined progressPercent as 0', () => {
            const shipmentNoProgress = {
                ...mockShipments[0],
                id: 'ship-no-progress',
                progressPercent: undefined as any,
            };
            initComponentWithData([shipmentNoProgress]);
            component.filterForm.patchValue({ progressRange: '0-25' });
            expect(component.filteredShipments().length).toBe(1);
        });

        it('should show all when progressRange is null', () => {
            initComponentWithData();
            component.filterForm.patchValue({ progressRange: null });
            expect(component.filteredShipments().length).toBe(5);
        });
    });

    describe('dateRange filter', () => {
        it('should filter by date range', () => {
            initComponentWithData();
            const startDate = new Date('2025-07-01');
            const endDate = new Date('2025-08-31');
            component.filterForm.patchValue({ dateRange: [startDate, endDate] });
            expect(component.filteredShipments().length).toBe(2);
        });

        it('should include dates at boundary (end date set to 23:59:59)', () => {
            initComponentWithData();
            const startDate = new Date('2025-08-01');
            const endDate = new Date('2025-08-01');
            component.filterForm.patchValue({ dateRange: [startDate, endDate] });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-3');
        });

        it('should ignore incomplete date range', () => {
            initComponentWithData();
            component.filterForm.patchValue({ dateRange: [new Date('2025-07-01'), null] });
            expect(component.filteredShipments().length).toBe(5);
        });

        it('should return no results for range outside data', () => {
            initComponentWithData();
            const startDate = new Date('2024-01-01');
            const endDate = new Date('2024-12-31');
            component.filterForm.patchValue({ dateRange: [startDate, endDate] });
            expect(component.filteredShipments().length).toBe(0);
        });
    });

    describe('combined filters', () => {
        it('should apply multiple filters simultaneously', () => {
            initComponentWithData();
            component.filterForm.patchValue({
                customerName: 'Acme',
                projectStatus: 'Draft',
            });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-1');
        });

        it('should return empty when combined filters exclude all', () => {
            initComponentWithData();
            component.filterForm.patchValue({
                customerName: 'Acme',
                projectStatus: 'Completed',
            });
            expect(component.filteredShipments().length).toBe(0);
        });

        it('should combine all filter types', () => {
            initComponentWithData();
            component.filterForm.patchValue({
                shipmentRef: 'DAP',
                customerName: 'Beta',
                projectStatus: 'In Progress',
                progressRange: '25-50',
            });
            expect(component.filteredShipments().length).toBe(1);
            expect(component.filteredShipments()[0].id).toBe('ship-2');
        });
    });

    describe('clearFilters', () => {
        it('should reset all form controls', () => {
            initComponentWithData();
            component.filterForm.patchValue({
                shipmentRef: 'DAP',
                customerName: 'Acme',
                projectStatus: 'Draft',
                progressRange: '0-25',
            });

            component.clearFilters();

            expect(component.filterForm.get('shipmentRef')?.value).toBeFalsy();
            expect(component.filterForm.get('customerName')?.value).toBeFalsy();
            expect(component.filterForm.get('lotNumbers')?.value).toBeFalsy();
            expect(component.filterForm.get('projectStatus')?.value).toBeFalsy();
            expect(component.filterForm.get('progressRange')?.value).toBeFalsy();
            expect(component.filterForm.get('dateRange')?.value).toBeFalsy();
        });

        it('should restore all shipments after clearing', () => {
            initComponentWithData();
            component.filterForm.patchValue({ projectStatus: 'Draft' });
            expect(component.filteredShipments().length).toBe(1);

            component.clearFilters();
            expect(component.filteredShipments().length).toBe(5);
        });
    });

    describe('edge cases', () => {
        it('should handle empty data set', () => {
            initComponentWithData([]);
            expect(component.filteredShipments().length).toBe(0);
            component.filterForm.patchValue({ customerName: 'anything' });
            expect(component.filteredShipments().length).toBe(0);
        });

        it('should handle empty string filter values', () => {
            initComponentWithData();
            component.filterForm.patchValue({
                shipmentRef: '',
                customerName: '',
                lotNumbers: '',
            });
            expect(component.filteredShipments().length).toBe(5);
        });
    });
});
