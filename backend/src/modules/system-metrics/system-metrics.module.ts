import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SystemMetricsController } from './system-metrics.controller';
import { SystemMetricsService } from './system-metrics.service';
import { ShipmentDocumentEntity } from '../shipments/entities/shipment-document.entity';
import { ShipmentEntity } from '../shipments/entities/shipment.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProductEntity } from '../products/entities/product.entity';
import { OrganizationEntity } from '../organizations/entities/organization.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ShipmentDocumentEntity,
            ShipmentEntity,
            AuditLogEntity,
            ProductEntity,
            OrganizationEntity,
        ]),
    ],
    controllers: [SystemMetricsController],
    providers: [SystemMetricsService],
    exports: [SystemMetricsService],
})
export class SystemMetricsModule {}
