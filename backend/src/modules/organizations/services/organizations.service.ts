import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { OrganizationRepository } from '../repositories';
import { OrganizationEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';
import { ContactService, EntityContactService } from '@qc/modules/contacts';
import { EntityType } from '@qc/shared/enums';

type OrganizationContactSyncItem = {
    contactId?: string;
    contact?: {
        fullName: string;
        positionTitle?: string;
        email?: string;
        phone?: string;
    };
    roleDescription?: string;
    context?: string;
};

@Injectable()
export class OrganizationService {
    constructor(
        private readonly organizationRepository: OrganizationRepository,
        private readonly entityContactService: EntityContactService,
        private readonly contactService: ContactService,
    ) { }

    /**
     * Creates a new organization record.
     *
     * @param data - Partial organization entity data to create the organization
     * @returns Promise containing the newly created organization entity
     */
    async create(data: Partial<OrganizationEntity>): Promise<OrganizationEntity> {
        const { contacts, ...organizationData } = data as Partial<OrganizationEntity> & {
            contacts?: OrganizationContactSyncItem[];
        };

        const organization = this.organizationRepository.create(organizationData);
        const savedOrganization = await this.organizationRepository.save(organization);

        if (contacts) {
            await this.syncContacts(savedOrganization.id, contacts);
        }

        return savedOrganization;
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

    async findByIds(ids: string[]): Promise<OrganizationEntity[]> {
        if (!Array.isArray(ids) || ids.length === 0) {
            return [];
        }

        const uniqueIds = Array.from(new Set(ids.filter((id) => typeof id === 'string' && id.trim().length > 0)));
        if (uniqueIds.length === 0) {
            return [];
        }

        const queryBuilder = this.organizationRepository.createQueryBuilder('organization');

        queryBuilder.where('organization.id IN (:...ids)', { ids: uniqueIds });
        queryBuilder.andWhere('organization.deletedAt IS NULL');

        return queryBuilder.getMany();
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
        const { contacts, ...organizationData } = data as Partial<OrganizationEntity> & {
            contacts?: OrganizationContactSyncItem[];
        };

        const organization = await this.findOne(id);
        Object.assign(organization, organizationData);
        const savedOrganization = await this.organizationRepository.save(organization);

        if (contacts) {
            await this.syncContacts(id, contacts);
        }

        return savedOrganization;
    }

    private async syncContacts(organizationId: string, contacts: OrganizationContactSyncItem[]): Promise<void> {
        if (!Array.isArray(contacts)) {
            throw new BadRequestException('contacts must be an array');
        }

        const existingEntityContacts = await this.entityContactService.findByEntityIdAndType(
            organizationId,
            EntityType.ORGANIZATION,
        );

        const existingByContactId = new Map(existingEntityContacts.map((ec) => [ec.contactId, ec]));
        const desiredContactIds = new Set<string>();

        for (const item of contacts) {
            if (!item) {
                continue;
            }

            let contactId = item.contactId;

            if (contactId && item.contact) {
                // If contact details were edited inline, update the contact record.
                await this.contactService.update(contactId, item.contact);
            }

            if (!contactId && item.contact) {

                const created = await this.contactService.create(item.contact);
                contactId = created.id;
            }

            if (!contactId) {
                throw new BadRequestException('Each contact item must have either contactId or contact');
            }

            if (desiredContactIds.has(contactId)) {
                continue;
            }
            desiredContactIds.add(contactId);

            const existing = existingByContactId.get(contactId);
            if (existing) {
                const shouldUpdateRole =
                    (item.roleDescription ?? null) !== (existing.roleDescription ?? null) ||
                    (item.context ?? null) !== (existing.context ?? null);

                if (shouldUpdateRole) {
                    await this.entityContactService.update(existing.id, {
                        roleDescription: item.roleDescription,
                        context: item.context,
                    });
                }
            } else {
                await this.entityContactService.create({
                    entityId: organizationId,
                    entityType: EntityType.ORGANIZATION,
                    contactId,
                    roleDescription: item.roleDescription,
                    context: item.context,
                });
            }
        }

        // Remove relations that are no longer in the desired list
        for (const existing of existingEntityContacts) {
            if (!desiredContactIds.has(existing.contactId)) {
                await this.entityContactService.remove(existing.id);
            }
        }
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

    async getContactsForOrganizationOrClientRecord(id: string): Promise<any[]> {
        await this.findOne(id);

        const [organizationContacts, clientRecordContacts] = await Promise.all([
            this.entityContactService.getContactsByEntityIdAndType(id, EntityType.ORGANIZATION),
            this.entityContactService.getContactsByEntityIdAndType(id, EntityType.CLIENT_RECORD),
        ]);

        const merged = [...(organizationContacts || []), ...(clientRecordContacts || [])];


        const seen = new Set<string>();
        const result: any[] = [];
        for (const c of merged) {
            const key = c?.id || c?.contactId || c?.email;
            if (!key) continue;
            if (seen.has(key)) continue;
            seen.add(key);
            result.push(c);
        }

        return result;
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
