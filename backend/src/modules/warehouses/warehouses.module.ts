import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContactsModule } from '../contacts/contacts.module';
import { WarehouseDetailsEntity, WarehouseProductManagementEntity } from './entities';
import { WarehouseDetailsRepository, WarehouseProductManagementRepository } from './repositories';
import { WarehouseDetailsService, WarehouseProductManagementService } from './services';
import { WarehouseDetailsController, WarehouseProductManagementController } from './controllers';
import { ShippingProcessConfigEntity } from '../client-information-records/entities/shipping-process-config.entity';

@Module({
    imports: [TypeOrmModule.forFeature([WarehouseDetailsEntity, WarehouseProductManagementEntity, ShippingProcessConfigEntity]), ContactsModule],
    controllers: [WarehouseDetailsController, WarehouseProductManagementController],
    providers: [
        WarehouseDetailsRepository,
        WarehouseDetailsService,
        WarehouseProductManagementRepository,
        WarehouseProductManagementService,
    ],
    exports: [WarehouseDetailsService, WarehouseProductManagementService],
})
export class WarehousesModule { }
