import { Injectable, inject, signal } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import { ProductResponseDto, CreateProductRequestDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { DosageForm, SizeUnit, Schedule, DiscontinuationStatus } from '@qc/shared/enums';
import { ProductService, ApprovedCarrierConfig } from '@/app/core/services/product.service';
import {
    ProductTestingRequirementsService,
    ProductTestingRequirementsResponseDto,
} from '@/app/core/services/product-testing-requirements.service';
import {
    ProductSampleRequirementsService,
    ProductSampleRequirementsResponseDto,
} from '@/app/core/services/product-sample-requirements.service';
import {
    ProductPreservativesService,
    ProductPreservativesResponseDto,
} from '@/app/core/services/product-preservatives.service';
import { ProductProcessValidationsService, ProductProcessValidationsResponseDto } from '@/app/core/services/product-process-validations.service';
import { ClientRecordsService } from '@/app/core/services/client-records.service';
import { LocalProductOrganizationRole, ProductFormData } from '../interfaces';
import { ProductSpecification, ProductSpecificationsService } from '@/app/core/services/product-specifications.service';
import { ProductPackagingComponent, ProductPackagingComponentsService } from '@/app/core/services/product-packaging-components.service';
import { BatchRecordsResponseDto, BatchRecordsService } from '@/app/core/services/batch-records.service';
import { DeviationsResponseDto, DeviationsService } from '@/app/core/services/deviations.service';
import { ChangeControlFormsResponseDto, ChangeControlFormsService } from '@/app/core/services/change-control-forms.service';

@Injectable()
export class ProductFormService {
    private fb = inject(FormBuilder);
    private productService = inject(ProductService);
    private testingRequirementsService = inject(ProductTestingRequirementsService);
    private sampleRequirementsService = inject(ProductSampleRequirementsService);
    private preservativesService = inject(ProductPreservativesService);
    private processValidationsService = inject(ProductProcessValidationsService);
    private clientRecordsService = inject(ClientRecordsService);
    private specificationsService = inject(ProductSpecificationsService);
    private packagingComponentsService = inject(ProductPackagingComponentsService);
    private batchRecordsService = inject(BatchRecordsService);
    private deviationsService = inject(DeviationsService);
    private changeControlFormsService = inject(ChangeControlFormsService);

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
            uicDescription: [''],
            uicExpiry: [null],
            approvalLaunchNotes: [''],
            discontinuationNotes: [''],
            generalComments: [''],
        });
    }

    createFullProductForm(): FormGroup {
        return this.fb.group({
            productName: ['', [Validators.required, Validators.maxLength(255)]],
            alternateName: ['', [Validators.maxLength(255)]],
            clientProductNumber: ['', [Validators.maxLength(100)]],
            productItemCode: ['', [Validators.maxLength(256)]],
            clientInformationRecordId: [null],
            mraStatus: ['', [Validators.maxLength(256)]],
            picsStatus: ['', [Validators.maxLength(256)]],
            uicDescription: [''],
            uicExpiry: [null],
            qcGvpResponsibleForPv: [false],
            qcRegulatoryResponsibleForProductLifecycle: [false],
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
            generalComments: [''],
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

        if (formData.localPreservatives.length > 0) {
            const preservativesToSave = formData.localPreservatives.map((item) => ({
                name: item.name,
                concentration: item.concentration,
            }));

            preservativesToSave.forEach((item) => {
                saveOperations.push(this.preservativesService.create(productId, item));
            });
        }

        if (formData.localProcessValidations.length > 0) {
            const validationsToSave = formData.localProcessValidations.map((item) => ({
                protocolNumber: item.protocolNumber,
                reportNumber: item.reportNumber,
            }));

            validationsToSave.forEach((item) => {
                saveOperations.push(this.processValidationsService.create(productId, item));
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
        preservatives: ProductPreservativesResponseDto[];
        processValidations: ProductProcessValidationsResponseDto[];
        specifications: ProductSpecification[];
        packagingComponents: ProductPackagingComponent[];
        batchRecords: BatchRecordsResponseDto[];
        deviations: DeviationsResponseDto[];
        changeControlForms: ChangeControlFormsResponseDto[];
        approvedCarriers: ApprovedCarrierConfig[];
    }> {
        return forkJoin({
            organizationRoles: this.clientRecordsService.getProductOrganizationRoles(productId),
            testingRequirements: this.testingRequirementsService.getByProductId(productId),
            sampleRequirements: this.sampleRequirementsService.getByProductId(productId),
            preservatives: this.preservativesService.getByProductId(productId),
            processValidations: this.processValidationsService.getByProductId(productId),
            approvedCarriers: this.productService.getApprovedCarriers(productId),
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
            localApprovedCarriers: [],
            localPreservatives: [],
            localProcessValidations: [],
            serverTestingRequirements: [],
            serverSampleRequirements: [],
            serverSpecifications: [],
            serverPackagingComponents: [],
            serverBatchRecords: [],
            serverDeviations: [],
            serverChangeControlForms: [],
            serverOrganizationRoles: [],
            serverApprovedCarriers: [],
            serverPreservatives: [],
            serverProcessValidations: [],
        };
    }
}
