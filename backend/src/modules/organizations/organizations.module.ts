import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrganizationEntity } from './entities';
import { OrganizationRepository } from './repositories';
import { OrganizationService } from './services';
import { OrganizationsController } from './controllers';
import { ContactsModule } from '@qc/modules/contacts';

@Module({
    imports: [
        TypeOrmModule.forFeature([OrganizationEntity]),
        ContactsModule
    ],
    controllers: [OrganizationsController],
    providers: [OrganizationService, OrganizationRepository],
    exports: [OrganizationService],
})
export class OrganizationsModule {}
