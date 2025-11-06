import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, EMPTY } from 'rxjs';
import { map, shareReplay, switchMap, expand, reduce, delay } from 'rxjs/operators';
import { APP_CONFIG } from '@environments/environment';
import { ApiService } from './api.service';
import {
    ConfirmatoryTestingScheduleResponseDto,
    CreateConfirmatoryTestingScheduleRequestDto,
    UpdateConfirmatoryTestingScheduleRequestDto,
    YearlyTestRecordResponseDto,
    CreateYearlyTestRecordRequestDto,
    UpdateYearlyTestRecordRequestDto,
    TestingStatus,
} from '@qc/shared';
import { ResponsePaginatedWrapper } from '@/app/shared/dto';

type Schedule = ConfirmatoryTestingScheduleResponseDto;
type YearlyTestRecord = YearlyTestRecordResponseDto;

@Injectable({
    providedIn: 'root',
})
export class ConfirmatoryTestingService extends ApiService {
    protected get basePath(): string {
        return '/confirmatory-testing';
    }

    // Cache for individual schedules
    private schedulesCache = new Map<string, Observable<Schedule>>();

    // Mock data for demo purposes
    private mockSchedules: Schedule[] = [
        {
            id: '1',
            productId: 'prod-1',
            productNumber: '100487',
            productBrandName: 'Zepzelca Lurbinectedin for injection, 4mg per vial',
            din: '02520834',
            npn: undefined,
            fabricator: 'Fabricator and Primary Packager; Baxter Oncology, Germany',
            size: '30ml vial',
            dosageForm: 'Powder (Sterile) For IV injection, by infusion.',
            qtyForFullTest: '60 vials',
            isActive: true,
            disabledReason: undefined,
            yearlyTests: [
                {
                    id: 'y1-1',
                    scheduleId: '1',
                    year: 2025,
                    lotNumber: '',
                    bulkLotNumber: '',
                    testingStatus: TestingStatus.NOT_SCHEDULED,
                    testingCompleteDate: undefined,
                    notes: 'Lot allocated to conf. testing TBD in 2025',
                    createdAt: new Date('2024-01-15T10:00:00Z'),
                    updatedAt: new Date('2024-01-15T10:00:00Z'),
                },
                {
                    id: 'y1-2',
                    scheduleId: '1',
                    year: 2024,
                    lotNumber: '(L)2022945',
                    bulkLotNumber: '(Bulk (L) 2H004A)',
                    testingStatus: TestingStatus.COMPLETE,
                    testingCompleteDate: new Date('2024-03-15T00:00:00Z'),
                    notes: 'testing complete in 2024',
                    createdAt: new Date('2024-01-15T10:00:00Z'),
                    updatedAt: new Date('2024-03-15T10:00:00Z'),
                },
                {
                    id: 'y1-3',
                    scheduleId: '1',
                    year: 2023,
                    lotNumber: '',
                    bulkLotNumber: '',
                    testingStatus: TestingStatus.TBD,
                    testingCompleteDate: undefined,
                    notes: 'Lot allocated to conf. testing TBD in 2023',
                    createdAt: new Date('2023-01-15T10:00:00Z'),
                    updatedAt: new Date('2023-01-15T10:00:00Z'),
                },
                {
                    id: 'y1-4',
                    scheduleId: '1',
                    year: 2022,
                    lotNumber: '(L) 1923514',
                    bulkLotNumber: '(Bulk (L) 2C013A)',
                    testingStatus: TestingStatus.COMPLETE,
                    testingCompleteDate: new Date('2022-02-20T00:00:00Z'),
                    notes: 'testing complete',
                    createdAt: new Date('2022-01-15T10:00:00Z'),
                    updatedAt: new Date('2022-02-20T10:00:00Z'),
                },
                {
                    id: 'y1-5',
                    scheduleId: '1',
                    year: 2021,
                    lotNumber: '(L) 1880399',
                    bulkLotNumber: '(Bulk (L) 1E005A)',
                    testingStatus: TestingStatus.COMPLETE,
                    testingCompleteDate: new Date('2021-03-10T00:00:00Z'),
                    notes: 'Launch Lot (testing complete)',
                    createdAt: new Date('2021-01-15T10:00:00Z'),
                    updatedAt: new Date('2021-03-10T10:00:00Z'),
                },
            ],
            createdBy: 'John Smith',
            lastUpdatedBy: 'Jane Doe',
            createdAt: new Date('2021-01-15T10:00:00Z'),
            updatedAt: new Date('2024-03-15T15:30:00Z'),
        },
        {
            id: '2',
            productId: 'prod-2',
            productNumber: '100670',
            productBrandName: 'Rylaze Asparaginase Erwinia chrysanthemi, Recombinant, 20mg/mL (10mg/0.5mL vial)',
            din: '02530406',
            npn: undefined,
            fabricator: 'Patheon Manufacturing Services, Greenville, NC USA',
            size: '0.5mL vial, 3 vials per carton',
            dosageForm: 'Solution for injection, for IM',
            qtyForFullTest: '54 vials (18 cartons)',
            isActive: true,
            disabledReason: undefined,
            yearlyTests: [
                {
                    id: 'y2-1',
                    scheduleId: '2',
                    year: 2025,
                    lotNumber: '(L) AW6030E',
                    bulkLotNumber: '',
                    testingStatus: TestingStatus.COMPLETE,
                    testingCompleteDate: new Date('2025-01-25T00:00:00Z'),
                    notes: 'Testing Complete',
                    createdAt: new Date('2024-12-01T10:00:00Z'),
                    updatedAt: new Date('2025-01-25T10:00:00Z'),
                },
                {
                    id: 'y2-2',
                    scheduleId: '2',
                    year: 2024,
                    lotNumber: '(L) AV7763C',
                    bulkLotNumber: '',
                    testingStatus: TestingStatus.COMPLETE,
                    testingCompleteDate: new Date('2024-02-15T00:00:00Z'),
                    notes: 'Testing complete',
                    createdAt: new Date('2024-01-01T10:00:00Z'),
                    updatedAt: new Date('2024-02-15T10:00:00Z'),
                },
                {
                    id: 'y2-3',
                    scheduleId: '2',
                    year: 2023,
                    lotNumber: '(L) AS3221C',
                    bulkLotNumber: '',
                    testingStatus: TestingStatus.COMPLETE,
                    testingCompleteDate: new Date('2023-03-20T00:00:00Z'),
                    notes: 'Launch Lot (testing complete)',
                    createdAt: new Date('2023-01-01T10:00:00Z'),
                    updatedAt: new Date('2023-03-20T10:00:00Z'),
                },
            ],
            createdBy: 'Alice Johnson',
            lastUpdatedBy: 'Bob Wilson',
            createdAt: new Date('2023-01-01T10:00:00Z'),
            updatedAt: new Date('2025-01-25T16:00:00Z'),
        },
        {
            id: '3',
            productId: 'prod-3',
            productNumber: '100123',
            productBrandName: 'Example Product - OTC Supplement (No Annual Testing Required)',
            din: undefined,
            npn: '80012345',
            fabricator: 'Generic Manufacturer Inc.',
            size: '100 tablets',
            dosageForm: 'Tablet',
            qtyForFullTest: '30 tablets',
            isActive: false,
            disabledReason: 'Product exempt from annual testing - OTC supplement with stable formulation',
            yearlyTests: [],
            createdBy: 'System Admin',
            lastUpdatedBy: 'System Admin',
            createdAt: new Date('2022-05-01T10:00:00Z'),
            updatedAt: new Date('2024-06-15T10:00:00Z'),
        },
    ];

    private fetchAllPages<T>(url: string): Observable<T[]> {
        const getPage = (pageNumber: number): Observable<ResponsePaginatedWrapper<T>> => {
            const params = new HttpParams().set('page', pageNumber.toString()).set('limit', '100');
            return this.http.get<ResponsePaginatedWrapper<T>>(url, { params });
        };

        return getPage(1).pipe(
            expand((response) => {
                if (response.meta.currentPage < response.meta.totalPages) {
                    return getPage(response.meta.currentPage + 1);
                }
                return EMPTY;
            }),
            map((response) => response.data),
            reduce((acc, data) => acc.concat(data), [] as T[]),
        );
    }

    getAllSchedules(): Observable<Schedule[]> {
        // Return mock data for demo purposes
        return of(this.mockSchedules).pipe(delay(300));
    }

    searchSchedules(
        searchTerm: string = '',
        page: number = 1,
        limit: number = 50,
    ): Observable<{ items: Schedule[]; meta: any }> {
        const params = new HttpParams()
            .set('page', page.toString())
            .set('limit', limit.toString())
            .set('search', searchTerm);

        return this.http.get<ResponsePaginatedWrapper<Schedule>>(this.schedulesApiUrl, { params }).pipe(
            map((response) => ({
                items: response.data,
                meta: response.meta,
            })),
        );
    }

    getSchedule(id: string): Observable<Schedule> {
        // Return mock data for demo purposes
        const schedule = this.mockSchedules.find((s) => s.id === id);
        if (schedule) {
            return of(schedule).pipe(delay(300));
        }
        return of({} as Schedule);
    }

    getScheduleByProduct(productId: string): Observable<Schedule | null> {
        return this.http.get<any>(`${this.apiUrl}/products/${productId}/confirmatory-testing`).pipe(
            map((response) => response.data || null),
        );
    }

    createSchedule(scheduleData: CreateConfirmatoryTestingScheduleRequestDto): Observable<Schedule> {
        // Return mock data for demo purposes
        const newSchedule: Schedule = {
            id: `mock-${Date.now()}`,
            ...scheduleData,
            yearlyTests: [],
            isActive: scheduleData.isActive !== undefined ? scheduleData.isActive : true,
            disabledReason: scheduleData.disabledReason,
            createdBy: 'Current User',
            lastUpdatedBy: 'Current User',
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        this.mockSchedules.push(newSchedule);
        return of(newSchedule).pipe(delay(500));
    }

    updateSchedule(id: string, scheduleData: UpdateConfirmatoryTestingScheduleRequestDto): Observable<Schedule> {
        // Return mock data for demo purposes
        const index = this.mockSchedules.findIndex((s) => s.id === id);
        if (index > -1) {
            // Update the schedule
            this.mockSchedules[index] = {
                ...this.mockSchedules[index],
                ...scheduleData,
                updatedAt: new Date(),
            };
            return of(this.mockSchedules[index]).pipe(delay(300));
        }
        return of({} as Schedule);
    }

    deleteSchedule(id: string): Observable<void> {
        // Return mock data for demo purposes
        const index = this.mockSchedules.findIndex((s) => s.id === id);
        if (index > -1) {
            this.mockSchedules.splice(index, 1);
        }
        return of(undefined).pipe(delay(300));
    }

    // Yearly Test Records Management
    addYearlyTest(scheduleId: string, yearlyTestData: CreateYearlyTestRecordRequestDto): Observable<YearlyTestRecord> {
        return this.http
            .post<any>(`${this.schedulesApiUrl}/${scheduleId}/yearly-tests`, yearlyTestData)
            .pipe(
                map((response) => response.data),
                switchMap((yearlyTest) => {
                    // Clear cache for this schedule after adding yearly test
                    this.clearScheduleCache(scheduleId);
                    return of(yearlyTest);
                }),
            );
    }

    updateYearlyTest(
        scheduleId: string,
        yearId: string,
        yearlyTestData: UpdateYearlyTestRecordRequestDto,
    ): Observable<YearlyTestRecord> {
        return this.http
            .patch<any>(`${this.schedulesApiUrl}/${scheduleId}/yearly-tests/${yearId}`, yearlyTestData)
            .pipe(
                map((response) => response.data),
                switchMap((yearlyTest) => {
                    // Clear cache for this schedule after updating yearly test
                    this.clearScheduleCache(scheduleId);
                    return of(yearlyTest);
                }),
            );
    }

    deleteYearlyTest(scheduleId: string, yearId: string): Observable<void> {
        return this.http.delete<void>(`${this.schedulesApiUrl}/${scheduleId}/yearly-tests/${yearId}`).pipe(
            switchMap((result) => {
                // Clear cache for this schedule after deleting yearly test
                this.clearScheduleCache(scheduleId);
                return of(result);
            }),
        );
    }

    // Check if confirmatory testing is due for a product
    checkIfDue(productId: string): Observable<{ required: boolean; reason: string; schedule?: Schedule }> {
        return this.http
            .get<any>(`${this.schedulesApiUrl}/check/${productId}`)
            .pipe(map((response) => response.data || response));
    }

    clearScheduleCache(id: string): void {
        this.schedulesCache.delete(id);
    }

    clearAllSchedulesCache(): void {
        this.schedulesCache.clear();
    }

    private get schedulesApiUrl(): string {
        return `${this.apiUrl}/confirmatory-testing`;
    }
}

