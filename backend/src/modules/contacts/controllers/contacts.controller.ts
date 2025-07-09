import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiQuery } from '@nestjs/swagger';
import { plainToInstance, Transform } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateContactRequestDto,
    UpdateContactRequestDto,
    ContactResponseDto,
} from '@qc/shared/dto/backend';
import { ContactService } from '../services/contacts.service';

@ApiTags('Contacts')
@Controller('contacts')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ContactsController {
    constructor(private readonly contactService: ContactService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new contact' })
    @ApiBody({ type: CreateContactRequestDto })
    @ApiResourceResponse(ContactResponseDto)
    async create(@Body() createContactDto: CreateContactRequestDto): Promise<ContactResponseDto> {
        const contact = await this.contactService.create(createContactDto);
        return plainToInstance(ContactResponseDto, contact, { excludeExtraneousValues: true });
    }

    @Get()
    @ApiOperation({ summary: 'Get all contacts with pagination and optional search' })
    @ApiQuery({ name: 'search', required: false, description: 'Search term for contact name, email, or position' })
    @ApiPaginatedResponse(ContactResponseDto)
    async findAll(@Query() query: PaginationQueryDto) {
        const result =
            query.search !== undefined
                ? await this.contactService.search(query.search, query.limit || 10)
                : await this.contactService.findAll(query);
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

    @Patch(':id')
    @ApiOperation({ summary: 'Update a contact' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateContactRequestDto })
    @ApiResourceResponse(ContactResponseDto)
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateContactDto: UpdateContactRequestDto,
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
