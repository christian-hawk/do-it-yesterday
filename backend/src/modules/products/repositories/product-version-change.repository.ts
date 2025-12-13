import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseRepository } from '@qc/core/base-repository';
import { ProductVersionChangeEntity } from '../entities';

@Injectable()
export class ProductVersionChangeRepository extends BaseRepository<ProductVersionChangeEntity> {
    protected entityAlias = 'productVersionChange';
    protected allowedIncludeKeys: ReadonlyArray<keyof ProductVersionChangeEntity> = [];

    constructor(
        @InjectRepository(ProductVersionChangeEntity) repository: Repository<ProductVersionChangeEntity>,
    ) {
        super(repository.target, repository.manager, repository.queryRunner);
    }

    /**
     * Find all changes for a specific product version
     */
    async findByVersion(productId: string, versionMajor: number, versionMinor: number): Promise<ProductVersionChangeEntity[]> {
        return this.find({
            where: {
                productId,
                versionMajor,
                versionMinor,
            },
            order: {
                createdAt: 'ASC',
            },
        });
    }

    /**
     * Find all changes for a product across all versions
     */
    async findByProduct(productId: string): Promise<ProductVersionChangeEntity[]> {
        return this.find({
            where: {
                productId,
            },
            order: {
                versionMajor: 'DESC',
                versionMinor: 'DESC',
                createdAt: 'ASC',
            },
        });
    }

    /**
     * Get changes grouped by version
     */
    async findChangesByVersionGrouped(productName: string, clientProductNumber: string): Promise<any> {
        const query = this.createQueryBuilder('change')
            .leftJoinAndSelect('change.product', 'product')
            .leftJoinAndSelect('change.creator', 'user')
            .where('product.deleted_at IS NULL')
            .orderBy('change.version_major', 'DESC')
            .addOrderBy('change.version_minor', 'DESC')
            .addOrderBy('change.created_at', 'ASC');

        if (productName) {
            query.andWhere('product.product_name = :productName', { productName });
        }

        if (clientProductNumber) {
            query.andWhere('product.client_product_number = :clientProductNumber', { clientProductNumber });
        }

        const changes = await query.getMany();

        // Group by version
        const grouped = changes.reduce((acc, change) => {
            const versionKey = `${change.versionMajor}.${change.versionMinor}`;
            if (!acc[versionKey]) {
                acc[versionKey] = [];
            }
            acc[versionKey].push(change);
            return acc;
        }, {} as Record<string, ProductVersionChangeEntity[]>);

        return grouped;
    }
}
