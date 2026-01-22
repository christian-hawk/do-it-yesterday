import { Injectable, NotFoundException } from '@nestjs/common';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ContactRepository } from '../repositories';
import { ContactEntity } from '../entities';
import { PaginatedResult } from '@qc/modules/common';

@Injectable()
export class ContactService {
    constructor(private readonly contactRepository: ContactRepository) {}

    /**
     * Creates a new contact record.
     *
     * @param data - Partial contact entity data to create the contact
     * @returns Promise containing the newly created contact entity
     */
    async create(data: Partial<ContactEntity>): Promise<ContactEntity> {
        const contact = this.contactRepository.create(data);
        return await this.contactRepository.save(contact);
    }

    /**
     * Retrieves a paginated list of all contacts.
     *
     * @param query - Pagination query parameters including page and limit
     * @returns Promise containing paginated contact results with metadata
     */
    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<ContactEntity>> {
        const { page = 1, limit = 10, search } = query;
        const offset = (page - 1) * limit;

        const queryBuilder = this.contactRepository.createQueryBuilder('contact');

        if (search && search.trim()) {
            const searchTerm = search.trim();
            // Escape SQL wildcards to prevent wildcard injection
            const escapedTerm = searchTerm.replace(/[%_]/g, '\\$&');
            queryBuilder.where(
                '(contact.fullName ILIKE :searchTerm OR contact.email ILIKE :searchTerm OR contact.positionTitle ILIKE :searchTerm)',
                { searchTerm: `%${escapedTerm}%` },
            );
        }

        queryBuilder.andWhere('contact.deletedAt IS NULL');
        queryBuilder.orderBy('contact.fullName', 'ASC');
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
     * Retrieves a single contact by its ID.
     *
     * @param id - The unique identifier of the contact to retrieve
     * @returns Promise containing the contact entity
     * @throws {NotFoundException} When contact with the specified ID is not found
     */
    async findOne(id: string): Promise<ContactEntity> {
        const contact = await this.contactRepository.findOneExtended({
            where: { id },
        });

        if (!contact) {
            throw new NotFoundException(`Contact with ID "${id}" not found`);
        }

        return contact;
    }

    /**
     * Updates an existing contact with new data.
     *
     * @param id - The unique identifier of the contact to update
     * @param data - Partial contact entity data to update
     * @returns Promise containing the updated contact entity
     * @throws {NotFoundException} When contact with the specified ID is not found
     */
    async update(id: string, data: Partial<ContactEntity>): Promise<ContactEntity> {
        const contact = await this.findOne(id);
        Object.assign(contact, data);
        return await this.contactRepository.save(contact);
    }

    /**
     * Removes a contact from the database.
     *
     * @param id - The unique identifier of the contact to remove
     * @returns Promise that resolves when the contact is removed
     * @throws {NotFoundException} When contact with the specified ID is not found
     */
    async remove(id: string): Promise<void> {
        const contact = await this.findOne(id);
        await this.contactRepository.remove(contact);
    }

    /**
     * Retrieves multiple contacts by their IDs.
     *
     * @param ids - Array of contact IDs to retrieve
     * @returns Promise containing array of contact entities
     */
    async findByIds(ids: string[]): Promise<ContactEntity[]> {
        if (ids.length === 0) {
            return [];
        }

        return await this.contactRepository.findByIds(ids);
    }

    async search(searchQuery: string, limit: number = 10): Promise<PaginatedResult<ContactEntity>> {
        const query = this.contactRepository
            .createQueryBuilder('contact')
            .orderBy('contact.fullName', 'ASC')
            .take(limit);

        if (searchQuery && searchQuery.trim().length > 0) {
            // Escape SQL wildcards to prevent wildcard injection
            const escapedQuery = searchQuery.replace(/[%_]/g, '\\$&');
            query
                .where('contact.fullName ILIKE :searchQuery', { searchQuery: `%${escapedQuery}%` })
                .orWhere('contact.email ILIKE :searchQuery', { searchQuery: `%${escapedQuery}%` })
                .orWhere('contact.positionTitle ILIKE :searchQuery', { searchQuery: `%${escapedQuery}%` });
        }

        const [items, totalCount] = await query.getManyAndCount();

        return {
            items,
            meta: {
                totalCount,
                totalPages: Math.ceil(totalCount / limit),
                currentPage: 1,
                limit,
            },
        };
    }
}
