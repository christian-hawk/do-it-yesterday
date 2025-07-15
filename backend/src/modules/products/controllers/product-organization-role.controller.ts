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
    HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiQuery } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateProductOrganizationRoleRequestDto,
    UpdateProductOrganizationRoleRequestDto,
    ProductOrganizationRoleResponseDto,
} from '@qc/shared/dto/backend';
import { ProductOrganizationRoleService } from '../services/product-organization-role.service';
import { OrganizationType } from '@qc/shared/enums';

@ApiTags('Product Organization Roles')
@Controller('product-organization-roles')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ProductOrganizationRoleController {
    constructor(private readonly productOrganizationRoleService: ProductOrganizationRoleService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new product organization role' })
    @ApiBody({ type: CreateProductOrganizationRoleRequestDto })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto, {
        status: 201,
        description: 'Product organization role created successfully',
    })
    async create(
        @Body() createProductOrganizationRoleDto: CreateProductOrganizationRoleRequestDto,
    ): Promise<ProductOrganizationRoleResponseDto> {
        const productOrganizationRole = await this.productOrganizationRoleService.create(
            createProductOrganizationRoleDto,
        );
        return plainToInstance(ProductOrganizationRoleResponseDto, productOrganizationRole);
    }

    @Get()
    @ApiOperation({ summary: 'Get all product organization roles with pagination' })
    @ApiPaginatedResponse(ProductOrganizationRoleResponseDto, {
        description: 'Product organization roles retrieved successfully',
    })
    @ApiQuery({ name: 'productId', required: false, description: 'Filter by product ID' })
    @ApiQuery({ name: 'organizationId', required: false, description: 'Filter by organization ID' })
    @ApiQuery({ name: 'roleType', required: false, enum: OrganizationType, description: 'Filter by role type' })
    async findAll(
        @Query() query: PaginationQueryDto & { productId?: string; organizationId?: string; roleType?: string },
    ) {
        if (query.productId) {
            const items = await this.productOrganizationRoleService.findByProductId(query.productId);
            return {
                items: plainToInstance(ProductOrganizationRoleResponseDto, items),
                meta: {
                    totalCount: items.length,
                    totalPages: 1,
                    currentPage: 1,
                    limit: items.length,
                },
            };
        }

        if (query.organizationId) {
            const items = await this.productOrganizationRoleService.findByOrganizationId(query.organizationId);
            return {
                items: plainToInstance(ProductOrganizationRoleResponseDto, items),
                meta: {
                    totalCount: items.length,
                    totalPages: 1,
                    currentPage: 1,
                    limit: items.length,
                },
            };
        }

        if (query.productId && query.roleType) {
            const items = await this.productOrganizationRoleService.findByProductIdAndRoleType(
                query.productId,
                query.roleType as OrganizationType,
            );
            return {
                items: plainToInstance(ProductOrganizationRoleResponseDto, items),
                meta: {
                    totalCount: items.length,
                    totalPages: 1,
                    currentPage: 1,
                    limit: items.length,
                },
            };
        }

        const result = await this.productOrganizationRoleService.findAll(query);
        return {
            items: plainToInstance(ProductOrganizationRoleResponseDto, result.items),
            meta: result.meta,
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a product organization role by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto, {
        description: 'Product organization role retrieved successfully',
    })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductOrganizationRoleResponseDto> {
        const productOrganizationRole = await this.productOrganizationRoleService.findOne(id);
        return plainToInstance(ProductOrganizationRoleResponseDto, productOrganizationRole);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a product organization role' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateProductOrganizationRoleRequestDto })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto, {
        description: 'Product organization role updated successfully',
    })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateProductOrganizationRoleDto: UpdateProductOrganizationRoleRequestDto,
    ): Promise<ProductOrganizationRoleResponseDto> {
        const productOrganizationRole = await this.productOrganizationRoleService.update(
            id,
            updateProductOrganizationRoleDto,
        );
        return plainToInstance(ProductOrganizationRoleResponseDto, productOrganizationRole);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a product organization role' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.productOrganizationRoleService.remove(id);
    }
} 