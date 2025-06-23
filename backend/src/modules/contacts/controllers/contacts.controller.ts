import { Controller, Get, Post, Put, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto, CreateContactDto, UpdateContactDto, ContactResponseDto } from '@qc/shared/dto';
import { ContactService } from '../services/contacts.service';

@ApiTags('Contacts')
@Controller('contacts')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ContactsController {
    constructor(private readonly contactService: ContactService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new contact' })
    @ApiResourceResponse(ContactResponseDto)
    async create(@Body() createContactDto: CreateContactDto): Promise<ContactResponseDto> {
        const contact = await this.contactService.create(createContactDto);
        return plainToInstance(ContactResponseDto, contact, { excludeExtraneousValues: true });
    }

    @Get()
    @ApiOperation({ summary: 'Get all contacts with pagination' })
    @ApiPaginatedResponse(ContactResponseDto)
    async findAll(@Query() query: PaginationQueryDto) {
        const result = await this.contactService.findAll(query);
        return {
            items: plainToInstance(ContactResponseDto, result.items, { excludeExtraneousValues: true }),
            meta: result.meta,
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a contact by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ContactResponseDto)
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ContactResponseDto> {
        const contact = await this.contactService.findOne(id);
        return plainToInstance(ContactResponseDto, contact, { excludeExtraneousValues: true });
    }

    @Put(':id')
    @ApiOperation({ summary: 'Update a contact' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ContactResponseDto)
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateContactDto: UpdateContactDto,
    ): Promise<ContactResponseDto> {
        const contact = await this.contactService.update(id, updateContactDto);
        return plainToInstance(ContactResponseDto, contact, { excludeExtraneousValues: true });
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a contact' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.contactService.remove(id);
    }
} 