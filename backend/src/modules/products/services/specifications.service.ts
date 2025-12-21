import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { SpecificationsRepository } from '../repositories';
import { SpecificationsEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { S3Service } from '@qc/modules/common/services';
import { DocumentComparisonQueryDto, DocumentComparisonResponseDto } from '../dto/document-comparison.dto';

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

    async findAllForComparison(query: DocumentComparisonQueryDto): Promise<PaginatedResult<DocumentComparisonResponseDto>> {
        const { page = 1, limit = 20, specificationType, productId, organizationId, search, hasFilePath, ids } = query;
        const offset = (page - 1) * limit;

        // Build the base query with joins
        let queryBuilder = this.specificationsRepository
            .createQueryBuilder('spec')
            .leftJoinAndSelect('spec.product', 'product')
            .leftJoin('spec.sourceOrganization', 'sourceOrg')
            .leftJoin('product.productOrganizationRoles', 'por')
            .leftJoin('por.organization', 'org')
            .addSelect(['sourceOrg.id', 'sourceOrg.organizationName'])
            .where('spec.deletedAt IS NULL')
            .andWhere('product.deletedAt IS NULL');

        // Apply filters
        if (ids && ids.length > 0) {
            queryBuilder.andWhere('spec.id IN (:...ids)', { ids });
        }

        if (specificationType) {
            queryBuilder.andWhere('spec.specificationType = :specificationType', { specificationType });
        }

        if (productId) {
            queryBuilder.andWhere('spec.productId = :productId', { productId });
        }

        if (organizationId) {
            queryBuilder.andWhere('por.organizationId = :organizationId', { organizationId });
        }

        if (search) {
            queryBuilder.andWhere(
                '(spec.documentNumber ILIKE :search OR product.productName ILIKE :search OR org.organizationName ILIKE :search)',
                { search: `%${search}%` },
            );
        }

        if (hasFilePath !== undefined) {
            if (hasFilePath) {
                queryBuilder.andWhere('spec.filePathOrReference IS NOT NULL');
            } else {
                queryBuilder.andWhere('spec.filePathOrReference IS NULL');
            }
        }

        // Get total count
        const totalCount = await queryBuilder.getCount();

        // Apply pagination and ordering only if not filtering by specific IDs
        queryBuilder.orderBy('spec.documentNumber', 'ASC');
        
        // When filtering by specific IDs, skip pagination to return all matching documents
        if (!ids || ids.length === 0) {
            queryBuilder.skip(offset).take(limit);
        }

        // Execute query
        const specifications = await queryBuilder.getMany();

        // Optimize: Fetch all organization names in a single query to avoid N+1 problem
        const productIds = specifications.map((spec) => spec.productId).filter(Boolean);
        const organizationNamesMap = new Map<string, string[]>();

        if (productIds.length > 0) {
            const orgsData = await this.specificationsRepository.manager
                .createQueryBuilder()
                .select('por.product_id', 'productId')
                .addSelect('org.organizationName', 'name')
                .from('product_organization_roles', 'por')
                .innerJoin('organizations', 'org', 'por.organization_id = org.id')
                .where('por.product_id IN (:...productIds)', { productIds })
                .andWhere('por.deleted_at IS NULL')
                .andWhere('org.deleted_at IS NULL')
                .getRawMany();

            for (const row of orgsData) {
                if (!organizationNamesMap.has(row.productId)) {
                    organizationNamesMap.set(row.productId, []);
                }
                organizationNamesMap.get(row.productId)!.push(row.name);
            }
        }

        // Transform results to include organization names
        const items: DocumentComparisonResponseDto[] = specifications.map((spec) => ({
            id: spec.id,
            productId: spec.productId,
            productName: spec.product?.productName || '',
            clientProductNumber: spec.product?.clientProductNumber,
            specificationType: spec.specificationType,
            documentNumber: spec.documentNumber,
            revision: spec.revision,
            revisionDate: spec.revisionDate,
            effectiveDate: spec.effectiveDate,
            description: spec.description,
            relatedSpecQty: spec.relatedSpecQty,
            isMaster: spec.isMaster,
            filePathOrReference: spec.filePathOrReference,
            isCurrentVersion: spec.isCurrentVersion,
            sourceOrganizationId: spec.sourceOrganizationId,
            sourceOrganizationName: spec.sourceOrganization?.organizationName,
            regulatoryReviewRequired: spec.regulatoryReviewRequired,
            organizationNames: organizationNamesMap.get(spec.productId) || [],
            createdAt: spec.createdAt,
            updatedAt: spec.updatedAt,
        }));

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
}
