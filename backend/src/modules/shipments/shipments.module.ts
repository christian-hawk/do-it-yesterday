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
    ShipmentAssigneeEntity,
    ShipmentChecklistItemEntity,
    DeviationDetectionEntity,
} from './entities';
import { PdfTemplateEntity } from './entities/pdf-template.entity';
import { DocumentFieldValidationEntity } from './entities/document-field-validation.entity';
import { ShipmentsRepository } from './repositories/shipments.repository';
import { DocumentProcessingService } from './services/document-processing.service';
import { MLPipelineService } from './services/ml-pipeline.service';
import { SchemaConverterService } from './services/schema-converter.service';
import { FieldValidationService } from './services/field-validation.service';
import { PdfGeneratorService } from './services/pdf-generator.service';
import { TestRequestPdfService } from './services/test-request-pdf.service';
import { PdfTemplateService } from './services/pdf-template.service';
import { TemplateLoaderService } from './services/template-loader.service';
import { DynamicTestRequestPdfService } from './services/dynamic-test-request-pdf.service';
import { PackagingInspectionPdfService } from './services/packaging-inspection-pdf.service';
import { DocumentComparisonService } from './services/document-comparison.service';
import { DeviationDetectionService } from './services/deviation-detection.service';
import { DispositionDeadlineReminderService } from './services/disposition-deadline-reminder.service';
import { LotsRepository } from './repositories/lots.repository';
import { ShipmentDocumentsRepository } from './repositories/shipment-documents.repository';
import { DocumentFieldValidationsRepository } from './repositories/document-field-validations.repository';
import { AuditModule } from '@qc/modules/audit/audit.module';
import { DocumentComparisonModule } from '@qc/modules/document-comparison/document-comparison.module';
import { ProductsModule } from '@qc/modules/products/products.module';
import { OrganizationsModule } from '@qc/modules/organizations';
import { UsersModule } from '@qc/modules/users/users.module';
import { NotificationsModule } from '@qc/modules/notifications';
import {
    ProductEntity,
    ProductTestingRequirementsEntity,
    ProductSampleRequirementsEntity,
    PackagingComponentsEntity,
} from '@qc/modules/products/entities';
import { ManufacturerValidator, ProductValidator, DocumentValidator, SpecificationValidator } from './validators';
import { ContactEntity, EntityContactEntity } from '@qc/modules/contacts/entities';
import { ClientInformationRecordEntity } from '@qc/modules/client-information-records/entities';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            ShipmentEntity,
            LotEntity,
            ShipmentDocumentEntity,
            DocumentParsedFieldEntity,
            DocumentTableEntity,
            DocumentFieldValidationEntity,
            QualityReviewEntity,
            ExpiryVerificationEntity,
            FinalDispositionEntity,
            ShipmentAssigneeEntity,
            ShipmentChecklistItemEntity,
            ProductEntity,
            ProductTestingRequirementsEntity,
            ProductSampleRequirementsEntity,
            PackagingComponentsEntity,
            PdfTemplateEntity,
            ContactEntity,
            EntityContactEntity,
            ClientInformationRecordEntity,
            DeviationDetectionEntity,
        ]),
        HttpModule,
        AuditModule,
        DocumentComparisonModule,
        ProductsModule,
        OrganizationsModule,
        UsersModule,
        NotificationsModule,
    ],
    controllers: [ShipmentsController],
    providers: [
        ShipmentsService,
        ShipmentsRepository,
        LotsRepository,
        ShipmentDocumentsRepository,
        DocumentFieldValidationsRepository,
        DocumentProcessingService,
        MLPipelineService,
        SchemaConverterService,
        FieldValidationService,
        PdfGeneratorService,
        TestRequestPdfService,
        PdfTemplateService,
        TemplateLoaderService,
        DynamicTestRequestPdfService,
        PackagingInspectionPdfService,
        DocumentComparisonService,
        DeviationDetectionService,
        DispositionDeadlineReminderService,
        // Validators
        ManufacturerValidator,
        ProductValidator,
        DocumentValidator,
        SpecificationValidator,
    ],
    exports: [ShipmentsService, FieldValidationService, MLPipelineService, SchemaConverterService],
})
export class ShipmentsModule { }
