import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactEntity } from './entities';
import { ContactRepository } from './repositories';
import { ContactService } from './services';
import { ContactsController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([ContactEntity])],
    controllers: [ContactsController],
    providers: [ContactService, ContactRepository],
    exports: [ContactService],
})
export class ContactsModule {}
