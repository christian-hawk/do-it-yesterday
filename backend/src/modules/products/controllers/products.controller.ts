import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateProductRequestDto,
    UpdateProductRequestDto,
    ProductResponseDto,
} from '@qc/shared/dto/backend';
import { ProductService } from '../services/products.service';

@ApiTags('Products')
@Controller('products')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ProductController {
    constructor(private readonly productService: ProductService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new product' })
    @ApiBody({ type: CreateProductRequestDto })
    @ApiResourceResponse(ProductResponseDto, { status: 201, description: 'Product created successfully' })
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
