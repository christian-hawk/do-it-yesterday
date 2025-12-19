import { Injectable, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Observable, forkJoin, of } from 'rxjs';
import { map, switchMap, catchError } from 'rxjs/operators';
import { ProductResponseDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { DosageForm, SizeUnit, Schedule, DiscontinuationStatus } from '@qc/shared/enums';
import { ProductService } from '@/app/core/services/product.service';
import {
    ProductTestingRequirementsService,
    ProductTestingRequirementsResponseDto,
} from '@/app/core/services/product-testing-requirements.service';
import {
    ProductSampleRequirementsService,
    ProductSampleRequirementsResponseDto,
} from '@/app/core/services/product-sample-requirements.service';
import { ProductSpecificationsService, ProductSpecification } from '@/app/core/services/product-specifications.service';
import {
    ProductPackagingComponentsService,
    ProductPackagingComponent,
} from '@/app/core/services/product-packaging-components.service';
import { BatchRecordsService, BatchRecordsResponseDto } from '@/app/core/services/batch-records.service';
import { DeviationsService, DeviationsResponseDto } from '@/app/core/services/deviations.service';
import { ChangeControlFormsService, ChangeControlFormsResponseDto } from '@/app/core/services/change-control-forms.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { OrganizationService } from '@/app/core/services/organization.service';
import { ProductFormData } from '../interfaces';

@Injectable()
export class ProductFormService {
    private fb = inject(FormBuilder);
    private productService = inject(ProductService);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private sampleRequirementsService = inject(ProductSampleRequirementsService);
    private specificationsService = inject(ProductSpecificationsService);
    private packagingComponentsService = inject(ProductPackagingComponentsService);
    private batchRecordsService = inject(BatchRecordsService);
    private deviationsService = inject(DeviationsService);
    private changeControlFormsService = inject(ChangeControlFormsService);
    private clientRecordsService = inject(ClientRecordsService);
    private organizationService = inject(OrganizationService);

    // Dropdown options
    readonly dosageFormOptions = [
        { label: 'Select dosage form', value: null },
        ...Object.values(DosageForm).map((value) => ({ label: value, value })),
    ];
    readonly sizeUnitOptions = [
        { label: 'Select unit', value: null },
        ...Object.values(SizeUnit).map((value) => ({ label: value, value })),
    ];
    readonly scheduleOptions = [
        { label: 'Select schedule', value: null },
        ...Object.values(Schedule).map((value) => ({ label: value, value })),
    ];
    readonly discontinuationStatusOptions = [
        { label: 'Select status', value: null },
        ...Object.values(DiscontinuationStatus).map((value) => ({ label: value, value })),
    ];

    createBasicProductForm(): FormGroup {
        return this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            approvalLaunchNotes: [''],
            discontinuationNotes: [''],
        });
    }

    createFullProductForm(): FormGroup {
        return this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            clientProductNumber: ['', [Validators.maxLength(100)]],
            size: [null, [Validators.min(0)]],
            sizeUnit: [null],
            dosageForm: [null],
            din: ['', [Validators.maxLength(50)]],
            npn: ['', [Validators.maxLength(50)]],
            upcGtin: ['', [Validators.maxLength(50)]],
            activeIngredients: [''],
            shelfLifeMonths: [null, [Validators.min(0)]],
            schedule: [null],
            labelledStorageConditions: ['', [Validators.maxLength(255)]],
            discontinuationStatus: [null],
            approvalLaunchNotes: [''],
            discontinuationNotes: [''],
        });
    }

    saveProduct(formValue: any, isCreateMode: boolean, existingProductId?: string): Observable<ProductResponseDto> {
        if (isCreateMode) {
            return this.productService.createProduct(formValue);
        } else {
            return this.productService.updateProduct(existingProductId!, formValue);
        }
    }

    saveLocalDataForProduct(productId: string, formData: ProductFormData): Observable<any> | null {
        const saveOperations: Observable<any>[] = [];

        if (formData.localTestingRequirements.length > 0) {
            const testingRequirementsToSave = formData.localTestingRequirements.map((item) => ({
                ...item,
                productId,
                id: undefined,
            }));

            testingRequirementsToSave.forEach((item) => {
                saveOperations.push(this.testingRequirementsService.create(productId, item));
            });
        }

        if (formData.localOrganizationRoles.length > 0) {
            const organizationRolesToSave = formData.localOrganizationRoles.map((item) => ({
                productId,
                organizationId: item.organizationId,
                roleType: item.roleType,
                isPrimaryForRole: item.isPrimaryForRole,
                notes: item.notes,
            }));

            organizationRolesToSave.forEach((item) => {
                saveOperations.push(this.clientRecordsService.addProductOrganizationRole(productId, item));
            });
        }

        if (saveOperations.length > 0) {
            return forkJoin(saveOperations);
        }

        return null;
    }

    loadProductData(productId: string): Observable<{
        organizationRoles: ProductOrganizationRoleResponseDto[];
        testingRequirements: ProductTestingRequirementsResponseDto[];
        sampleRequirements: ProductSampleRequirementsResponseDto[];
        specifications: ProductSpecification[];
        packagingComponents: ProductPackagingComponent[];
        batchRecords: BatchRecordsResponseDto[];
        deviations: DeviationsResponseDto[];
        changeControlForms: ChangeControlFormsResponseDto[];
    }> {
        return forkJoin({
            organizationRoles: this.clientRecordsService.getProductOrganizationRoles(productId).pipe(
                switchMap((roles) => {
                    if (roles.length === 0) {
                        return of([]);
                    }

                    // Load organization names for each role
                    const roleWithOrgNames$ = roles.map((role) =>
                        this.organizationService.getOrganization(role.organizationId).pipe(
                            map((org) => ({
                                ...role,
                                organizationName: org.organizationName,
                            })),
                            catchError((error) => {
                                console.warn(`Failed to load organization ${role.organizationId}:`, error);
                                return of(role); // Return role without organizationName if loading fails
                            }),
                        ),
                    );

                    return forkJoin(roleWithOrgNames$);
                }),
            ),
            testingRequirements: this.testingRequirementsService.getByProductId(productId),
            sampleRequirements: this.sampleRequirementsService.getByProductId(productId),
            specifications: this.specificationsService.getByProductId(productId),
            packagingComponents: this.packagingComponentsService.getByProductId(productId),
            batchRecords: this.batchRecordsService.getByProductId(productId),
            deviations: this.deviationsService.getByProductId(productId),
            changeControlForms: this.changeControlFormsService.getByProductId(productId),
        });
    }

    initializeFormData(): ProductFormData {
        return {
            localTestingRequirements: [],
            localSampleRequirements: [],
            localSpecifications: [],
            localPackagingComponents: [],
            localBatchRecords: [],
            localDeviations: [],
            localChangeControlForms: [],
            localOrganizationRoles: [],
            serverTestingRequirements: [],
            serverSampleRequirements: [],
            serverSpecifications: [],
            serverPackagingComponents: [],
            serverBatchRecords: [],
            serverDeviations: [],
            serverChangeControlForms: [],
            serverOrganizationRoles: [],
        };
    }
}
