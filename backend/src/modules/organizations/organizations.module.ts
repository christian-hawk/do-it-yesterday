import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationEntity } from './entities';
import { OrganizationRepository } from './repositories';
import { OrganizationService } from './services';
import { OrganizationsController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([OrganizationEntity])],
    controllers: [OrganizationsController],
    providers: [OrganizationService, OrganizationRepository],
    exports: [OrganizationService],
})
export class OrganizationsModule {} 