import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody, ApiResponse } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateProductRequestDto,
    UpdateProductRequestDto,
    ProductResponseDto,
    ProductOrganizationRoleResponseDto,
} from '@qc/shared/dto/backend';
import { ProductService } from '../services/products.service';
import { ProductOrganizationRoleService } from '../services/product-organization-role.service';
import { ProductTestingRequirementsService } from '../services/product-testing-requirements.service';
import { ProductTestingRequirementsEntity } from '../entities';
import { OrganizationType } from '@qc/shared/enums';

@ApiTags('Products')
@Controller('products')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ProductController {
    constructor(
        private readonly productService: ProductService,
        private readonly productOrganizationRoleService: ProductOrganizationRoleService,
        private readonly productTestingRequirementsService: ProductTestingRequirementsService,
    ) {}

    @Post()
    @ApiOperation({ summary: 'Create a new product' })
    @ApiBody({ type: CreateProductRequestDto })
    @ApiResourceResponse(ProductResponseDto, { status: 201, description: 'Product created successfully' })
    @ApiResponse({ status: 409, description: 'Product name already exists' })
    async create(@Body() createProductDto: CreateProductRequestDto): Promise<ProductResponseDto> {
        const product = await this.productService.create(createProductDto);
        return plainToInstance(ProductResponseDto, product);
    }

    @Get()
    @ApiOperation({ summary: 'Get all products with pagination' })
    @ApiPaginatedResponse(ProductResponseDto, { description: 'Products retrieved successfully' })
    async findAll(@Query() query: PaginationQueryDto) {
        const products = await this.productService.findAll(query);
        return {
            ...products,
            items: plainToInstance(ProductResponseDto, products.items),
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a product by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto, { description: 'Product retrieved successfully' })
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductResponseDto> {
        const product = await this.productService.findOne(id);
        return plainToInstance(ProductResponseDto, product);
    }

    @Get(':id/with-mah')
    @ApiOperation({ summary: 'Get a product by ID with MAH organization details' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto)
    async findOneWithMah(@Param('id', ParseUUIDPipe) id: string) {
        const product = await this.productService.findOneWithMah(id);
        return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    }

    @Get(':id/organization-roles')
    @ApiOperation({ summary: 'Get organization roles for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Organization roles retrieved successfully',
        type: [ProductOrganizationRoleResponseDto],
    })
    async getOrganizationRoles(@Param('id', ParseUUIDPipe) id: string): Promise<ProductOrganizationRoleResponseDto[]> {
        // Verify product exists first
        await this.productService.findOne(id);

        const roles = await this.productOrganizationRoleService.findByProductId(id);
        return plainToInstance(ProductOrganizationRoleResponseDto, roles);
    }

    @Post(':id/organization-roles')
    @ApiOperation({ summary: 'Add organization role to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                organizationId: { type: 'string', format: 'uuid' },
                roleType: { enum: Object.values(OrganizationType) },
                isPrimaryForRole: { type: 'boolean' },
                notes: { type: 'string' },
            },
            required: ['organizationId', 'roleType'],
        },
    })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto, { status: 201 })
    async addOrganizationRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Body()
        body: { organizationId: string; roleType: OrganizationType; isPrimaryForRole?: boolean; notes?: string },
    ): Promise<ProductOrganizationRoleResponseDto> {
        const role = await this.productOrganizationRoleService.create({
            productId: id,
            organizationId: body.organizationId,
            roleType: body.roleType,
            isPrimaryForRole: body.isPrimaryForRole || false,
            notes: body.notes,
        });
        return plainToInstance(ProductOrganizationRoleResponseDto, role);
    }

    @Patch(':id/organization-roles/:roleId')
    @ApiOperation({ summary: 'Update organization role for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'roleId', type: 'string', format: 'uuid' })
    @ApiBody({
        schema: {
            type: 'object',
            properties: {
                roleType: { enum: Object.values(OrganizationType) },
                isPrimaryForRole: { type: 'boolean' },
                notes: { type: 'string' },
            },
        },
    })
    @ApiResourceResponse(ProductOrganizationRoleResponseDto)
    async updateOrganizationRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('roleId', ParseUUIDPipe) roleId: string,
        @Body() body: { roleType?: OrganizationType; isPrimaryForRole?: boolean; notes?: string },
    ): Promise<ProductOrganizationRoleResponseDto> {
        const role = await this.productOrganizationRoleService.update(roleId, body);
        return plainToInstance(ProductOrganizationRoleResponseDto, role);
    }

    @Delete(':id/organization-roles/:roleId')
    @ApiOperation({ summary: 'Remove organization role from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'roleId', type: 'string', format: 'uuid' })
    async removeOrganizationRole(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('roleId', ParseUUIDPipe) roleId: string,
    ): Promise<void> {
        await this.productOrganizationRoleService.remove(roleId);
    }

    @Get(':id/testing-requirements')
    @ApiOperation({ summary: 'Get testing requirements for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResponse({
        status: 200,
        description: 'Testing requirements retrieved successfully',
        type: [ProductTestingRequirementsEntity],
    })
    async getTestingRequirements(@Param('id', ParseUUIDPipe) id: string): Promise<ProductTestingRequirementsEntity[]> {
        // Verify product exists first
        await this.productService.findOne(id);

        const requirements = await this.productTestingRequirementsService.findByProductId(id);
        return plainToInstance(ProductTestingRequirementsEntity, requirements);
    }

    @Post(':id/testing-requirements')
    @ApiOperation({ summary: 'Add testing requirement to a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductTestingRequirementsEntity })
    @ApiResourceResponse(ProductTestingRequirementsEntity, { status: 201 })
    async addTestingRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() body: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        const requirement = await this.productTestingRequirementsService.create({
            ...body,
            productId: id,
        });
        return plainToInstance(ProductTestingRequirementsEntity, requirement);
    }

    @Patch(':id/testing-requirements/:requirementId')
    @ApiOperation({ summary: 'Update testing requirement for a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'requirementId', type: 'string', format: 'uuid' })
    @ApiBody({ type: ProductTestingRequirementsEntity })
    @ApiResourceResponse(ProductTestingRequirementsEntity)
    async updateTestingRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('requirementId', ParseUUIDPipe) requirementId: string,
        @Body() body: Partial<ProductTestingRequirementsEntity>,
    ): Promise<ProductTestingRequirementsEntity> {
        const requirement = await this.productTestingRequirementsService.update(requirementId, body);
        return plainToInstance(ProductTestingRequirementsEntity, requirement);
    }

    @Delete(':id/testing-requirements/:requirementId')
    @ApiOperation({ summary: 'Remove testing requirement from a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiParam({ name: 'requirementId', type: 'string', format: 'uuid' })
    async removeTestingRequirement(
        @Param('id', ParseUUIDPipe) id: string,
        @Param('requirementId', ParseUUIDPipe) requirementId: string,
    ): Promise<void> {
        await this.productTestingRequirementsService.remove(requirementId);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateProductRequestDto })
    @ApiResourceResponse(ProductResponseDto, { description: 'Product updated successfully' })
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateProductDto: UpdateProductRequestDto,
    ): Promise<ProductResponseDto> {
        const product = await this.productService.update(id, updateProductDto);
        return plainToInstance(ProductResponseDto, product);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.productService.remove(id);
    }
}
