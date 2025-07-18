import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { DeviationsService } from '../services';
import { DeviationsEntity } from '../entities';

@ApiTags('Deviations')
@Controller('deviations')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class DeviationsController {
    constructor(private readonly deviationsService: DeviationsService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new deviation' })
    @ApiBody({ type: DeviationsEntity })
    @ApiResourceResponse(DeviationsEntity, { status: 201, description: 'Deviation created successfully' })
    async create(@Body() createDto: Partial<DeviationsEntity>): Promise<DeviationsEntity> {
        return await this.deviationsService.create(createDto);
    }

    @Get()
    @ApiOperation({ summary: 'Get all deviations with pagination' })
    @ApiPaginatedResponse(DeviationsEntity, { description: 'Deviations retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto) {
        const results = await this.deviationsService.findAll(query);
        return {
            ...results,
            items: plainToInstance(DeviationsEntity, results.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a deviation by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(DeviationsEntity, { description: 'Deviation retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<DeviationsEntity> {
        return await this.deviationsService.findOne(id);
    }

    @Get('product/:productId')
    @ApiOperation({ summary: 'Get deviations by product ID' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Deviations retrieved successfully', type: [DeviationsEntity] })
    async findByProductId(@Param('productId', ParseUUIDPipe) productId: string): Promise<DeviationsEntity[]> {
        return await this.deviationsService.findByProductId(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a deviation' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: DeviationsEntity })
    @ApiResourceResponse(DeviationsEntity, { description: 'Deviation updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateDto: Partial<DeviationsEntity>,
    ): Promise<DeviationsEntity> {
        return await this.deviationsService.update(id, updateDto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a deviation' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Deviation deleted successfully' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        return await this.deviationsService.remove(id);
    }
}
