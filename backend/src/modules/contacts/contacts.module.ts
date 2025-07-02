import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactEntity, EntityContactEntity } from './entities';
import { ContactRepository, EntityContactRepository } from './repositories';
import { ContactService, EntityContactService } from './services';
import { ContactsController, EntityContactController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([ContactEntity, EntityContactEntity])],
    controllers: [ContactsController, EntityContactController],
    providers: [ContactService, ContactRepository, EntityContactService, EntityContactRepository],
    exports: [ContactService, EntityContactService],
})
export class ContactsModule {}
