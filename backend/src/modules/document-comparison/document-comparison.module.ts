import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DocumentComparisonController } from './document-comparison.controller';
import { DocumentComparisonService } from './document-comparison.service';
import { GeminiService } from './gemini.service';
import { SpecificationsEntity } from '../products/entities/specifications.entity';

@Module({
    imports: [TypeOrmModule.forFeature([SpecificationsEntity])],
    controllers: [DocumentComparisonController],
    providers: [DocumentComparisonService, GeminiService],
    exports: [DocumentComparisonService, GeminiService],
})
export class DocumentComparisonModule {}
