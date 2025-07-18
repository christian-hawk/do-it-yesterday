import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import { ChangeControlFormsService } from '../services';
import { ChangeControlFormsEntity } from '../entities';

@ApiTags('Change Control Forms')
@Controller('change-control-forms')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ChangeControlFormsController {
    constructor(private readonly changeControlFormsService: ChangeControlFormsService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new change control form' })
    @ApiBody({ type: ChangeControlFormsEntity })
    @ApiResourceResponse(ChangeControlFormsEntity, {
        status: 201,
        description: 'Change control form created successfully',
    })
    async create(@Body() createDto: Partial<ChangeControlFormsEntity>): Promise<ChangeControlFormsEntity> {
        return await this.changeControlFormsService.create(createDto);
    }

    @Get()
    @ApiOperation({ summary: 'Get all change control forms with pagination' })
    @ApiPaginatedResponse(ChangeControlFormsEntity, { description: 'Change control forms retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto) {
        const results = await this.changeControlFormsService.findAll(query);
        return {
            ...results,
            items: plainToInstance(ChangeControlFormsEntity, results.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a change control form by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ChangeControlFormsEntity, { description: 'Change control form retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ChangeControlFormsEntity> {
        return await this.changeControlFormsService.findOne(id);
    }

    @Get('product/:productId')
    @ApiOperation({ summary: 'Get change control forms by product ID' })
    @ApiParam({ name: 'productId', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Change control forms retrieved successfully',
        type: [ChangeControlFormsEntity],
    })
    async findByProductId(@Param('productId', ParseUUIDPipe) productId: string): Promise<ChangeControlFormsEntity[]> {
        return await this.changeControlFormsService.findByProductId(productId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a change control form' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ChangeControlFormsEntity })
    @ApiResourceResponse(ChangeControlFormsEntity, { description: 'Change control form updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateDto: Partial<ChangeControlFormsEntity>,
    ): Promise<ChangeControlFormsEntity> {
        return await this.changeControlFormsService.update(id, updateDto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a change control form' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({ status: 200, description: 'Change control form deleted successfully' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        return await this.changeControlFormsService.remove(id);
    }
}
