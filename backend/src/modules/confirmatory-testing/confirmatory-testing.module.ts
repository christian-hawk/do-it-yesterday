import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsModule } from '@qc/modules/products';
import { ConfirmatoryTestingScheduleEntity, YearlyTestRecordEntity } from './entities';
import { ConfirmatoryTestingScheduleRepository, YearlyTestRecordRepository } from './repositories';
import { ConfirmatoryTestingService } from './services';
import {
    ConfirmatoryTestingController,
    ProductConfirmatoryTestingController,
} from './controllers';

@Module({
    imports: [
        TypeOrmModule.forFeature([ConfirmatoryTestingScheduleEntity, YearlyTestRecordEntity]),
        ProductsModule,
    ],
    controllers: [ConfirmatoryTestingController, ProductConfirmatoryTestingController],
    providers: [ConfirmatoryTestingScheduleRepository, YearlyTestRecordRepository, ConfirmatoryTestingService],
    exports: [ConfirmatoryTestingService],
})
export class ConfirmatoryTestingModule {}

