import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationsModule } from '@qc/modules/organizations';
import { ProductEntity, ProductSiteRoleEntity } from './entities';
import { ProductRepository } from './repositories';
import { ProductService } from './services';
import { ProductController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([ProductEntity, ProductSiteRoleEntity]), OrganizationsModule],
    controllers: [ProductController],
    providers: [ProductRepository, ProductService],
    exports: [ProductService],
})
export class ProductsModule {}
