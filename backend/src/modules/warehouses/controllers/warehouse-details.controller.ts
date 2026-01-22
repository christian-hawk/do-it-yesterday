import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Param,
    Query,
    Body,
    UseGuards,
    HttpCode,
    HttpStatus,
    ParseUUIDPipe,
} from '@nestjs/common';
import { JWTAuthGuard } from '@qc/modules/auth';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { WarehouseDetailsService } from '../services/warehouse-details.service';
import {
    PaginationQueryDto,
    CreateWarehouseDetailsRequestDto,
    UpdateWarehouseDetailsRequestDto,
    WarehouseDetailsResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';
import { EntityContactService } from '@qc/modules/contacts';
import { EntityType } from '@qc/shared/enums';

@ApiTags('Client Information Records - Warehouse Details')
@Controller('client-information-records/:clientRecordId/warehouse-details')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class WarehouseDetailsController {
    constructor(
        private readonly warehouseDetailsService: WarehouseDetailsService,
        private readonly entityContactService: EntityContactService,
    ) { }

    private getWarehouseEntityType(): EntityType {
        return EntityType.WAREHOUSE;
    }

    private async enrichWarehouseWithContacts(warehouse: any): Promise<any> {
        if (!warehouse?.id) {
            return warehouse;
        }

        const contacts = await this.entityContactService.getContactsByEntityIdAndType(
            warehouse.id,
            this.getWarehouseEntityType(),
        );

        return {
            ...warehouse,
            contacts,
        };
    }

    private async syncWarehouseContacts(warehouseId: string, contacts: any[]): Promise<void> {
        const existing = await this.entityContactService.findByEntityIdAndType(warehouseId, this.getWarehouseEntityType());

        const desired = (Array.isArray(contacts) ? contacts : [])
            .filter((c) => c?.contactId)
            .map((c) => ({
                contactId: c.contactId,
                roleDescription: c.roleDescription || undefined,
                context: c.context || undefined,
            }));

        const key = (c: any) => `${c.contactId}__${c.roleDescription || ''}__${c.context || ''}`;
        const desiredKeys = new Set(desired.map(key));

        for (const rel of existing) {
            if (!desiredKeys.has(key(rel))) {
                await this.entityContactService.remove(rel.id);
            }
        }

        const existingKeys = new Set(existing.map(key));
        for (const c of desired) {
            if (!existingKeys.has(key(c))) {
                await this.entityContactService.create({
                    entityId: warehouseId,
                    entityType: this.getWarehouseEntityType(),
                    contactId: c.contactId,
                    roleDescription: c.roleDescription,
                    context: c.context,
                });
            }
        }
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new warehouse details configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateWarehouseDetailsRequestDto })
    @ApiResourceResponse(WarehouseDetailsResponseDto, {
        description: 'Warehouse details configuration created successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client information record not found.' })
    async create(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Body() createDto: CreateWarehouseDetailsRequestDto,
    ): Promise<WarehouseDetailsResponseDto> {
        const { contacts, ...warehouseData } = createDto as any;
        const warehouseDetails = await this.warehouseDetailsService.create({
            ...warehouseData,
            clientInformationRecordId: clientRecordId,
        });

        if (contacts !== undefined) {
            await this.syncWarehouseContacts(warehouseDetails.id, contacts);
        }

        const enriched = await this.enrichWarehouseWithContacts(warehouseDetails);
        return plainToInstance(WarehouseDetailsResponseDto, enriched, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all warehouse details configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(WarehouseDetailsResponseDto, {
        description: 'List of warehouse details configurations with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client information record not found.' })
    async findAll(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Query() paginationQuery: PaginationQueryDto,
    ): Promise<PaginatedResult<WarehouseDetailsResponseDto>> {
        const result = await this.warehouseDetailsService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );

        const enrichedItems = await Promise.all(result.items.map((item) => this.enrichWarehouseWithContacts(item)));

        return {
            ...result,
            items: enrichedItems.map((config) =>
                plainToInstance(WarehouseDetailsResponseDto, config as any, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a warehouse details configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Warehouse Details Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(WarehouseDetailsResponseDto, {
        description: 'Warehouse details configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Warehouse details configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<WarehouseDetailsResponseDto> {
        const config = await this.warehouseDetailsService.findOne(id);

        const enriched = await this.enrichWarehouseWithContacts(config);
        return plainToInstance(WarehouseDetailsResponseDto, enriched, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a warehouse details configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Warehouse Details Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateWarehouseDetailsRequestDto })
    @ApiResourceResponse(WarehouseDetailsResponseDto, {
        description: 'Warehouse details configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Warehouse details configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateWarehouseDetailsRequestDto,
    ): Promise<WarehouseDetailsResponseDto> {
        const { contacts, ...warehouseData } = updateDto as any;
        const config = await this.warehouseDetailsService.update(id, warehouseData);

        if (contacts !== undefined) {
            await this.syncWarehouseContacts(config.id, contacts);
        }

        const enriched = await this.enrichWarehouseWithContacts(config);
        return plainToInstance(WarehouseDetailsResponseDto, enriched, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a warehouse details configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Warehouse Details Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Warehouse details configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Warehouse details configuration not found.' })
    async remove(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<void> {
        await this.warehouseDetailsService.remove(id);
    }
}
