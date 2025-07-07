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

@ApiTags('Client Information Records - Warehouse Details')
@Controller('client-information-records/:clientRecordId/warehouse-details')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class WarehouseDetailsController {
    constructor(private readonly warehouseDetailsService: WarehouseDetailsService) {}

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
        const warehouseDetails = await this.warehouseDetailsService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(WarehouseDetailsResponseDto, warehouseDetails, {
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
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(WarehouseDetailsResponseDto, config, {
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
        return plainToInstance(WarehouseDetailsResponseDto, config, {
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
        const config = await this.warehouseDetailsService.update(id, updateDto);
        return plainToInstance(WarehouseDetailsResponseDto, config, {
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
