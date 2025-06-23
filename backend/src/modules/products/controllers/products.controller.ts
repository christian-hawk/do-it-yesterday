import { Controller, Get, Post, Put, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import { PaginationQueryDto, CreateProductDto, UpdateProductDto, ProductResponseDto } from '@qc/shared/dto';
import { ProductService } from '../services/products.service';

@ApiTags('Products')
@Controller('products')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class ProductsController {
    constructor(private readonly productService: ProductService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new product' })
    @ApiResourceResponse(ProductResponseDto)
    async create(@Body() createProductDto: CreateProductDto): Promise<ProductResponseDto> {
        const product = await this.productService.create(createProductDto);
        return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    }

    @Get()
    @ApiOperation({ summary: 'Get all products with pagination' })
    @ApiPaginatedResponse(ProductResponseDto)
    async findAll(@Query() query: PaginationQueryDto) {
        const result = await this.productService.findAll(query);
        return {
            items: plainToInstance(ProductResponseDto, result.items, { excludeExtraneousValues: true }),
            meta: result.meta,
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a product by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto)
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ProductResponseDto> {
        const product = await this.productService.findOne(id);
        return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    }

    @Get(':id/with-mah')
    @ApiOperation({ summary: 'Get a product by ID with MAH organization details' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto)
    async findOneWithMah(@Param('id', ParseUUIDPipe) id: string) {
        const product = await this.productService.findOneWithMah(id);
        return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    }

    @Put(':id')
    @ApiOperation({ summary: 'Update a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(ProductResponseDto)
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateProductDto: UpdateProductDto,
    ): Promise<ProductResponseDto> {
        const product = await this.productService.update(id, updateProductDto);
        return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a product' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.productService.remove(id);
    }
} 