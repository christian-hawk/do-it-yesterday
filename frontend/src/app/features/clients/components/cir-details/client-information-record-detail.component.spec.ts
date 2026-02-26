import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ClientInformationRecordDetailComponent } from './client-information-record-detail.component';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ContactService } from '../../../../core/services/contact.service';
import { OrganizationService } from '../../../../core/services/organization.service';
import { ProductService } from '../../../../core/services/product.service';
import { PermissionsService } from '@/app/shared/services';

describe('ClientInformationRecordDetailComponent', () => {
    let component: ClientInformationRecordDetailComponent;
    let fixture: ComponentFixture<ClientInformationRecordDetailComponent>;

    const mockClientRecordsService = jasmine.createSpyObj('ClientRecordsService', [
        'getClientRecord',
        'getProductsForClient',
        'getOrganizationsForClient',
        'getContactsForClient',
        'getSOPsForClient',
        'getWarehouseDetails',
        'getWarehouseProductManagement',
        'getDispositionProcessConfig',
        'getHCLotReleaseConfigs',
        'getComplaintsProcessConfig',
        'getPVProcessConfig',
        'getRecallProcessConfig',
        'getTempExcursionPostReleaseConfig',
        'getReturnsProcessConfig',
        'getDestructionProcessConfig',
    ]);

    const mockContactService = jasmine.createSpyObj('ContactService', ['getContactById']);
    const mockOrganizationService = jasmine.createSpyObj('OrganizationService', ['getOrganization']);
    const mockProductService = jasmine.createSpyObj('ProductService', ['getProduct']);
    const mockPermissionsService = jasmine.createSpyObj('PermissionsService', ['hasPermission', 'can$']);
    mockPermissionsService.can$.and.returnValue(of(true));
    const mockRouter = jasmine.createSpyObj('Router', ['navigate']);

    function setupActivatedRoute(paramId: string | null, queryTab: string | null) {
        return {
            paramMap: of(convertToParamMap(paramId ? { id: paramId } : {})),
            queryParamMap: of(convertToParamMap(queryTab ? { tab: queryTab } : {})),
        };
    }

    beforeEach(async () => {
        Object.keys(mockClientRecordsService).forEach((method) => {
            if (typeof mockClientRecordsService[method]?.and === 'object') {
                mockClientRecordsService[method].and.returnValue(of([]));
            }
        });
        mockClientRecordsService.getClientRecord.and.returnValue(of({ clientName: 'Test Client' }));
        mockClientRecordsService.getDispositionProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getComplaintsProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getPVProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getRecallProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getTempExcursionPostReleaseConfig.and.returnValue(of(null));
        mockClientRecordsService.getReturnsProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getDestructionProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getWarehouseProductManagement.and.returnValue(of(null));

        await TestBed.configureTestingModule({
            imports: [ClientInformationRecordDetailComponent, HttpClientTestingModule],
            providers: [
                { provide: ClientRecordsService, useValue: mockClientRecordsService },
                { provide: ContactService, useValue: mockContactService },
                { provide: OrganizationService, useValue: mockOrganizationService },
                { provide: ProductService, useValue: mockProductService },
                { provide: PermissionsService, useValue: mockPermissionsService },
                { provide: Router, useValue: mockRouter },
                { provide: ActivatedRoute, useValue: setupActivatedRoute('record-123', null) },
            ],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(ClientInformationRecordDetailComponent);
        component = fixture.componentInstance;
    });

    describe('Tab configuration', () => {
        it('should not include warehouse-3pl tab in tabs array', () => {
            const warehouseThreePlTab = component.tabs.find((t) => t.id === 'warehouse-3pl');
            expect(warehouseThreePlTab).toBeUndefined();
        });

        it('should include warehouse-details tab with label Warehouse', () => {
            const warehouseTab = component.tabs.find((t) => t.id === 'warehouse-details');
            expect(warehouseTab).toBeTruthy();
            expect(warehouseTab!.label).toBe('Warehouse');
            expect(warehouseTab!.shortLabel).toBe('Warehouse');
        });

        it('should have correct number of tabs', () => {
            expect(component.tabs.length).toBe(11);
        });
    });

    describe('Tab navigation', () => {
        it('should update active tab via onTabChange', () => {
            component.onTabChange('warehouse-details');
            expect(component.activeTab()).toBe('warehouse-details');
            expect(mockRouter.navigate).toHaveBeenCalled();
        });

        it('should default to services-overview tab', () => {
            expect(component.activeTab()).toBe('services-overview');
        });
    });
});
