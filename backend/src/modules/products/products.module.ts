import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { OrganizationsModule } from '@qc/modules/organizations';
import { MLJobStatusModule } from '@qc/modules/ml-job-status';
import { MLPipelineService } from '@qc/modules/shipments/services/ml-pipeline.service';
import { SchemaConverterService } from '@qc/modules/shipments/services/schema-converter.service';
import {
    ProductEntity,
    ProductOrganizationRoleEntity,
    ProductTestingRequirementsEntity,
    SpecificationsEntity,
    PackagingComponentsEntity,
    ChangeControlFormsEntity,
    DeviationsEntity,
    BatchRecordsEntity,
    MpdDocumentEntity,
} from './entities';
import {
    ProductRepository,
    ProductOrganizationRoleRepository,
    ProductTestingRequirementsRepository,
    SpecificationsRepository,
    PackagingComponentsRepository,
    ChangeControlFormsRepository,
    DeviationsRepository,
    BatchRecordsRepository,
    MpdDocumentsRepository,
} from './repositories';
import {
    ProductService,
    ProductOrganizationRoleService,
    ProductTestingRequirementsService,
    SpecificationsService,
    PackagingComponentsService,
    ChangeControlFormsService,
    DeviationsService,
    BatchRecordsService,
} from './services';
import {
    ProductController,
    SpecificationsController,
    PackagingComponentsController,
    ChangeControlFormsController,
    DeviationsController,
    BatchRecordsController,
} from './controllers';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ProductEntity,
            ProductOrganizationRoleEntity,
            ProductTestingRequirementsEntity,
            SpecificationsEntity,
            PackagingComponentsEntity,
            ChangeControlFormsEntity,
            DeviationsEntity,
            BatchRecordsEntity,
            MpdDocumentEntity,
        ]),
        HttpModule,
        OrganizationsModule,
        MLJobStatusModule,
    ],
    controllers: [
        ProductController,
        SpecificationsController,
        PackagingComponentsController,
        ChangeControlFormsController,
        DeviationsController,
        BatchRecordsController,
    ],
    providers: [
        ProductRepository,
        ProductService,
        ProductOrganizationRoleRepository,
        ProductOrganizationRoleService,
        ProductTestingRequirementsRepository,
        ProductTestingRequirementsService,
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
        MLPipelineService,
        SchemaConverterService,
    ],
    exports: [
        ProductService,
        ProductOrganizationRoleService,
        ProductTestingRequirementsService,
        SpecificationsService,
        PackagingComponentsService,
        ChangeControlFormsService,
        DeviationsService,
        BatchRecordsService,
    ],
})
export class ProductsModule {}
