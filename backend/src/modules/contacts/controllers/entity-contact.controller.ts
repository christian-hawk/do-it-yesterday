import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Body,
    Param,
    Query,
    ParseUUIDPipe,
    UseGuards,
    BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiQuery } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateEntityContactRequestDto,
    UpdateEntityContactRequestDto,
    EntityContactResponseDto,
} from '@qc/shared/dto/backend';
import { EntityContactService } from '../services';
import { EntityType } from '@qc/shared/enums';
import { IsOptional, IsString } from 'class-validator';

class EntityContactQueryDto extends PaginationQueryDto {
    @IsOptional()
    @IsString()
    entityId?: string;

    @IsOptional()
    @IsString()
    entityType?: string;

    @IsOptional()
    @IsString()
    contactId?: string;
}

@ApiTags('Entity Contacts')
@Controller('entity-contacts')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class EntityContactController {
    constructor(private readonly entityContactService: EntityContactService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new entity contact association' })
    @ApiBody({ type: CreateEntityContactRequestDto })
    @ApiResourceResponse(EntityContactResponseDto)
    async create(@Body() createEntityContactDto: CreateEntityContactRequestDto): Promise<EntityContactResponseDto> {
        const entityContact = await this.entityContactService.create(createEntityContactDto);
        return plainToInstance(EntityContactResponseDto, entityContact, { excludeExtraneousValues: true });
    }

    @Get()
    @ApiOperation({ summary: 'Get all entity contacts with pagination' })
    @ApiPaginatedResponse(EntityContactResponseDto)
    @ApiQuery({ name: 'entityId', required: false, description: 'Filter by entity ID' })
    @ApiQuery({ name: 'entityType', required: false, description: 'Filter by entity type' })
    @ApiQuery({ name: 'contactId', required: false, description: 'Filter by contact ID' })
    async findAll(@Query() query: EntityContactQueryDto) {
        if (query.entityId && query.entityType) {
            const entityType = query.entityType as EntityType;
            if (!Object.values(EntityType).includes(entityType)) {
                throw new BadRequestException(
                    `Invalid entity type: ${query.entityType}. Valid values are: ${Object.values(EntityType).join(', ')}`,
                );
            }

            const items = await this.entityContactService.findByEntityIdAndType(query.entityId, entityType);
            return {
                items: plainToInstance(EntityContactResponseDto, items, { excludeExtraneousValues: true }),
                meta: {
                    totalCount: items.length,
                    totalPages: 1,
                    currentPage: 1,
                    limit: items.length,
                },
            };
        }

        if (query.contactId) {
            const items = await this.entityContactService.findByContactId(query.contactId);
            return {
                items: plainToInstance(EntityContactResponseDto, items, { excludeExtraneousValues: true }),
                meta: {
                    totalCount: items.length,
                    totalPages: 1,
                    currentPage: 1,
                    limit: items.length,
                },
            };
        }

        const result = await this.entityContactService.findAll(query);
        return {
            items: plainToInstance(EntityContactResponseDto, result.items, { excludeExtraneousValues: true }),
            meta: result.meta,
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get an entity contact by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(EntityContactResponseDto)
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<EntityContactResponseDto> {
        const entityContact = await this.entityContactService.findOne(id);
        return plainToInstance(EntityContactResponseDto, entityContact, { excludeExtraneousValues: true });
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update an entity contact' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateEntityContactRequestDto })
    @ApiResourceResponse(EntityContactResponseDto)
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateEntityContactDto: UpdateEntityContactRequestDto,
    ): Promise<EntityContactResponseDto> {
        const entityContact = await this.entityContactService.update(id, updateEntityContactDto);
        return plainToInstance(EntityContactResponseDto, entityContact, { excludeExtraneousValues: true });
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete an entity contact' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.entityContactService.remove(id);
    }
}
