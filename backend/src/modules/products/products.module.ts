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
import {
    ProductEntity,
    ProductOrganizationRoleEntity,
    ProductTestingRequirementsEntity,
    ProductSampleRequirementsEntity,
    SpecificationsEntity,
    PackagingComponentsEntity,
    ChangeControlFormsEntity,
    DeviationsEntity,
    BatchRecordsEntity,
    MpdDocumentEntity,
    ProductVersionChangeEntity,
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
} from './repositories';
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
            SpecificationsEntity,
            PackagingComponentsEntity,
            ChangeControlFormsEntity,
            DeviationsEntity,
            BatchRecordsEntity,
            MpdDocumentEntity,
            ProductVersionChangeEntity,
        ]),
        HttpModule,
        OrganizationsModule,
        ContactsModule,
        MLJobStatusModule,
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
        MLPipelineService,
        SchemaConverterService,
    ],
    exports: [
        ProductService,
        ProductOrganizationRoleService,
        ProductTestingRequirementsService,
        ProductSampleRequirementsService,
        SpecificationsService,
        PackagingComponentsService,
        ChangeControlFormsService,
        DeviationsService,
        BatchRecordsService,
    ],
})
export class ProductsModule { }
