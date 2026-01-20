import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { OrganizationsModule } from '@qc/modules/organizations';
import { MLJobStatusModule } from '@qc/modules/ml-job-status';
import { RbacModule } from '@qc/modules/rbac';
import { NotificationsModule } from '@qc/modules/notifications';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { SchemaConverterService } from '@qc/modules/shipments/services/schema-converter.service';
import { ApprovedCarrierDocumentEntity } from '@qc/modules/client-information-records/entities';
import { ApprovedCarrierDocumentsRepository } from '@qc/modules/client-information-records/repositories';
import {
    ProductEntity,
    ProductOrganizationRoleEntity,
    ProductTestingRequirementsEntity,
    ProductSampleRequirementsEntity,
    ProductPreservativeEntity,
    ProductProcessValidationEntity,
    SpecificationsEntity,
    PackagingComponentsEntity,
    ChangeControlFormsEntity,
    DeviationsEntity,
    BatchRecordsEntity,
    MpdDocumentEntity,
    FinishedProductSpecificationDocumentEntity,
} from './entities';
import {
    ProductRepository,
    ProductOrganizationRoleRepository,
    ProductTestingRequirementsRepository,
    ProductSampleRequirementsRepository,
    SpecificationsRepository,
    PackagingComponentsRepository,
    ChangeControlFormsRepository,
    DeviationsRepository,
    BatchRecordsRepository,
    MpdDocumentsRepository,
    FinishedProductSpecificationDocumentsRepository,
} from './repositories';
import { ProductPreservativesRepository } from './repositories/product-preservatives.repository';
import {
    ProductService,
    ProductOrganizationRoleService,
    ProductTestingRequirementsService,
    ProductSampleRequirementsService,
    SpecificationsService,
    PackagingComponentsService,
    ChangeControlFormsService,
    DeviationsService,
    BatchRecordsService,
} from './services';
import { ProductPreservativesService } from './services/product-preservatives.service';
import { ProductProcessValidationsRepository } from './repositories/product-process-validations.repository';
import { ProductProcessValidationsService } from './services/product-process-validations.service';
import {
    ProductController,
    SpecificationsController,
    PackagingComponentsController,
    ChangeControlFormsController,
    DeviationsController,
    BatchRecordsController,
} from './controllers';
import { DocumentComparisonController } from './controllers/document-comparison.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ProductEntity,
            ProductOrganizationRoleEntity,
            ProductTestingRequirementsEntity,
            ProductSampleRequirementsEntity,
            ProductPreservativeEntity,
            ProductProcessValidationEntity,
            SpecificationsEntity,
            PackagingComponentsEntity,
            ChangeControlFormsEntity,
            DeviationsEntity,
            BatchRecordsEntity,
            MpdDocumentEntity,
            FinishedProductSpecificationDocumentEntity,
            ApprovedCarrierDocumentEntity,
        ]),
        HttpModule,
        OrganizationsModule,
        MLJobStatusModule,
        NotificationsModule,
        RbacModule,
    ],
    controllers: [
        ProductController,
        SpecificationsController,
        PackagingComponentsController,
        ChangeControlFormsController,
        DeviationsController,
        BatchRecordsController,
        DocumentComparisonController,
    ],
    providers: [
        ProductRepository,
        ProductService,
        ProductOrganizationRoleRepository,
        ProductOrganizationRoleService,
        ProductTestingRequirementsRepository,
        ProductTestingRequirementsService,
        ProductSampleRequirementsRepository,
        ProductSampleRequirementsService,
        ProductPreservativesRepository,
        ProductPreservativesService,
        ProductProcessValidationsRepository,
        ProductProcessValidationsService,
        SpecificationsRepository,
        SpecificationsService,
        PackagingComponentsRepository,
        PackagingComponentsService,
        ChangeControlFormsRepository,
        ChangeControlFormsService,
        DeviationsRepository,
        DeviationsService,
        BatchRecordsRepository,
        BatchRecordsService,
        MpdDocumentsRepository,
        FinishedProductSpecificationDocumentsRepository,
        ApprovedCarrierDocumentsRepository,
        MLPipelineService,
        SchemaConverterService,
    ],
    exports: [
        ProductService,
        ProductOrganizationRoleService,
        ProductTestingRequirementsService,
        ProductSampleRequirementsService,
        ProductPreservativesService,
        ProductProcessValidationsService,
        SpecificationsService,
        PackagingComponentsService,
        ChangeControlFormsService,
        DeviationsService,
        BatchRecordsService,
    ],
})
export class ProductsModule { }
