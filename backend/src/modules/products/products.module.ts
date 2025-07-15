import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationsModule } from '@qc/modules/organizations';
import { ProductEntity, ProductOrganizationRoleEntity } from './entities';
import { ProductRepository, ProductOrganizationRoleRepository } from './repositories';
import { ProductService, ProductOrganizationRoleService } from './services';
import { ProductController, ProductOrganizationRoleController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([ProductEntity, ProductOrganizationRoleEntity]), OrganizationsModule],
    controllers: [ProductController, ProductOrganizationRoleController],
    providers: [ProductRepository, ProductService, ProductOrganizationRoleRepository, ProductOrganizationRoleService],
    exports: [ProductService, ProductOrganizationRoleService],
})
export class ProductsModule {}
