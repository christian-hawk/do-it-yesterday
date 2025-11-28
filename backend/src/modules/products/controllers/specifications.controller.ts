import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { SpecificationsService } from '../services';
import { SpecificationsEntity } from '../entities';

@ApiTags('Specifications')
@Controller('specifications')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class SpecificationsController {
    constructor(private readonly specificationsService: SpecificationsService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new specification' })
    @ApiBody({ type: SpecificationsEntity })
    @ApiResourceResponse(SpecificationsEntity, { status: 201, description: 'Specification created successfully' })
    async create(@Body() createDto: Partial<SpecificationsEntity>): Promise<SpecificationsEntity> {
        return await this.specificationsService.create(createDto);
    }

    @Get()
    @ApiOperation({ summary: 'Get all specifications with pagination' })
    @ApiPaginatedResponse(SpecificationsEntity, { description: 'Specifications retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto) {
        const results = await this.specificationsService.findAll(query);
        return {
            ...results,
            items: plainToInstance(SpecificationsEntity, results.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a specification by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(SpecificationsEntity, { description: 'Specification retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SpecificationsEntity> {
        return await this.specificationsService.findOne(id);
    }

    @Get('product/:productId')
    @ApiOperation({ summary: 'Get specifications by product ID' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Specifications retrieved successfully', type: [SpecificationsEntity] })
    async findByProductId(@Param('productId', ParseUUIDPipe) productId: string): Promise<SpecificationsEntity[]> {
        return await this.specificationsService.findByProductId(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a specification' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: SpecificationsEntity })
    @ApiResourceResponse(SpecificationsEntity, { description: 'Specification updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateDto: Partial<SpecificationsEntity>,
    ): Promise<SpecificationsEntity> {
        return await this.specificationsService.update(id, updateDto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a specification' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Specification deleted successfully' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        return await this.specificationsService.remove(id);
    }

    @Get(':id/download-url')
    @ApiOperation({ summary: 'Get signed download URL for a specification document' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Download URL generated successfully',
        schema: {
            type: 'object',
            properties: {
                url: { type: 'string', description: 'Signed download URL' },
                filename: { type: 'string', description: 'Document filename' },
                expiresIn: { type: 'number', description: 'URL expiration time in seconds' },
            },
        },
    })
    async getDownloadUrl(@Param('id', ParseUUIDPipe) id: string): Promise<{ url: string; filename: string; expiresIn: number }> {
        return await this.specificationsService.getDocumentDownloadUrl(id);
    }
}
