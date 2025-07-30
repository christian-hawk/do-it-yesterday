import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductRepository } from '../repositories';
import { ProductEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { OrganizationService } from '@qc/modules/organizations';

@Injectable()
export class ProductService {
    constructor(
        private readonly productRepository: ProductRepository,
        private readonly organizationService: OrganizationService,
    ) {}

    /**
     * Creates a new product record.
     *
     * @param data - Partial product entity data to create the product
     * @returns Promise containing the newly created product entity
     * @throws {ConflictException} When product name already exists
     */
    async create(data: Partial<ProductEntity>): Promise<ProductEntity> {
        try {
            const product = this.productRepository.create(data);
            return await this.productRepository.save(product);
        } catch (error) {
            // Handle unique constraint violation for product name
            if (error.code === '23505' && error.detail?.includes('product_name')) {
                throw new ConflictException(`Product with name "${data.productName}" already exists`);
            }
            throw error;
        }
    }

    /**
     * Retrieves a paginated list of all products.
     *
     * @param query - Pagination query parameters including page and limit
     * @returns Promise containing paginated product results with metadata
     */
    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ProductEntity>> {
        const { page = 1, limit = 10, search } = query;
        const offset = (page - 1) * limit;

        const queryBuilder = this.productRepository.createQueryBuilder('product');

        if (search && search.trim()) {
            const searchTerm = search.trim();
            queryBuilder.where(
                '(product.productName ILIKE :searchTerm OR product.alternateName ILIKE :searchTerm OR product.clientProductNumber ILIKE :searchTerm)',
                { searchTerm: `%${searchTerm}%` },
            );
        }

        queryBuilder.andWhere('product.deletedAt IS NULL');
        queryBuilder.orderBy('product.productName', 'ASC');
        queryBuilder.skip(offset).take(limit);

        const [items, totalCount] = await queryBuilder.getManyAndCount();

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

    /**
     * Retrieves a single product by its ID.
     *
     * @param id - The unique identifier of the product to retrieve
     * @returns Promise containing the product entity
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async findOne(id: string): Promise<ProductEntity> {
        const product = await this.productRepository.findOneExtended({
            where: { id },
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${id}" not found`);
        }

        return product;
    }

    /**
     * Retrieves a single product by its ID along with its MAH organization data.
     * Demonstrates hierarchical module composition across organizational boundaries.
     *
     * @param id - The unique identifier of the product to retrieve
     * @returns Promise containing the product entity with associated MAH organization data
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async findOneWithMah(id: string): Promise<ProductEntity & { mahOrganization?: any }> {
        const product = await this.findOne(id);

        if (product.mahOrganizationId) {
            const mahOrganization = await this.organizationService.findOne(product.mahOrganizationId);
            return { ...product, mahOrganization };
        }

        return product;
    }

    /**
     * Updates an existing product with new data.
     *
     * @param id - The unique identifier of the product to update
     * @param data - Partial product entity data to update
     * @returns Promise containing the updated product entity
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async update(id: string, data: Partial<ProductEntity>): Promise<ProductEntity> {
        const product = await this.findOne(id);
        Object.assign(product, data);
        return await this.productRepository.save(product);
    }

    /**
     * Removes a product from the database.
     *
     * @param id - The unique identifier of the product to remove
     * @returns Promise that resolves when the product is removed
     * @throws {NotFoundException} When product with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const product = await this.productRepository.findOne({
            where: { id },
            relations: [
                'productOrganizationRoles',
                'testingRequirements',
                'specifications',
                'packagingComponents',
                'changeControlForms',
                'deviations',
                'batchRecords',
            ],
        });

        if (!product) {
            throw new NotFoundException(`Product with ID "${id}" not found`);
        }

        await this.productRepository.softRemove(product);
    }
}
