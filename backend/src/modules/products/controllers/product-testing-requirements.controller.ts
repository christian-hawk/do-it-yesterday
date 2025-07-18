import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ProductTestingRequirementsService } from '../services';
import { ProductTestingRequirementsEntity } from '../entities';

@ApiTags('Product Testing Requirements')
@Controller('product-testing-requirements')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ProductTestingRequirementsController {
    constructor(private readonly productTestingRequirementsService: ProductTestingRequirementsService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new product testing requirement' })
    @ApiBody({ type: ProductTestingRequirementsEntity })
    @ApiResourceResponse(ProductTestingRequirementsEntity, {
        status: 201,
        description: 'Product testing requirement created successfully',
    })
    async create(
        @Body() createDto: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        return await this.productTestingRequirementsService.create(createDto);
    }

    @Get()
    @ApiOperation({ summary: 'Get all product testing requirements with pagination' })
    @ApiPaginatedResponse(ProductTestingRequirementsEntity, {
        description: 'Product testing requirements retrieved successfully',
    })
    async findAll(@Query() query: PaginationQueryDto) {
        const results = await this.productTestingRequirementsService.findAll(query);
        return {
            ...results,
            items: plainToInstance(ProductTestingRequirementsEntity, results.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a product testing requirement by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductTestingRequirementsEntity, {
        description: 'Product testing requirement retrieved successfully',
    })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductTestingRequirementsEntity> {
        return await this.productTestingRequirementsService.findOne(id);
    }

    @Get('product/:productId')
    @ApiOperation({ summary: 'Get product testing requirements by product ID' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Product testing requirements retrieved successfully',
        type: [ProductTestingRequirementsEntity],
    })
    async findByProductId(
        @Param('productId', ParseUUIDPipe) productId: string,
    ): Promise<ProductTestingRequirementsEntity[]> {
        return await this.productTestingRequirementsService.findByProductId(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a product testing requirement' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductTestingRequirementsEntity })
    @ApiResourceResponse(ProductTestingRequirementsEntity, {
        description: 'Product testing requirement updated successfully',
    })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateDto: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        return await this.productTestingRequirementsService.update(id, updateDto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a product testing requirement' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Product testing requirement deleted successfully' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        return await this.productTestingRequirementsService.remove(id);
    }
}
