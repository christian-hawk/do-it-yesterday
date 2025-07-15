import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationsModule } from '@qc/modules/organizations';
import { 
    ProductEntity, 
    ProductOrganizationRoleEntity,
    ProductTestingRequirementsEntity,
    SpecificationsEntity,
    PackagingComponentsEntity,
    ChangeControlFormsEntity,
    DeviationsEntity,
    BatchRecordsEntity
} from './entities';
import { 
    ProductRepository, 
    ProductOrganizationRoleRepository,
    ProductTestingRequirementsRepository,
    SpecificationsRepository,
    PackagingComponentsRepository,
    ChangeControlFormsRepository,
    DeviationsRepository,
    BatchRecordsRepository
} from './repositories';
import { 
    ProductService, 
    ProductOrganizationRoleService,
    ProductTestingRequirementsService,
    SpecificationsService,
    PackagingComponentsService,
    ChangeControlFormsService,
    DeviationsService,
    BatchRecordsService
} from './services';
import { 
    ProductController, 
    ProductOrganizationRoleController,
    ProductTestingRequirementsController,
    SpecificationsController,
    PackagingComponentsController,
    ChangeControlFormsController,
    DeviationsController,
    BatchRecordsController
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
            BatchRecordsEntity
        ]), 
        OrganizationsModule
    ],
    controllers: [
        ProductController, 
        ProductOrganizationRoleController,
        ProductTestingRequirementsController,
        SpecificationsController,
        PackagingComponentsController,
        ChangeControlFormsController,
        DeviationsController,
        BatchRecordsController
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
        BatchRecordsService
    ],
    exports: [
        ProductService, 
        ProductOrganizationRoleService,
        ProductTestingRequirementsService,
        SpecificationsService,
        PackagingComponentsService,
        ChangeControlFormsService,
        DeviationsService,
        BatchRecordsService
    ],
})
export class ProductsModule {}
