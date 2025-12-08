import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { SpecificationsRepository } from '../repositories';
import { SpecificationsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { S3Service } from '@qc/modules/common/services';

@Injectable()
export class SpecificationsService {
    constructor(
        private readonly specificationsRepository: SpecificationsRepository,
        private readonly s3Service: S3Service,
    ) {}

    async create(data: Partial<SpecificationsEntity>): Promise<SpecificationsEntity> {
        const specification = this.specificationsRepository.create(data);
        return await this.specificationsRepository.save(specification);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<SpecificationsEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.specificationsRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'documentNumber', direction: 'ASC' },
            limit,
            offset,
        });

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: page,
                limit,
            },
        };
    }

    async findOne(id: string): Promise<SpecificationsEntity> {
        const specification = await this.specificationsRepository.findOneExtended({
            where: { id },
        });

        if (!specification) {
            throw new NotFoundException(`Specification with ID "${id}" not found`);
        }

        return specification;
    }

    async findByProductId(productId: string): Promise<SpecificationsEntity[]> {
        return await this.specificationsRepository.findAllExtended({
            where: { productId },
            orderBy: { field: 'documentNumber', direction: 'ASC' },
        });
    }

    async update(id: string, data: Partial<SpecificationsEntity>): Promise<SpecificationsEntity> {
        const specification = await this.findOne(id);
        Object.assign(specification, data);
        return await this.specificationsRepository.save(specification);
    }

    async remove(id: string): Promise<void> {
        const specification = await this.findOne(id);
        await this.specificationsRepository.remove(specification);
    }

    async getDocumentDownloadUrl(specificationId: string): Promise<{ url: string; filename: string; expiresIn: number }> {
        const urlExpirationInSeconds = 3600; // 1 hour
        const specification = await this.findOne(specificationId);

        if (!specification.filePathOrReference) {
            throw new NotFoundException('No document associated with this specification');
        }

        // Extract filename from S3 URI or use document number as fallback
        const s3Uri = specification.filePathOrReference;
        const filename = s3Uri.split('/').pop() || `${specification.documentNumber}.pdf`;

        const url = await this.s3Service.getSignedDownloadUrl(s3Uri, urlExpirationInSeconds);

        return {
            url,
            filename,
            expiresIn: urlExpirationInSeconds,
        };
    }
}
