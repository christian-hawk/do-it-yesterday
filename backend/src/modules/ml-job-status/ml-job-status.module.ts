import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MLJobStatusService } from './ml-job-status.service';
import { CirDocumentEntity } from '@qc/modules/client-information-records/entities/cir-document.entity';
import { ApprovedCarrierDocumentEntity } from '@qc/modules/client-information-records/entities/approved-carrier-document.entity';
import { MpdDocumentEntity } from '@qc/modules/products/entities/mpd-document.entity';

@Module({
    imports: [
        HttpModule,
        TypeOrmModule.forFeature([CirDocumentEntity, ApprovedCarrierDocumentEntity, MpdDocumentEntity]),
    ],
    providers: [MLJobStatusService],
    exports: [MLJobStatusService],
})
export class MLJobStatusModule { }
