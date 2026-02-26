import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { WarehouseTabComponent } from './warehouse-tab.component';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import {
    WarehouseDetailsResponseDto,
    WarehouseProductManagementResponseDto,
    OrganizationResponseDto,
    ContactWithRoleResponseDto,
} from '@qc/shared';

function createMockOrganization(overrides: Partial<OrganizationResponseDto> = {}): OrganizationResponseDto {
    return {
        id: 'org-1',
        organizationName: 'Test 3PL Corp',
        organizationType: 'THREE_PL',
        address: '123 Logistics Ave',
        hasDel: true,
        delNumber: 'DEL-001',
        hasNhpSiteLicence: false,
        nhpSiteLicence: '',
        hasMdel: false,
        mdelNumber: '',
        hasDealersLicence: false,
        dealersLicence: '',
        isLicenseAvailable: true,
        qualityAgreement: 'QA-2024-001',
        testingServiceApi: false,
        testingServiceId: false,
        testingServiceConfirmatory: false,
        testingServiceStability: false,
        specialLabNotes: '',
        lotReleaseBlockedUntilConfirmatory: false,
        lotReleaseComments: '',
        notes: '',
        contacts: [],
        clientRecordId: 'test-cir-id',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    } as OrganizationResponseDto;
}

function createMockWarehouseDetails(overrides: Partial<WarehouseDetailsResponseDto> = {}): WarehouseDetailsResponseDto {
    return {
        id: 'wh-1',
        clientInformationRecordId: 'test-cir-id',
        organizationId: null as any,
        warehouseName: 'Main Warehouse',
        warehouseAddress: '456 Storage Blvd',
        storageType: 'OWN_WAREHOUSE',
        warehouseWebsite: '',
        warehouseContactId: '',
        clientImporterDelAnnex: false,
        hasOwnQms: false,
        usesQncQms: false,
        tempMonitoringVendor: '',
        tempMonitoringReportFrequency: '',
        tempMonitoringAutomatedAlerts: false,
        tempMonitoringClientDownloads: false,
        tempMonitoringSelfInspection: false,
        sanitationPerformedBy: '',
        sanitationSelfInspectionFreq: '',
        sanitationSelfInspection: false,
        sanitationClientDownloads: false,
        pestControlVendor: '',
        pestControlSelfInspectionFreq: '',
        pestControlSelfInspection: false,
        pestControlClientDownloads: false,
        pestControlAutomatedAlerts: false,
        temperatureControlled: false,
        temperatureRange: '',
        gmpCertified: false,
        gmpCertificationNumber: '',
        gdpCertified: false,
        gdpCertificationNumber: '',
        specialHandlingRequirements: '',
        notes: '',
        contacts: [],
        sops: [],
        shippingProcessConfigs: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    } as WarehouseDetailsResponseDto;
}

function createMockContact(overrides: Partial<ContactWithRoleResponseDto> = {}): ContactWithRoleResponseDto {
    return {
        id: 'contact-1',
        fullName: 'John Doe',
        positionTitle: 'Logistics Manager',
        email: 'john@example.com',
        phone: '+1234567890',
        roleDescription: 'Primary Contact',
        context: 'Warehouse Operations',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...overrides,
    } as ContactWithRoleResponseDto;
}

describe('WarehouseTabComponent', () => {
    let component: WarehouseTabComponent;
    let fixture: ComponentFixture<WarehouseTabComponent>;
    let mockClientRecordsService: jasmine.SpyObj<ClientRecordsService>;

    beforeEach(async () => {
        mockClientRecordsService = jasmine.createSpyObj('ClientRecordsService', [
            'getWarehouseDetails',
            'getWarehouseProductManagement',
            'getReturnsProcessConfig',
            'getDestructionProcessConfig',
            'getOrganizationsForClient',
        ]);

        mockClientRecordsService.getWarehouseDetails.and.returnValue(of([]));
        mockClientRecordsService.getWarehouseProductManagement.and.returnValue(of([]));
        mockClientRecordsService.getReturnsProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getDestructionProcessConfig.and.returnValue(of(null));
        mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([]));

        await TestBed.configureTestingModule({
            imports: [WarehouseTabComponent, HttpClientTestingModule],
            providers: [
                { provide: ClientRecordsService, useValue: mockClientRecordsService },
            ],
        }).compileComponents();

        fixture = TestBed.createComponent(WarehouseTabComponent);
        component = fixture.componentInstance;
        component.clientRecordId = 'test-cir-id';
    });

    describe('Initialization', () => {
        it('should create the component', () => {
            expect(component).toBeTruthy();
        });

        it('should call all data services on init', () => {
            fixture.detectChanges();

            expect(mockClientRecordsService.getWarehouseDetails).toHaveBeenCalledWith('test-cir-id');
            expect(mockClientRecordsService.getWarehouseProductManagement).toHaveBeenCalledWith('test-cir-id');
            expect(mockClientRecordsService.getReturnsProcessConfig).toHaveBeenCalledWith('test-cir-id');
            expect(mockClientRecordsService.getDestructionProcessConfig).toHaveBeenCalledWith('test-cir-id');
            expect(mockClientRecordsService.getOrganizationsForClient).toHaveBeenCalledWith('test-cir-id');
        });

        it('should set loading to false after data loads', () => {
            fixture.detectChanges();

            expect(component.loading()).toBe(false);
        });

        it('should handle error during data loading', () => {
            mockClientRecordsService.getWarehouseDetails.and.returnValue(throwError(() => new Error('API Error')));

            fixture.detectChanges();

            expect(component.loading()).toBe(false);
        });
    });

    describe('Organization filtering', () => {
        it('should filter organizations to only THREE_PL and DISTRIBUTOR types', () => {
            const mixedOrganizations = [
                createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any }),
                createMockOrganization({ id: 'org-2', organizationType: 'DISTRIBUTOR' as any }),
                createMockOrganization({ id: 'org-3', organizationType: 'CLIENT' as any }),
                createMockOrganization({ id: 'org-4', organizationType: 'MAH' as any }),
            ];
            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of(mixedOrganizations));

            fixture.detectChanges();

            expect(component.threePlOrganizations().length).toBe(2);
            expect(component.threePlOrganizations().map((o) => o.id)).toEqual(['org-1', 'org-2']);
        });

        it('should handle empty organizations list', () => {
            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([]));

            fixture.detectChanges();

            expect(component.threePlOrganizations().length).toBe(0);
        });
    });

    describe('Organization-warehouse linking', () => {
        it('should map organization to warehouse when organizationId matches', () => {
            const threePlOrg = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            const warehouse = createMockWarehouseDetails({ organizationId: 'org-1' });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([threePlOrg]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([warehouse]));

            fixture.detectChanges();

            const linkedOrg = component.getOrganizationForWarehouse(warehouse);
            expect(linkedOrg).toBeTruthy();
            expect(linkedOrg!.id).toBe('org-1');
        });

        it('should return null when warehouse has no organizationId', () => {
            const warehouse = createMockWarehouseDetails({ organizationId: null as any });

            fixture.detectChanges();

            expect(component.getOrganizationForWarehouse(warehouse)).toBeNull();
        });

        it('should return null when organizationId does not match any 3PL org', () => {
            const threePlOrg = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            const warehouse = createMockWarehouseDetails({ organizationId: 'org-999' });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([threePlOrg]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([warehouse]));

            fixture.detectChanges();

            expect(component.getOrganizationForWarehouse(warehouse)).toBeNull();
        });
    });

    describe('Unlinked organizations', () => {
        it('should identify unlinked organizations', () => {
            const org1 = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            const org2 = createMockOrganization({ id: 'org-2', organizationType: 'DISTRIBUTOR' as any });
            const warehouse = createMockWarehouseDetails({ organizationId: 'org-1' });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([org1, org2]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([warehouse]));

            fixture.detectChanges();

            expect(component.unlinkedOrganizations().length).toBe(1);
            expect(component.unlinkedOrganizations()[0].id).toBe('org-2');
        });

        it('should show all organizations as unlinked when no warehouses exist', () => {
            const org1 = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            const org2 = createMockOrganization({ id: 'org-2', organizationType: 'DISTRIBUTOR' as any });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([org1, org2]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([]));

            fixture.detectChanges();

            expect(component.unlinkedOrganizations().length).toBe(2);
        });

        it('should have empty unlinked list when all orgs are linked', () => {
            const org1 = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            const org2 = createMockOrganization({ id: 'org-2', organizationType: 'DISTRIBUTOR' as any });
            const warehouse1 = createMockWarehouseDetails({ id: 'wh-1', organizationId: 'org-1' });
            const warehouse2 = createMockWarehouseDetails({ id: 'wh-2', organizationId: 'org-2' });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([org1, org2]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([warehouse1, warehouse2]));

            fixture.detectChanges();

            expect(component.unlinkedOrganizations().length).toBe(0);
        });
    });

    describe('Organization contacts', () => {
        it('should build contacts map from organization contacts', () => {
            const contact = createMockContact({ fullName: 'Jane Smith' });
            const org = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any, contacts: [contact] });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([org]));

            fixture.detectChanges();

            const contacts = component.getOrganizationContacts('org-1');
            expect(contacts.length).toBe(1);
            expect(contacts[0].fullName).toBe('Jane Smith');
        });

        it('should return empty array for organization with no contacts', () => {
            const org = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any, contacts: [] });

            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([org]));

            fixture.detectChanges();

            expect(component.getOrganizationContacts('org-1')).toEqual([]);
        });

        it('should return empty array for unknown organization id', () => {
            fixture.detectChanges();

            expect(component.getOrganizationContacts('nonexistent')).toEqual([]);
        });
    });

    describe('Template rendering', () => {
        it('should not render unlinked organizations section when none exist', () => {
            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([]));

            fixture.detectChanges();

            const sectionHeader = fixture.nativeElement.querySelector('button');
            const headerTexts = Array.from(fixture.nativeElement.querySelectorAll('h3'))
                .map((el: any) => el.textContent.trim());
            expect(headerTexts).not.toContain('3PL / Distributor Organizations');
        });

        it('should render unlinked organizations section when they exist', () => {
            const unlinkedOrg = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([unlinkedOrg]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([]));

            fixture.detectChanges();

            const headerTexts = Array.from(fixture.nativeElement.querySelectorAll('h3'))
                .map((el: any) => el.textContent.trim());
            expect(headerTexts).toContain('3PL / Distributor Organizations');
        });

        it('should show empty state when no warehouses and no organizations', () => {
            fixture.detectChanges();

            const emptyMessage = fixture.nativeElement.querySelector('.text-center.py-8 p');
            expect(emptyMessage).toBeTruthy();
            expect(emptyMessage.textContent.trim()).toBe('No warehouse information available');
        });

        it('should not show empty state when unlinked organizations exist', () => {
            const unlinkedOrg = createMockOrganization({ id: 'org-1', organizationType: 'THREE_PL' as any });
            mockClientRecordsService.getOrganizationsForClient.and.returnValue(of([unlinkedOrg]));
            mockClientRecordsService.getWarehouseDetails.and.returnValue(of([]));

            fixture.detectChanges();

            const emptyMessage = fixture.nativeElement.querySelector('.text-center.py-8 p');
            expect(emptyMessage).toBeFalsy();
        });
    });

    describe('toggleSection', () => {
        it('should toggle section expanded state', () => {
            fixture.detectChanges();

            expect(component.expandedSections()['warehouseDetails']).toBeFalsy();

            component.toggleSection('warehouseDetails');
            expect(component.expandedSections()['warehouseDetails']).toBe(true);

            component.toggleSection('warehouseDetails');
            expect(component.expandedSections()['warehouseDetails']).toBe(false);
        });
    });
});
