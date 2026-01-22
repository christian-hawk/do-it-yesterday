import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MLJobStatusService } from './ml-job-status.service';
import { CirDocumentEntity } from '@qc/modules/client-information-records/entities/cir-document.entity';
import { ApprovedCarrierDocumentEntity } from '@qc/modules/client-information-records/entities/approved-carrier-document.entity';
import { MpdDocumentEntity } from '@qc/modules/products/entities/mpd-document.entity';
import { FinishedProductSpecificationDocumentEntity } from '@qc/modules/products/entities/finished-product-specification-document.entity';
import { NotificationsModule } from '@qc/modules/notifications';

@Module({
    imports: [
        HttpModule,
        TypeOrmModule.forFeature([
            CirDocumentEntity,
            ApprovedCarrierDocumentEntity,
            MpdDocumentEntity,
            FinishedProductSpecificationDocumentEntity,
        ]),
        NotificationsModule,
    ],
    providers: [MLJobStatusService],
    exports: [MLJobStatusService],
})
export class MLJobStatusModule { }
