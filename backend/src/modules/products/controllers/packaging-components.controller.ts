import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { PackagingComponentsService } from '../services';
import { PackagingComponentsEntity } from '../entities';
import { CreatePackagingComponentDto, UpdatePackagingComponentDto } from '../dto/packaging-component.dto';

@ApiTags('Packaging Components')
@Controller('packaging-components')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class PackagingComponentsController {
    constructor(private readonly packagingComponentsService: PackagingComponentsService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new packaging component' })
    @ApiBody({ type: CreatePackagingComponentDto })
    @ApiResourceResponse(PackagingComponentsEntity, {
        status: 201,
        description: 'Packaging component created successfully',
    })
    async create(@Body() createDto: CreatePackagingComponentDto): Promise<PackagingComponentsEntity> {
        return await this.packagingComponentsService.create(createDto);
    }

    @Get()
    @ApiOperation({ summary: 'Get all packaging components with pagination' })
    @ApiPaginatedResponse(PackagingComponentsEntity, { description: 'Packaging components retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto) {
        const results = await this.packagingComponentsService.findAll(query);
        return {
            ...results,
            items: plainToInstance(PackagingComponentsEntity, results.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a packaging component by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(PackagingComponentsEntity, { description: 'Packaging component retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<PackagingComponentsEntity> {
        return await this.packagingComponentsService.findOne(id);
    }

    @Get('product/:productId')
    @ApiOperation({ summary: 'Get packaging components by product ID' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Packaging components retrieved successfully',
        type: [PackagingComponentsEntity],
    })
    async findByProductId(@Param('productId', ParseUUIDPipe) productId: string): Promise<PackagingComponentsEntity[]> {
        return await this.packagingComponentsService.findByProductId(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a packaging component' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdatePackagingComponentDto })
    @ApiResourceResponse(PackagingComponentsEntity, { description: 'Packaging component updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateDto: UpdatePackagingComponentDto,
    ): Promise<PackagingComponentsEntity> {
        return await this.packagingComponentsService.update(id, updateDto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a packaging component' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Packaging component deleted successfully' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        return await this.packagingComponentsService.remove(id);
    }
}
