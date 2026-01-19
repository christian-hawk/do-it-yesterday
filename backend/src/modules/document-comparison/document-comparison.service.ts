import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SpecificationsEntity } from '../products/entities/specifications.entity';
import { GeminiService, ComparisonResult } from './gemini.service';

@Injectable()
export class DocumentComparisonService {
    constructor(
        @InjectRepository(SpecificationsEntity)
        private specificationsRepository: Repository<SpecificationsEntity>,
        private geminiService: GeminiService,
    ) {}

    /**
     * Compare multiple documents and generate AI-powered analysis
     */
    async compareDocuments(documentIds: string[]): Promise<ComparisonResult> {
        if (documentIds.length < 2) {
            throw new Error('At least 2 documents are required for comparison');
        }

        // Fetch documents with related data
        const documents = await this.specificationsRepository.find({
            where: { id: In(documentIds) },
            relations: ['product', 'sourceOrganization'],
        });

        if (documents.length < 2) {
            throw new NotFoundException('One or more documents not found');
        }

        // Ensure documents are in the same order as requested IDs
        const orderedDocuments = documentIds
            .map((id) => documents.find((doc) => doc.id === id))
            .filter((doc): doc is SpecificationsEntity => doc !== undefined);

        // Transform to a format suitable for comparison
        const documentData = orderedDocuments.map((doc) => ({
            id: doc.id,
            documentNumber: doc.documentNumber,
            specificationType: doc.specificationType,
            productId: doc.productId,
            productName: doc.product?.productName || 'Unknown',
            revision: doc.revision,
            revisionDate: doc.revisionDate,
            effectiveDate: doc.effectiveDate,
            description: doc.description,
            relatedSpecQty: doc.relatedSpecQty,
            isMaster: doc.isMaster,
            isCurrentVersion: doc.isCurrentVersion,
            sourceOrganizationId: doc.sourceOrganizationId,
            sourceOrganizationName: doc.sourceOrganization?.organizationName || null,
            regulatoryReviewRequired: doc.regulatoryReviewRequired,
            filePathOrReference: doc.filePathOrReference,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
        }));

        // Generate comparison using Gemini
        const comparisonResult = await this.geminiService.compareDocuments(documentData);

        return comparisonResult;
    }
}
