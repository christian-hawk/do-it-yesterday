import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@nestjs/axios';
import { ShipmentsController } from './shipments.controller';
import { ShipmentsService } from './shipments.service';
import {
    ShipmentEntity,
    LotEntity,
    ShipmentDocumentEntity,
    DocumentParsedFieldEntity,
    DocumentTableEntity,
    QualityReviewEntity,
    ExpiryVerificationEntity,
    FinalDispositionEntity,
    DeviationEntity,
    ShipmentAssigneeEntity,
    ShipmentChecklistItemEntity,
} from './entities';
import { ShipmentsRepository } from './repositories/shipments.repository';
import { DocumentProcessingService } from './services/document-processing.service';
import { MLPipelineService } from './services/ml-pipeline.service';
import { SchemaConverterService } from './services/schema-converter.service';
import { LotsRepository } from './repositories/lots.repository';
import { ShipmentDocumentsRepository } from './repositories/shipment-documents.repository';
import { AuditModule } from '@qc/modules/audit/audit.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ShipmentEntity,
            LotEntity,
            ShipmentDocumentEntity,
            DocumentParsedFieldEntity,
            DocumentTableEntity,
            QualityReviewEntity,
            ExpiryVerificationEntity,
            FinalDispositionEntity,
            DeviationEntity,
            ShipmentAssigneeEntity,
            ShipmentChecklistItemEntity,
        ]),
        HttpModule,
        AuditModule,
    ],
    controllers: [ShipmentsController],
    providers: [
        ShipmentsService,
        ShipmentsRepository,
        LotsRepository,
        ShipmentDocumentsRepository,
        DocumentProcessingService,
        MLPipelineService,
        SchemaConverterService,
    ],
    exports: [ShipmentsService],
})
export class ShipmentsModule {}
