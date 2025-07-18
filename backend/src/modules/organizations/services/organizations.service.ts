import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { OrganizationRepository } from '../repositories';
import { OrganizationEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { EntityContactService } from '@qc/modules/contacts';
import { EntityType } from '@qc/shared/enums';

@Injectable()
export class OrganizationService {
    constructor(
        private readonly organizationRepository: OrganizationRepository,
        private readonly entityContactService: EntityContactService,
    ) {}

    /**
     * Creates a new organization record.
     *
     * @param data - Partial organization entity data to create the organization
     * @returns Promise containing the newly created organization entity
     */
    async create(data: Partial<OrganizationEntity>): Promise<OrganizationEntity> {
        const organization = this.organizationRepository.create(data);
        return await this.organizationRepository.save(organization);
    }

    /**
     * Retrieves a paginated list of all organizations.
     *
     * @param query - Pagination query parameters including page, limit, and search
     * @returns Promise containing paginated organization results with metadata
     */
    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<OrganizationEntity>> {
        const { page = 1, limit = 10, search } = query;
        const offset = (page - 1) * limit;

        // Build query using TypeORM query builder for complex search
        const queryBuilder = this.organizationRepository.createQueryBuilder('organization');

        // Add search conditions if search term is provided
        if (search && search.trim()) {
            const searchTerm = search.trim();
            queryBuilder.where(
                '(organization.organizationName ILIKE :searchTerm OR organization.address ILIKE :searchTerm)',
                { searchTerm: `%${searchTerm}%` },
            );
        }

        // Add soft delete filter
        queryBuilder.andWhere('organization.deletedAt IS NULL');

        // Add ordering
        queryBuilder.orderBy('organization.organizationName', 'ASC');

        // Add pagination
        queryBuilder.skip(offset).take(limit);

        // Execute query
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
     * Retrieves a single organization by its ID.
     *
     * @param id - The unique identifier of the organization to retrieve
     * @returns Promise containing the organization entity
     * @throws {NotFoundException} When organization with the specified ID is not found
     */
    async findOne(id: string): Promise<OrganizationEntity> {
        const organization = await this.organizationRepository.findOneExtended({
            where: { id },
        });

        if (!organization) {
            throw new NotFoundException(`Organization with ID "${id}" not found`);
        }

        return organization;
    }

    /**
     * Updates an existing organization with new data.
     *
     * @param id - The unique identifier of the organization to update
     * @param data - Partial organization entity data to update
     * @returns Promise containing the updated organization entity
     * @throws {NotFoundException} When organization with the specified ID is not found
     */
    async update(id: string, data: Partial<OrganizationEntity>): Promise<OrganizationEntity> {
        const organization = await this.findOne(id);
        Object.assign(organization, data);
        return await this.organizationRepository.save(organization);
    }

    /**
     * Removes an organization from the database.
     *
     * @param id - The unique identifier of the organization to remove
     * @returns Promise that resolves when the organization is removed
     * @throws {NotFoundException} When organization with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const organization = await this.findOne(id);
        await this.organizationRepository.remove(organization);
    }

    /**
     * Retrieves contacts associated with an organization.
     *
     * @param organizationId - The unique identifier of the organization
     * @returns Promise containing array of contact entities
     * @throws {NotFoundException} When organization with the specified ID is not found
     */
    async getContacts(organizationId: string): Promise<any[]> {
        const organization = await this.findOne(organizationId);
        return await this.entityContactService.getContactsByEntityIdAndType(organizationId, EntityType.ORGANIZATION);
    }

    async addContact(
        organizationId: string,
        contactId: string,
        roleDescription?: string,
        context?: string,
    ): Promise<void> {
        const organization = await this.findOne(organizationId);
        await this.entityContactService.create({
            entityId: organizationId,
            entityType: EntityType.ORGANIZATION,
            contactId,
            roleDescription,
            context,
        });
    }

    async removeContact(organizationId: string, contactId: string): Promise<void> {
        const organization = await this.findOne(organizationId);
        const entityContacts = await this.entityContactService.findByEntityIdAndType(
            organizationId,
            EntityType.ORGANIZATION,
        );
        const entityContact = entityContacts.find((ec) => ec.contactId === contactId);

        if (entityContact) {
            await this.entityContactService.remove(entityContact.id);
        }
    }

    async updateContactRole(
        organizationId: string,
        contactId: string,
        roleDescription?: string,
        context?: string,
    ): Promise<void> {
        const organization = await this.findOne(organizationId);
        const entityContacts = await this.entityContactService.findByEntityIdAndType(
            organizationId,
            EntityType.ORGANIZATION,
        );
        const entityContact = entityContacts.find((ec) => ec.contactId === contactId);

        if (entityContact) {
            await this.entityContactService.update(entityContact.id, {
                roleDescription,
                context,
            });
        }
    }
}
