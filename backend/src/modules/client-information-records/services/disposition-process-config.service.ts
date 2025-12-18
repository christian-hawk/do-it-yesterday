import { Injectable, NotFoundException } from '@nestjs/common';
import { DispositionProcessConfigRepository } from '../repositories/disposition-process-config.repository';
import { DispositionProcessContactRepository } from '../repositories/disposition-process-contact.repository';
import { DispositionProcessConfigEntity } from '../entities/disposition-process-config.entity';
import { DispositionProcessContactEntity } from '../entities/disposition-process-contact.entity';
import { PaginatedResult } from '@qc/modules/common';
import { ContactService } from '@qc/modules/contacts';

interface ContactInput {
    contactId?: string;
    contactType: string;
    fullName?: string;
    email?: string;
    phone?: string;
    positionTitle?: string;
}

interface CreateDispositionConfigData extends Omit<Partial<DispositionProcessConfigEntity>, 'contacts'> {
    contacts?: ContactInput[];
    deletedContactIds?: string[];
}

interface UpdateDispositionConfigData extends Omit<Partial<DispositionProcessConfigEntity>, 'contacts'> {
    contacts?: ContactInput[];
    deletedContactIds?: string[];
}

@Injectable()
export class DispositionProcessConfigService {
    constructor(
        private readonly dispositionProcessConfigRepository: DispositionProcessConfigRepository,
        private readonly dispositionProcessContactRepository: DispositionProcessContactRepository,
        private readonly contactService: ContactService,
    ) { }

    /**
     * Creates a new disposition process configuration
     * @param createData - The data to create the disposition process configuration
     * @returns Promise<DispositionProcessConfigEntity> - The created disposition process configuration
     * @throws BadRequestException - When validation fails
     */
    async create(createData: CreateDispositionConfigData): Promise<DispositionProcessConfigEntity> {
        const { contacts, ...configData } = createData;

        // Use transaction to ensure atomicity
        const savedConfig = await this.dispositionProcessConfigRepository.manager.transaction(async (manager) => {
            // Create the config first
            const dispositionConfig = manager.create(DispositionProcessConfigEntity, configData);
            const savedConfig = await manager.save(dispositionConfig);

            // Handle contacts if provided
            if (contacts && contacts.length > 0) {
                for (const contact of contacts) {
                    let contactId = contact.contactId;

                    if (!contactId && contact.fullName) {
                        const newContact = await this.contactService.create({
                            fullName: contact.fullName,
                            email: contact.email,
                            phone: contact.phone,
                            positionTitle: contact.positionTitle,
                        });
                        contactId = newContact.id;
                    }

                    if (contactId && contactId.trim() !== '') {
                        const contactEntity = manager.create(DispositionProcessContactEntity, {
                            dispositionProcessConfigId: savedConfig.id,
                            contactId: contactId,
                            contactType: contact.contactType as any,
                        });
                        await manager.save(contactEntity);
                    }
                }
            }

            return savedConfig;
        });

        // Return config with relations
        return this.findOne(savedConfig.id);
    }

    /**
     * Retrieves all disposition process configurations for a specific client record with pagination
     * @param clientInformationRecordId - The client information record ID
     * @param page - Page number (default: 1)
     * @param limit - Number of items per page (default: 10)
     * @returns Promise<PaginatedResult<DispositionProcessConfigEntity>> - Paginated list of disposition process configurations
     */
    async findAllByClientRecord(
        clientInformationRecordId: string,
        page: number = 1,
        limit: number = 10,
    ): Promise<PaginatedResult<DispositionProcessConfigEntity>> {
        const { data, total } =
            await this.dispositionProcessConfigRepository.findByClientInformationRecordIdWithPagination(
                clientInformationRecordId,
                page,
                limit,
            );

        return {
            items: data,
            meta: {
                totalCount: total,
                totalPages: Math.ceil(total / limit),
                currentPage: page,
                limit,
            },
        };
    }

    /**
     * Retrieves a single disposition process configuration by ID
     * @param id - The disposition process configuration ID
     * @returns Promise<DispositionProcessConfigEntity> - The disposition process configuration
     * @throws NotFoundException - When disposition process configuration is not found
     */
    async findOne(id: string): Promise<DispositionProcessConfigEntity> {
        const dispositionConfig = await this.dispositionProcessConfigRepository.findOne({
            where: { id },
            relations: ['contacts', 'contacts.contact'],
        });

        if (!dispositionConfig) {
            throw new NotFoundException(`Disposition process configuration with ID ${id} not found`);
        }

        return dispositionConfig;
    }

    /**
     * Updates an existing disposition process configuration
     * @param id - The disposition process configuration ID
     * @param updateData - The data to update the disposition process configuration
     * @returns Promise<DispositionProcessConfigEntity> - The updated disposition process configuration
     * @throws NotFoundException - When disposition process configuration is not found
     */
    async update(id: string, updateData: UpdateDispositionConfigData): Promise<DispositionProcessConfigEntity> {
        const { contacts, deletedContactIds, ...configUpdateData } = updateData;

        const dispositionConfig = await this.findOne(id);
        Object.assign(dispositionConfig, configUpdateData);

        // Handle contacts update if provided
        if (contacts !== undefined || deletedContactIds !== undefined) {
            // Get current contacts from database
            const currentContacts = await this.dispositionProcessContactRepository.findByConfigId(id);

            const processedContacts: Array<{ contactId: string; contactType: string }> = [];
            if (contacts) {
                for (const contact of contacts) {
                    let contactId = contact.contactId;

                    if (!contactId && contact.fullName) {
                        const newContact = await this.contactService.create({
                            fullName: contact.fullName,
                            email: contact.email,
                            phone: contact.phone,
                            positionTitle: contact.positionTitle,
                        });
                        contactId = newContact.id;
                    }

                    if (contactId && contactId.trim() !== '') {
                        processedContacts.push({
                            contactId,
                            contactType: contact.contactType,
                        });
                    }
                }
            }

            // Find contacts to add and remove
            const contactsToAdd = processedContacts.filter(
                (newContact) =>
                    !currentContacts.some(
                        (current) =>
                            current.contactId === newContact.contactId &&
                            current.contactType === newContact.contactType,
                    ),
            );

            
            let contactsToRemove = currentContacts.filter(
                (current) =>
                    !processedContacts.some(
                        (newContact) =>
                            newContact.contactId === current.contactId &&
                            newContact.contactType === current.contactType,
                    ),
            );

            if (deletedContactIds && deletedContactIds.length > 0) {
                const explicitlyDeletedContacts = currentContacts.filter(
                    (current) => deletedContactIds.includes(current.contactId)
                );
                
                const allToRemove = [...contactsToRemove, ...explicitlyDeletedContacts];
                contactsToRemove = allToRemove.filter((contact, index, self) =>
                    index === self.findIndex((c) => c.id === contact.id)
                );
            }

            if (contactsToAdd.length > 0 || contactsToRemove.length > 0) {
                // Use transaction for atomic operations
                await this.dispositionProcessConfigRepository.manager.transaction(async (manager) => {
                    // Update the config
                    await manager.save(dispositionConfig);

                    // Remove specific contacts
                    if (contactsToRemove.length > 0) {
                        const idsToRemove = contactsToRemove.map((c) => c.id);
                        await manager.delete(DispositionProcessContactEntity, idsToRemove);
                    }

                    // Add new contacts
                    if (contactsToAdd.length > 0) {
                        const contactEntities = contactsToAdd.map((contact) =>
                            manager.create(DispositionProcessContactEntity, {
                                dispositionProcessConfigId: id,
                                contactId: contact.contactId,
                                contactType: contact.contactType as any,
                            }),
                        );
                        await manager.save(contactEntities);
                    }
                });
            } else {
                // Only update the config, contacts remain the same
                await this.dispositionProcessConfigRepository.save(dispositionConfig);
            }
        } else {
            // Only update the config
            await this.dispositionProcessConfigRepository.save(dispositionConfig);
        }

        return this.findOne(id);
    }

    /**
     * Removes a disposition process configuration (soft delete)
     * @param id - The disposition process configuration ID
     * @returns Promise<void>
     * @throws NotFoundException - When disposition process configuration is not found
     */
    async remove(id: string): Promise<void> {
        const dispositionConfig = await this.findOne(id);

        // Remove associated contacts first
        await this.dispositionProcessContactRepository.deleteByConfigId(id);

        // Remove the configuration
        await this.dispositionProcessConfigRepository.delete(id);
    }
}
