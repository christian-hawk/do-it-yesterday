import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsModule } from '@qc/modules/products';
import { NotificationsModule } from '@qc/modules/notifications';
import { RbacModule } from '@qc/modules/rbac/rbac.module';
import { ConfirmatoryTestingScheduleEntity, YearlyTestRecordEntity } from './entities';
import { ConfirmatoryTestingScheduleRepository, YearlyTestRecordRepository } from './repositories';
import { ConfirmatoryTestingService, ConfirmatoryTestingReminderService } from './services';
import {
    ConfirmatoryTestingController,
    ProductConfirmatoryTestingController,
} from './controllers';

@Module({
    imports: [
        TypeOrmModule.forFeature([ConfirmatoryTestingScheduleEntity, YearlyTestRecordEntity]),
        ProductsModule,
        NotificationsModule,
        RbacModule,
    ],
    controllers: [ConfirmatoryTestingController, ProductConfirmatoryTestingController],
    providers: [
        ConfirmatoryTestingScheduleRepository,
        YearlyTestRecordRepository,
        ConfirmatoryTestingService,
        ConfirmatoryTestingReminderService,
    ],
    exports: [ConfirmatoryTestingService],
})
export class ConfirmatoryTestingModule {}

