import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WarehouseDetailsEntity, WarehouseProductManagementEntity } from './entities';
import { WarehouseDetailsRepository, WarehouseProductManagementRepository } from './repositories';
import { WarehouseDetailsService, WarehouseProductManagementService } from './services';
import { WarehouseDetailsController, WarehouseProductManagementController } from './controllers';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            WarehouseDetailsEntity,
            WarehouseProductManagementEntity,
        ]),
    ],
    controllers: [
        WarehouseDetailsController,
        WarehouseProductManagementController,
    ],
    providers: [
        WarehouseDetailsRepository,
        WarehouseDetailsService,
        WarehouseProductManagementRepository,
        WarehouseProductManagementService,
    ],
    exports: [
        WarehouseDetailsService,
        WarehouseProductManagementService,
    ],
})
export class WarehousesModule {} 