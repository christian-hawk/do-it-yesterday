import { Injectable, NotFoundException } from '@nestjs/common';
import { EntityContactRepository } from '../repositories';
import { EntityContactEntity } from '../entities';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { PaginatedResult } from '@qc/modules/common';
import { EntityType } from '@qc/shared/enums';
import { ContactService } from './contacts.service';

@Injectable()
export class EntityContactService {
    constructor(
        private readonly entityContactRepository: EntityContactRepository,
        private readonly contactService: ContactService
    ) {}

    async create(data: Partial<EntityContactEntity>): Promise<EntityContactEntity> {
        const entityContact = this.entityContactRepository.create(data);
        return await this.entityContactRepository.save(entityContact);
    }

    async findAll(query: PaginationQueryDto): Promise<PaginatedResult<EntityContactEntity>> {
        const { page = 1, limit = 10 } = query;
        const offset = (page - 1) * limit;

        const [items, totalCount] = await this.entityContactRepository.findAndCountExtended({
            where: {},
            orderBy: { field: 'createdAt', direction: 'DESC' },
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

    async findOne(id: string): Promise<EntityContactEntity> {
        const entityContact = await this.entityContactRepository.findOneExtended({
            where: { id },
        });

        if (!entityContact) {
            throw new NotFoundException(`Entity contact with ID "${id}" not found`);
        }

        return entityContact;
    }

    async findByEntityIdAndType(entityId: string, entityType: EntityType): Promise<EntityContactEntity[]> {
        return await this.entityContactRepository.findByEntityIdAndType(entityId, entityType);
    }

    async findByContactId(contactId: string): Promise<EntityContactEntity[]> {
        return await this.entityContactRepository.findByContactId(contactId);
    }

    async update(id: string, data: Partial<EntityContactEntity>): Promise<EntityContactEntity> {
        const entityContact = await this.findOne(id);
        Object.assign(entityContact, data);
        return await this.entityContactRepository.save(entityContact);
    }

    async remove(id: string): Promise<void> {
        const entityContact = await this.findOne(id);
        await this.entityContactRepository.remove(entityContact);
    }

    async removeByEntityIdAndType(entityId: string, entityType: EntityType): Promise<void> {
        const entityContacts = await this.findByEntityIdAndType(entityId, entityType);
        if (entityContacts.length > 0) {
            await this.entityContactRepository.remove(entityContacts);
        }
    }

    async getContactsByEntityIdAndType(entityId: string, entityType: EntityType): Promise<any[]> {
        const entityContacts = await this.entityContactRepository.findByEntityIdAndType(entityId, entityType);
        const contactIds = entityContacts.map(ec => ec.contactId);
        
        if (contactIds.length === 0) {
            return [];
        }
        
        const contacts = await this.contactService.findByIds(contactIds);
        
        // Combine contact data with role information from entity_contacts
        return contacts.map(contact => {
            const entityContact = entityContacts.find(ec => ec.contactId === contact.id);
            return {
                ...contact,
                entityContactId: entityContact?.id,
                roleDescription: entityContact?.roleDescription,
                context: entityContact?.context
            };
        });
    }
} 