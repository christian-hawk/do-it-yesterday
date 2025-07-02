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
} from '@qc/shared/dto/backend';
import { OrganizationService } from '../services/organizations.service';

@ApiTags('Organizations')
@Controller('organizations')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class OrganizationsController {
    constructor(private readonly organizationService: OrganizationService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new organization' })
    @ApiBody({ type: CreateOrganizationRequestDto })
    @ApiResourceResponse(OrganizationResponseDto)
    async create(@Body() createOrganizationDto: CreateOrganizationRequestDto): Promise<OrganizationResponseDto> {
        const organization = await this.organizationService.create(createOrganizationDto);
        return plainToInstance(OrganizationResponseDto, organization, { excludeExtraneousValues: true });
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
}
