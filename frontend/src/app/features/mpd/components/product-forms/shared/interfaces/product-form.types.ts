import { ProductResponseDto, CreateProductRequestDto, ProductOrganizationRoleResponseDto } from '@qc/shared/dto';
import { ProductTestingRequirementsResponseDto } from '@/app/core/services/product-testing-requirements.service';
import { ProductSampleRequirementsResponseDto } from '@/app/core/services/product-sample-requirements.service';
import { ProductPreservativesResponseDto } from '@/app/core/services/product-preservatives.service';
import { ProductProcessValidationsResponseDto } from '@/app/core/services/product-process-validations.service';
import { ApprovedCarrierConfig } from '@/app/core/services/product.service';
import { ProductSpecification } from '@/app/core/services/product-specifications.service';
import { ProductPackagingComponent } from '@/app/core/services/product-packaging-components.service';
import { BatchRecordsResponseDto } from '@/app/core/services/batch-records.service';
import { DeviationsResponseDto } from '@/app/core/services/deviations.service';
import { ChangeControlFormsResponseDto } from '@/app/core/services/change-control-forms.service';

export enum ProductFormMode {
    SELECTOR = 'selector',
    BASIC_FORM = 'basic_form',
    FULL_FORM = 'full_form',
}

export interface LocalProductOrganizationRole extends ProductOrganizationRoleResponseDto {
    organizationName?: string;
    organizationDraft?: any;
}

export interface ProductFormInputs {
    initialProduct: ProductResponseDto | null;
    isCreateMode: boolean;
    mode: ProductFormMode;
    label: string;
    required: boolean;
    disabled: boolean;
    showCreateButton: boolean;
    clientRecordId: string | null;
}

export interface ProductFormOutputs {
    formSubmit: CreateProductRequestDto;
    validationChange: boolean;
    productSelected: ProductResponseDto;
    productCleared: void;
    productUpdated: ProductResponseDto;
}

export type ProductCurrentMode = 'search' | 'create' | 'display' | 'edit';

export interface ProductFormData {
    localTestingRequirements: ProductTestingRequirementsResponseDto[];
    localSampleRequirements: ProductSampleRequirementsResponseDto[];
    localPreservatives: ProductPreservativesResponseDto[];
    localProcessValidations: ProductProcessValidationsResponseDto[];
    localApprovedCarriers: ApprovedCarrierConfig[];
    localOrganizationRoles: LocalProductOrganizationRole[];
    localSpecifications: ProductSpecification[];
    localPackagingComponents: ProductPackagingComponent[];
    localBatchRecords: BatchRecordsResponseDto[];
    localDeviations: DeviationsResponseDto[];
    localChangeControlForms: ChangeControlFormsResponseDto[];
    serverSpecifications: ProductSpecification[];
    serverPackagingComponents: ProductPackagingComponent[];
    serverBatchRecords: BatchRecordsResponseDto[];
    serverDeviations: DeviationsResponseDto[];
    serverChangeControlForms: ChangeControlFormsResponseDto[];
    serverTestingRequirements: ProductTestingRequirementsResponseDto[];
    serverSampleRequirements: ProductSampleRequirementsResponseDto[];
    serverPreservatives: ProductPreservativesResponseDto[];
    serverProcessValidations: ProductProcessValidationsResponseDto[];
    serverApprovedCarriers: ApprovedCarrierConfig[];
    serverOrganizationRoles: LocalProductOrganizationRole[];
}

export interface ProductSaveOperation {
    productId: string;
    isCreate: boolean;
}
