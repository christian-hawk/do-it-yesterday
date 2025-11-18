import { ChangeDetectionStrategy, Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService, ConfirmationService } from 'primeng/api';
import { forkJoin, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { ToastModule } from 'primeng/toast';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { HeaderComponent } from '@/app/shared/components';
import { ConfirmatoryTestingService, ProductService } from '@/app/core/services';
import {
    ConfirmatoryTestingScheduleResponseDto,
    ProductResponseDto,
    TestingStatus,
    YearlyTestRecordResponseDto,
    CreateYearlyTestRecordRequestDto,
    UpdateYearlyTestRecordRequestDto,
} from '@qc/shared';

type EditableYearlyTest = Omit<YearlyTestRecordResponseDto, 'testingCompleteDate' | 'scheduledDate'> & {
    scheduledDate: Date | null;
    testingCompleteDate: Date | null;
};

@Component({
    selector: 'qc-confirmatory-testing-form',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        FormsModule,
        ButtonModule,
        InputTextModule,
        AutoCompleteModule,
        ToastModule,
        TableModule,
        DropdownModule,
        CalendarModule,
        ConfirmDialogModule,
        RouterLink,
        HeaderComponent,
    ],
    providers: [MessageService, ConfirmationService],
    template: `
        <qc-header [title]="isEditMode() ? 'Edit Confirmatory Testing Schedule' : 'Create Confirmatory Testing Schedule'">
            <div class="flex gap-4">
                <p-button
                    label="Cancel"
                    severity="secondary"
                    variant="outlined"
                    [routerLink]="['/reports/confirmatory-testing']"
                />
                <p-button
                    label="Save Schedule"
                    icon="pi pi-save"
                    (click)="saveSchedule()"
                    [disabled]="!form.valid || saving()"
                    [loading]="saving()"
                />
            </div>
        </qc-header>

        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc bg-white">
                <div class="p-6">
                    <form [formGroup]="form">
                        <!-- Product Selection Section -->
                        <div class="mb-8" *ngIf="!isEditMode()">
                            <h3 class="text-lg font-semibold text-gray-800 mb-4">Product Selection</h3>

                            <div class="mb-4">
                                <label class="block text-sm font-medium text-gray-700 mb-1">
                                    Search Product *
                                </label>
                                <p-autoComplete
                                    formControlName="productSearch"
                                    [suggestions]="filteredProducts()"
                                    (completeMethod)="searchProducts($event)"
                                    field="productName"
                                    [dropdown]="true"
                                    placeholder="Search by product name, number, or DIN/NPN..."
                                    styleClass="w-full"
                                    (onSelect)="onProductSelect($event)"
                                >
                                    <ng-template let-product pTemplate="item">
                                        <div class="flex flex-col">
                                            <div class="font-medium">{{ product.productName }}</div>
                                            <div class="text-sm text-gray-500">
                                                {{ product.clientProductNumber }} • {{ product.din || product.npn || 'No DIN/NPN' }}
                                            </div>
                                        </div>
                                    </ng-template>
                                </p-autoComplete>
                            </div>

                            <!-- Selected Product Display -->
                            <div *ngIf="selectedProduct()" class="bg-gray-50 p-4 rounded-lg">
                                <h4 class="text-sm font-semibold text-gray-700 mb-2">Selected Product:</h4>
                                <div class="grid grid-cols-3 gap-4">
                                    <div>
                                        <span class="text-xs text-gray-500">Product Number:</span>
                                        <p class="text-sm font-medium">{{ selectedProduct()?.clientProductNumber }}</p>
                                    </div>
                                    <div>
                                        <span class="text-xs text-gray-500">Product Name:</span>
                                        <p class="text-sm font-medium">{{ selectedProduct()?.productName }}</p>
                                    </div>
                                    <div>
                                        <span class="text-xs text-gray-500">DIN/NPN:</span>
                                        <p class="text-sm font-medium">{{ selectedProduct()?.din || selectedProduct()?.npn || '-' }}</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Product Information Display (Edit Mode) -->
                        <div class="mb-8" *ngIf="isEditMode() && schedule()">
                            <h3 class="text-lg font-semibold text-gray-800 mb-4">Product Information</h3>
                            <div class="grid grid-cols-3 gap-6">
                                <div>
                                    <span class="text-sm text-gray-500 block mb-1">Product Number</span>
                                    <p class="text-base font-medium">{{ schedule()?.productNumber }}</p>
                                </div>
                                <div>
                                    <span class="text-sm text-gray-500 block mb-1">Product Brand and Name</span>
                                    <p class="text-base font-medium">{{ schedule()?.productBrandName }}</p>
                                </div>
                                <div>
                                    <span class="text-sm text-gray-500 block mb-1">DIN/NPN</span>
                                    <p class="text-base font-medium">{{ schedule()?.din || schedule()?.npn || '-' }}</p>
                                </div>
                            </div>

                            <div class="grid grid-cols-4 gap-6 mt-6" *ngIf="hasAdditionalInfo()">
                                <div *ngIf="schedule()?.fabricator">
                                    <span class="text-sm text-gray-500 block mb-1">Fabricator</span>
                                    <p class="text-base">{{ schedule()?.fabricator }}</p>
                                </div>
                                <div *ngIf="schedule()?.size">
                                    <span class="text-sm text-gray-500 block mb-1">Size</span>
                                    <p class="text-base">{{ schedule()?.size }}</p>
                                </div>
                                <div *ngIf="schedule()?.dosageForm">
                                    <span class="text-sm text-gray-500 block mb-1">Dosage Form</span>
                                    <p class="text-base">{{ schedule()?.dosageForm }}</p>
                                </div>
                                <div *ngIf="schedule()?.qtyForFullTest">
                                    <span class="text-sm text-gray-500 block mb-1">Qty for Full Test</span>
                                    <p class="text-base">{{ schedule()?.qtyForFullTest }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- Additional Product Information (Create Mode Only) -->
                        <div class="mb-8" *ngIf="!isEditMode()">
                            <h3 class="text-lg font-semibold text-gray-800 mb-4">Additional Information (Optional)</h3>
                            <div class="grid grid-cols-2 gap-4">
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Fabricator</label>
                                    <input type="text" pInputText formControlName="fabricator" class="w-full" />
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Size</label>
                                    <input type="text" pInputText formControlName="size" class="w-full" />
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Dosage Form</label>
                                    <input type="text" pInputText formControlName="dosageForm" class="w-full" />
                                </div>
                                <div>
                                    <label class="block text-sm font-medium text-gray-700 mb-1">Qty for Full Test</label>
                                    <input type="text" pInputText formControlName="qtyForFullTest" class="w-full" />
                                </div>
                            </div>
                        </div>

                        <!-- Yearly Testing Schedule -->
                        <div class="mb-8">
                            <div class="flex items-center justify-between mb-4">
                                <h3 class="text-lg font-semibold text-gray-800">Yearly Testing Schedule</h3>
                                <p-button
                                    label="Add Year"
                                    icon="pi pi-plus"
                                    size="small"
                                    (click)="addYearlyTest()"
                                />
                            </div>

                            <p-table
                                [value]="yearlyTests()"
                                styleClass="p-datatable-sm"
                                responsiveLayout="scroll"
                            >
                                <ng-template pTemplate="header">
                                    <tr>
                                        <th>Year</th>
                                        <th>Lot Number</th>
                                        <th>Bulk Lot Number</th>
                                        <th>Status</th>
                                        <th>Scheduled Date</th>
                                        <th>Completed Date</th>
                                        <th>Notes</th>
                                        <th></th>
                                    </tr>
                                </ng-template>
                                <ng-template pTemplate="body" let-test let-i="rowIndex">
                                    <tr>
                                        <td>
                                            <input
                                                type="number"
                                                pInputText
                                                [(ngModel)]="test.year"
                                                [ngModelOptions]="{ standalone: true }"
                                                class="w-24"
                                                [min]="2000"
                                                [max]="2100"
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                pInputText
                                                [(ngModel)]="test.lotNumber"
                                                [ngModelOptions]="{ standalone: true }"
                                                class="w-full"
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                pInputText
                                                [(ngModel)]="test.bulkLotNumber"
                                                [ngModelOptions]="{ standalone: true }"
                                                class="w-full"
                                            />
                                        </td>
                                        <td>
                                            <p-dropdown
                                                [(ngModel)]="test.testingStatus"
                                                [ngModelOptions]="{ standalone: true }"
                                                [options]="testingStatusOptions"
                                                optionLabel="label"
                                                optionValue="value"
                                                styleClass="w-full"
                                                appendTo="body"
                                            />
                                        </td>
                                        <td>
                                            <p-calendar
                                                [(ngModel)]="test.scheduledDate"
                                                [ngModelOptions]="{ standalone: true }"
                                                dateFormat="yy-mm-dd"
                                                [showIcon]="true"
                                                styleClass="w-full"
                                                appendTo="body"
                                                placeholder="Select scheduled date"
                                            />
                                        </td>
                                        <td>
                                            <p-calendar
                                                [(ngModel)]="test.testingCompleteDate"
                                                [ngModelOptions]="{ standalone: true }"
                                                dateFormat="yy-mm-dd"
                                                [showIcon]="true"
                                                styleClass="w-full"
                                                appendTo="body"
                                            />
                                        </td>
                                        <td>
                                            <input
                                                type="text"
                                                pInputText
                                                [(ngModel)]="test.notes"
                                                [ngModelOptions]="{ standalone: true }"
                                                class="w-full"
                                            />
                                        </td>
                                        <td>
                                            <p-button
                                                icon="pi pi-trash"
                                                severity="danger"
                                                variant="text"
                                                size="small"
                                                (click)="removeYearlyTest(i)"
                                            />
                                        </td>
                                    </tr>
                                </ng-template>
                                <ng-template pTemplate="emptymessage">
                                    <tr>
                                        <td colspan="7" class="text-center py-4 text-gray-500">
                                            No yearly tests added yet. Click "Add Year" to create one.
                                        </td>
                                    </tr>
                                </ng-template>
                            </p-table>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <p-toast position="bottom-right" />
        <p-confirmDialog />
    `,
})
export class ConfirmatoryTestingFormComponent implements OnInit {
    private confirmatoryTestingService = inject(ConfirmatoryTestingService);
    private productService = inject(ProductService);
    private messageService = inject(MessageService);
    private confirmationService = inject(ConfirmationService);
    private router = inject(Router);
    private route = inject(ActivatedRoute);
    private fb = inject(FormBuilder);

    form!: FormGroup;
    saving = signal(false);
    scheduleId = signal<string | null>(null);
    isEditMode = computed(() => !!this.scheduleId());
    selectedProduct = signal<ProductResponseDto | null>(null);
    filteredProducts = signal<ProductResponseDto[]>([]);
    yearlyTests = signal<EditableYearlyTest[]>([]);
    existingYearlyTests = signal<EditableYearlyTest[]>([]);
    schedule = signal<ConfirmatoryTestingScheduleResponseDto | null>(null);

    testingStatusOptions = [
        { label: 'Not Scheduled', value: TestingStatus.NOT_SCHEDULED },
        { label: 'Scheduled', value: TestingStatus.SCHEDULED },
        { label: 'In Progress', value: TestingStatus.IN_PROGRESS },
        { label: 'Complete', value: TestingStatus.COMPLETE },
        { label: 'TBD', value: TestingStatus.TBD },
    ];

    constructor() {
        this.initializeForm();
    }

    ngOnInit() {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id) {
                this.scheduleId.set(id);
                this.loadSchedule(id);
            }
        });
    }

    initializeForm() {
        this.form = this.fb.group({
            productSearch: [null, Validators.required],
            fabricator: [''],
            size: [''],
            dosageForm: [''],
            qtyForFullTest: [''],
        });
    }

    searchProducts(event: AutoCompleteCompleteEvent) {
        const query = event.query;
        this.productService.searchProducts(query, 1, 20).subscribe({
            next: (response) => {
                this.filteredProducts.set(response.items);
            },
            error: (error) => {
                console.error('Error searching products:', error);
            },
        });
    }

    onProductSelect(event: any) {
        console.log('Product selected:', event);
        // PrimeNG autocomplete passes the selected value directly
        const product = event.value || event;
        console.log('Setting selected product:', product);
        this.selectedProduct.set(product);
    }

    loadSchedule(id: string) {
        this.confirmatoryTestingService.getSchedule(id).subscribe({
            next: (schedule) => {
                this.populateForm(schedule);
            },
            error: (error: unknown) => {
                console.error('Error loading schedule:', error);
                
                // Extract error message from backend response
                let errorMessage = 'Failed to load schedule';
                if (error instanceof HttpErrorResponse) {
                    const httpError = error as HttpErrorResponse;
                    errorMessage = httpError.error?.message || httpError.message || errorMessage;
                } else if (error instanceof Error) {
                    errorMessage = error.message;
                }
                
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
            },
        });
    }

    populateForm(schedule: ConfirmatoryTestingScheduleResponseDto) {
        // Store the schedule data
        this.schedule.set(schedule);

        // Load the product
        this.productService.getProduct(schedule.productId).subscribe({
            next: (product) => {
                this.selectedProduct.set(product);
                this.form.patchValue({
                    productSearch: product,
                });
            },
        });

        this.form.patchValue({
            fabricator: schedule.fabricator,
            size: schedule.size,
            dosageForm: schedule.dosageForm,
            qtyForFullTest: schedule.qtyForFullTest,
        });

        const editableTests = schedule.yearlyTests?.map((test) => this.toEditableYearlyTest(test)) || [];

        this.yearlyTests.set(editableTests);
        this.existingYearlyTests.set(
            editableTests.map((test) => ({
                ...test,
                scheduledDate: test.scheduledDate ? new Date(test.scheduledDate) : null,
                testingCompleteDate: test.testingCompleteDate ? new Date(test.testingCompleteDate) : null,
            })),
        );
    }

    hasAdditionalInfo(): boolean {
        const scheduleData = this.schedule();
        return !!(scheduleData?.fabricator || scheduleData?.size || scheduleData?.dosageForm || scheduleData?.qtyForFullTest);
    }

    addYearlyTest() {
        const currentTests = this.yearlyTests();
        const nextYear = this.getNextAvailableYear();

        this.yearlyTests.set([
            ...currentTests,
            {
                year: nextYear,
                lotNumber: '',
                bulkLotNumber: '',
                testingStatus: TestingStatus.NOT_SCHEDULED,
                scheduledDate: null,
                testingCompleteDate: null,
                notes: '',
            } as EditableYearlyTest,
        ]);
    }

    removeYearlyTest(index: number) {
        const currentTests = this.yearlyTests();
        this.yearlyTests.set(currentTests.filter((_, i) => i !== index));
    }

    saveSchedule() {
        if (this.isEditMode()) {
            if (!this.validateYearlyTests()) {
                return;
            }
            // In edit mode, we only update yearly tests
            this.saving.set(true);
            this.saveYearlyTests(this.scheduleId()!);
        } else {
            // In create mode, validate and create schedule
            if (!this.form.valid) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Validation Error',
                    detail: 'Please fill in all required fields',
                });
                return;
            }

            if (!this.selectedProduct()) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Validation Error',
                    detail: 'Please select a product',
                });
                return;
            }

            const product = this.selectedProduct()!;
            
            // Validate that product has a clientProductNumber (required for productNumber field)
            if (!product.clientProductNumber || product.clientProductNumber.trim() === '') {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Validation Error',
                    detail: 'Selected product must have a product number. Please select a different product.',
                });
                return;
            }

            // Validate that product has a productName (required for productBrandName field)
            if (!product.productName || product.productName.trim() === '') {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Validation Error',
                    detail: 'Selected product must have a product name. Please select a different product.',
                });
                return;
            }

            if (!this.validateYearlyTests()) {
                return;
            }

            this.saving.set(true);

            const formData = this.form.value;

            const scheduleData = {
                productId: product.id,
                productNumber: product.clientProductNumber.trim(),
                productBrandName: product.productName.trim(),
                din: product.din,
                npn: product.npn,
                fabricator: formData.fabricator,
                size: formData.size,
                dosageForm: formData.dosageForm,
                qtyForFullTest: formData.qtyForFullTest,
            };

            this.createSchedule(scheduleData);
        }
    }

    createSchedule(scheduleData: any) {
        this.confirmatoryTestingService.createSchedule(scheduleData).subscribe({
            next: (schedule) => {
                // Save yearly tests
                this.saveYearlyTests(schedule.id);
            },
            error: (error: unknown) => {
                console.error('Error creating schedule:', error);
                
                // Extract error message from backend response
                let errorMessage = 'Failed to create schedule';
                if (error instanceof HttpErrorResponse) {
                    const httpError = error as HttpErrorResponse;
                    errorMessage = httpError.error?.message || httpError.message || errorMessage;
                } else if (error instanceof Error) {
                    errorMessage = error.message;
                }
                
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
                this.saving.set(false);
            },
        });
    }

    saveYearlyTests(scheduleId: string) {
        const currentTests = this.yearlyTests();
        const existingTests = this.existingYearlyTests();

        const createOperations = currentTests
            .filter((test) => !test.id)
            .map((test) => this.confirmatoryTestingService.addYearlyTest(scheduleId, this.buildCreatePayload(test)));

        const updateOperations = currentTests
            .filter((test): test is EditableYearlyTest & { id: string } => !!test.id)
            .filter((test) => this.hasYearlyTestChanged(existingTests.find((item) => item.id === test.id), test))
            .map((test) =>
                this.confirmatoryTestingService.updateYearlyTest(
                    scheduleId,
                    test.id!,
                    this.buildUpdatePayload(test),
                ),
            );

        const deleteOperations = existingTests
            .filter((test) => test.id && !currentTests.some((current) => current.id === test.id))
            .map((test) => this.confirmatoryTestingService.deleteYearlyTest(scheduleId, test.id!));

        const operations = [...createOperations, ...updateOperations, ...deleteOperations];
        const execution$ = operations.length
            ? forkJoin(operations).pipe(map(() => null))
            : of(null);

        execution$.subscribe({
            next: () => {
                this.confirmatoryTestingService.clearScheduleCache(scheduleId);
                this.confirmatoryTestingService.clearAllSchedulesCache();

                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: `Schedule ${this.isEditMode() ? 'updated' : 'created'} successfully`,
                });

                this.existingYearlyTests.set(
                    this.yearlyTests().map((test) => ({
                        ...test,
                        testingCompleteDate: test.testingCompleteDate ? new Date(test.testingCompleteDate) : null,
                    })),
                );

                this.saving.set(false);
                this.router.navigate(['/reports/confirmatory-testing', scheduleId]);
            },
            error: (error: unknown) => {
                console.error('Error saving yearly tests:', error);
                
                // Extract error message from backend response
                let errorMessage = 'Failed to save yearly tests';
                if (error instanceof HttpErrorResponse) {
                    const httpError = error as HttpErrorResponse;
                    errorMessage = httpError.error?.message || httpError.message || errorMessage;
                } else if (error instanceof Error) {
                    errorMessage = error.message;
                }
                
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: errorMessage,
                });
                this.saving.set(false);
            },
        });
    }

    private toEditableYearlyTest(test: YearlyTestRecordResponseDto): EditableYearlyTest {
        return {
            ...test,
            scheduledDate: test.scheduledDate ? new Date(test.scheduledDate) : null,
            testingCompleteDate: test.testingCompleteDate ? new Date(test.testingCompleteDate) : null,
        } as EditableYearlyTest;
    }

    private buildCreatePayload(test: EditableYearlyTest): CreateYearlyTestRecordRequestDto {
        return {
            year: Number(test.year),
            lotNumber: this.normalizeOptionalString(test.lotNumber),
            bulkLotNumber: this.normalizeOptionalString(test.bulkLotNumber),
            testingStatus: test.testingStatus,
            scheduledDate: this.formatDateForApi(test.scheduledDate) ?? undefined,
            testingCompleteDate: this.formatDateForApi(test.testingCompleteDate) ?? undefined,
            notes: this.normalizeOptionalString(test.notes),
        };
    }

    private buildUpdatePayload(test: EditableYearlyTest): UpdateYearlyTestRecordRequestDto {
        const payload: UpdateYearlyTestRecordRequestDto = {
            year: Number(test.year),
            testingStatus: test.testingStatus,
        };

        const lotNumber = this.normalizeOptionalStringForUpdate(test.lotNumber);
        if (lotNumber !== undefined) {
            (payload as any).lotNumber = lotNumber;
        }

        const bulkLotNumber = this.normalizeOptionalStringForUpdate(test.bulkLotNumber);
        if (bulkLotNumber !== undefined) {
            (payload as any).bulkLotNumber = bulkLotNumber;
        }

        // Include scheduledDate if changed or has value
        // Send null to explicitly clear, send value if set, omit if untouched
        const formattedScheduledDate = this.formatDateForApi(test.scheduledDate);
        if (formattedScheduledDate !== undefined) {
            (payload as any).scheduledDate = formattedScheduledDate;
        }

        // Include testingCompleteDate if changed or has value
        const formattedDate = this.formatDateForApi(test.testingCompleteDate);
        if (formattedDate !== undefined) {
            (payload as any).testingCompleteDate = formattedDate;
        }

        const notes = this.normalizeOptionalStringForUpdate(test.notes);
        if (notes !== undefined) {
            (payload as any).notes = notes;
        }

        return payload;
    }

    private hasYearlyTestChanged(original: EditableYearlyTest | undefined, updated: EditableYearlyTest): boolean {
        if (!original) {
            return true;
        }

        const normalizeText = (value?: string | null) => value?.trim() ?? '';

        const hasChangedField =
            Number(original.year) !== Number(updated.year) ||
            normalizeText(original.lotNumber) !== normalizeText(updated.lotNumber) ||
            normalizeText(original.bulkLotNumber) !== normalizeText(updated.bulkLotNumber) ||
            original.testingStatus !== updated.testingStatus ||
            normalizeText(original.notes) !== normalizeText(updated.notes);

        const originalScheduledDate = this.formatDateForComparison(original.scheduledDate);
        const updatedScheduledDate = this.formatDateForComparison(updated.scheduledDate);

        const originalCompleteDate = this.formatDateForComparison(original.testingCompleteDate);
        const updatedCompleteDate = this.formatDateForComparison(updated.testingCompleteDate);

        return hasChangedField || originalScheduledDate !== updatedScheduledDate || originalCompleteDate !== updatedCompleteDate;
    }

    private normalizeOptionalString(value?: string | null): string | undefined {
        const trimmed = value?.trim();
        return trimmed ? trimmed : undefined;
    }

    private normalizeOptionalStringForUpdate(value?: string | null): string | null | undefined {
        const trimmed = value?.trim();
        return trimmed ? trimmed : null;
    }

    private formatDateForApi(value: Date | string | null | undefined): string | null | undefined {
        if (value === null) {
            return null;
        }
        if (!value) {
            return undefined;
        }

        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) {
            return undefined;
        }

        return date.toISOString().split('T')[0];
    }

    private formatDateForComparison(value: Date | string | null | undefined): string | null {
        if (!value) {
            return null;
        }

        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) {
            return null;
        }

        return date.toISOString().split('T')[0];
    }

    private validateYearlyTests(): boolean {
        const tests = this.yearlyTests();

        if (!tests.length) {
            return true;
        }

        const seenYears = new Set<number>();

        for (let index = 0; index < tests.length; index++) {
            const rawYear = tests[index]?.year;
            const year = Number(rawYear);

            if (!Number.isInteger(year) || year < 2000 || year > 2100) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Validation Error',
                    detail: `Year must be a whole number between 2000 and 2100 (row ${index + 1}).`,
                });
                return false;
            }

            if (seenYears.has(year)) {
                this.messageService.add({
                    severity: 'warn',
                    summary: 'Validation Error',
                    detail: 'Each yearly test must have a unique year.',
                });
                return false;
            }

            seenYears.add(year);
        }

        return true;
    }

    private getNextAvailableYear(): number {
        const currentYear = new Date().getFullYear();
        const tests = this.yearlyTests();
        const years = tests
            .map((test) => Number(test.year))
            .filter((year) => Number.isInteger(year) && year >= 2000 && year <= 2100);

        if (!years.length) {
            return Math.min(Math.max(currentYear, 2000), 2100);
        }

        const existingYears = new Set(years);
        let candidate = Math.max(...years) + 1;

        if (candidate < 2000) {
            candidate = 2000;
        }

        while (candidate <= 2100 && existingYears.has(candidate)) {
            candidate += 1;
        }

        if (candidate > 2100) {
            return 2100;
        }

        return candidate;
    }
}

