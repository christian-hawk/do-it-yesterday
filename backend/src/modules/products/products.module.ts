import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationsModule } from '@qc/modules/organizations';
import { ProductEntity, ProductOrganizationRoleEntity } from './entities';
import { ProductRepository } from './repositories';
import { ProductService } from './services';
import { ProductController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([ProductEntity, ProductOrganizationRoleEntity]), OrganizationsModule],
    controllers: [ProductController],
    providers: [ProductRepository, ProductService],
    exports: [ProductService],
})
export class ProductsModule {}
