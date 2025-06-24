import { Injectable, NotFoundException } from '@nestjs/common';
import { SiteRepository } from '../repositories/site.repository';
import { SiteEntity } from '../entities/site.entity';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class SiteService {
    constructor(private readonly siteRepository: SiteRepository) {}

    /**
     * Creates a new site record.
     *
     * @param data - Partial site entity data to create the site
     * @returns Promise containing the newly created site entity
     */
    async create(data: Partial<SiteEntity>): Promise<SiteEntity> {
        const site = this.siteRepository.create(data);
        return await this.siteRepository.save(site);
    }

    /**
     * Retrieves a paginated list of all sites.
     *
     * @param query - Pagination query parameters including page and limit
     * @returns Promise containing paginated site results with metadata
     */
    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<SiteEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.siteRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'siteName', direction: 'ASC' },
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

    /**
     * Retrieves a single site by its ID.
     *
     * @param id - The unique identifier of the site to retrieve
     * @returns Promise containing the site entity
     * @throws {NotFoundException} When site with the specified ID is not found
     */
    async findOne(id: string): Promise<SiteEntity> {
        const site = await this.siteRepository.findOneExtended({
            where: { id },
        });

        if (!site) {
            throw new NotFoundException(`Site with ID "${id}" not found`);
        }

        return site;
    }

    /**
     * Updates an existing site with new data.
     *
     * @param id - The unique identifier of the site to update
     * @param data - Partial site entity data to update
     * @returns Promise containing the updated site entity
     * @throws {NotFoundException} When site with the specified ID is not found
     */
    async update(id: string, data: Partial<SiteEntity>): Promise<SiteEntity> {
        const site = await this.findOne(id);
        Object.assign(site, data);
        return await this.siteRepository.save(site);
    }

    /**
     * Removes a site from the database.
     *
     * @param id - The unique identifier of the site to remove
     * @returns Promise that resolves when the site is removed
     * @throws {NotFoundException} When site with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const site = await this.findOne(id);
        await this.siteRepository.remove(site);
    }
}
