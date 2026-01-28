import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateOrganizationRequestDto,
    UpdateOrganizationRequestDto,
    OrganizationResponseDto,
    ContactResponseDto,
    CreateEntityContactRequestDto,
    UpdateEntityContactRequestDto,
} from '@qc/shared/dto/backend';
import { OrganizationService } from '../services/organizations.service';

@ApiTags('Organizations')
@Controller('organizations')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class OrganizationsController {
    constructor(private readonly organizationService: OrganizationService) { }

    @Post()
    @ApiOperation({ summary: 'Create a new organization' })
    @ApiBody({ type: CreateOrganizationRequestDto })
    @ApiResourceResponse(OrganizationResponseDto)
    async create(@Body() createOrganizationDto: CreateOrganizationRequestDto): Promise<OrganizationResponseDto> {
        const organization = await this.organizationService.create(createOrganizationDto);
        return plainToInstance(OrganizationResponseDto, organization, { excludeExtraneousValues: true });
    }

    @Post('batch')
    @ApiOperation({ summary: 'Get organizations by IDs' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                ids: { type: 'array', items: { type: 'string', format: 'uuid' } },
            },
            required: ['ids'],
        },
    })
    async findManyByIds(@Body() body: { ids: string[] }): Promise<OrganizationResponseDto[]> {
        const organizations = await this.organizationService.findByIds(body?.ids);
        return plainToInstance(OrganizationResponseDto, organizations, { excludeExtraneousValues: true });
    }

    @Get()
    @ApiOperation({ summary: 'Get all organizations with pagination' })
    @ApiPaginatedResponse(OrganizationResponseDto)
    async findAll(@Query() query: PaginationQueryDto) {
        const result = await this.organizationService.findAll(query);
        return {
            items: plainToInstance(OrganizationResponseDto, result.items, { excludeExtraneousValues: true }),
            meta: result.meta,
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get an organization by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(OrganizationResponseDto)
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<OrganizationResponseDto> {
        const organization = await this.organizationService.findOne(id);
        return plainToInstance(OrganizationResponseDto, organization, { excludeExtraneousValues: true });
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update an organization' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateOrganizationRequestDto })
    @ApiResourceResponse(OrganizationResponseDto)
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateOrganizationDto: UpdateOrganizationRequestDto,
    ): Promise<OrganizationResponseDto> {
        const organization = await this.organizationService.update(id, updateOrganizationDto);
        return plainToInstance(OrganizationResponseDto, organization, { excludeExtraneousValues: true });
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete an organization' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.organizationService.remove(id);
    }

    @Get(':id/contacts')
    @ApiOperation({ summary: 'Get contacts for an organization' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async getContactsForOrganization(@Param('id', ParseUUIDPipe) id: string): Promise<any[]> {
        const contacts = await this.organizationService.getContacts(id);
        return contacts;
    }

    @Get(':id/contacts/all')
    @ApiOperation({ summary: 'Get contacts for an organization id across ORGANIZATION and CLIENT_RECORD entity types' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async getAllContactsForOrganizationId(@Param('id', ParseUUIDPipe) id: string): Promise<any[]> {
        return this.organizationService.getContactsForOrganizationOrClientRecord(id);
    }

    @Post(':id/contacts')
    @ApiOperation({ summary: 'Add a contact to an organization' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                contactId: { type: 'string', format: 'uuid' },
                roleDescription: { type: 'string' },
                context: { type: 'string' },
            },
            required: ['contactId'],
        },
    })
    async addContactToOrganization(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: { contactId: string; roleDescription?: string; context?: string },
    ): Promise<void> {
        await this.organizationService.addContact(id, body.contactId, body.roleDescription, body.context);
    }

    @Delete(':id/contacts/:contactId')
    @ApiOperation({ summary: 'Remove a contact from an organization' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'contactId', type: 'string', format: 'uuid' })
    async removeContactFromOrganization(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('contactId', ParseUUIDPipe) contactId: string,
    ): Promise<void> {
        await this.organizationService.removeContact(id, contactId);
    }

    @Patch(':id/contacts/:contactId')
    @ApiOperation({ summary: 'Update contact role in an organization' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'contactId', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                roleDescription: { type: 'string' },
                context: { type: 'string' },
            },
        },
    })
    async updateContactRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('contactId', ParseUUIDPipe) contactId: string,
        @Body() body: { roleDescription?: string; context?: string },
    ): Promise<void> {
        await this.organizationService.updateContactRole(id, contactId, body.roleDescription, body.context);
    }
}
