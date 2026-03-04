import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { OrganizationsModule } from '@qc/modules/organizations';
import { ContactsModule } from '@qc/modules/contacts';
import { MLJobStatusModule } from '@qc/modules/ml-job-status';
import { RbacModule } from '@qc/modules/rbac';
import { NotificationsModule } from '@qc/modules/notifications';
import { AuditModule } from '@qc/modules/audit';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { SchemaConverterService } from '@qc/modules/shipments/services/schema-converter.service';
import { PdfGeneratorService } from '@qc/modules/shipments/services/pdf-generator.service';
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
    ProductVersionChangeEntity,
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
    ProductVersionChangeRepository,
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
import { ProductVersioningService } from './services/product-versioning.service';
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
            ProductVersionChangeEntity,
            FinishedProductSpecificationDocumentEntity,
            ApprovedCarrierDocumentEntity,
        ]),
        HttpModule,
        OrganizationsModule,
        ContactsModule,
        MLJobStatusModule,
        NotificationsModule,
        RbacModule,
        NotificationsModule,
        AuditModule,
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
        ProductVersionChangeRepository,
        ProductVersioningService,
        FinishedProductSpecificationDocumentsRepository,
        ApprovedCarrierDocumentsRepository,
        MLPipelineService,
        SchemaConverterService,
        PdfGeneratorService,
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
