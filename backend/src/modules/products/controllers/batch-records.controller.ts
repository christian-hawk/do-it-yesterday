import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { BatchRecordsService } from '../services';
import { BatchRecordsEntity } from '../entities';

@ApiTags('Batch Records')
@Controller('batch-records')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class BatchRecordsController {
    constructor(private readonly batchRecordsService: BatchRecordsService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new batch record' })
    @ApiBody({ type: BatchRecordsEntity })
    @ApiResourceResponse(BatchRecordsEntity, { status: 201, description: 'Batch record created successfully' })
    async create(@Body() createDto: Partial<BatchRecordsEntity>): Promise<BatchRecordsEntity> {
        return await this.batchRecordsService.create(createDto);
    }

    @Get()
    @ApiOperation({ summary: 'Get all batch records with pagination' })
    @ApiPaginatedResponse(BatchRecordsEntity, { description: 'Batch records retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto) {
        const results = await this.batchRecordsService.findAll(query);
        return {
            ...results,
            items: plainToInstance(BatchRecordsEntity, results.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a batch record by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(BatchRecordsEntity, { description: 'Batch record retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<BatchRecordsEntity> {
        return await this.batchRecordsService.findOne(id);
    }

    @Get('product/:productId')
    @ApiOperation({ summary: 'Get batch records by product ID' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Batch records retrieved successfully', type: [BatchRecordsEntity] })
    async findByProductId(@Param('productId', ParseUUIDPipe) productId: string): Promise<BatchRecordsEntity[]> {
        return await this.batchRecordsService.findByProductId(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a batch record' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: BatchRecordsEntity })
    @ApiResourceResponse(BatchRecordsEntity, { description: 'Batch record updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateDto: Partial<BatchRecordsEntity>,
    ): Promise<BatchRecordsEntity> {
        return await this.batchRecordsService.update(id, updateDto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a batch record' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Batch record deleted successfully' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        return await this.batchRecordsService.remove(id);
    }
}
