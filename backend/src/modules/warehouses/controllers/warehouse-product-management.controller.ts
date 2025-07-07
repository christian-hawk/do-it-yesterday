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
import { WarehouseProductManagementService } from '../services/warehouse-product-management.service';
import {
    PaginationQueryDto,
    CreateWarehouseProductManagementRequestDto,
    UpdateWarehouseProductManagementRequestDto,
    WarehouseProductManagementResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Warehouse Product Management')
@Controller('client-information-records/:clientRecordId/warehouse-product-management')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class WarehouseProductManagementController {
    constructor(private readonly warehouseProductManagementService: WarehouseProductManagementService) {}

    @Post()
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new warehouse product management configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateWarehouseProductManagementRequestDto })
    @ApiResourceResponse(WarehouseProductManagementResponseDto, {
        description: 'Warehouse product management configuration created successfully.',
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
        @Body() createDto: CreateWarehouseProductManagementRequestDto,
    ): Promise<WarehouseProductManagementResponseDto> {
        const warehouseProductManagement = await this.warehouseProductManagementService.create({
            ...createDto,
        });
        return plainToInstance(WarehouseProductManagementResponseDto, warehouseProductManagement, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all warehouse product management configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(WarehouseProductManagementResponseDto, {
        description: 'List of warehouse product management configurations with pagination',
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
    ): Promise<PaginatedResult<WarehouseProductManagementResponseDto>> {
        const result = await this.warehouseProductManagementService.findAllByOrganization(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(WarehouseProductManagementResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a warehouse product management configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Warehouse Product Management Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(WarehouseProductManagementResponseDto, {
        description: 'Warehouse product management configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Warehouse product management configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<WarehouseProductManagementResponseDto> {
        const config = await this.warehouseProductManagementService.findOne(id);
        return plainToInstance(WarehouseProductManagementResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a warehouse product management configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Warehouse Product Management Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateWarehouseProductManagementRequestDto })
    @ApiResourceResponse(WarehouseProductManagementResponseDto, {
        description: 'Warehouse product management configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Warehouse product management configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateWarehouseProductManagementRequestDto,
    ): Promise<WarehouseProductManagementResponseDto> {
        const config = await this.warehouseProductManagementService.update(id, updateDto);
        return plainToInstance(WarehouseProductManagementResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a warehouse product management configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Warehouse Product Management Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Warehouse product management configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Warehouse product management configuration not found.' })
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
        await this.warehouseProductManagementService.remove(id);
    }
}
