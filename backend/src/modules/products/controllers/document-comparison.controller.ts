import { Controller, Get, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { RbacGuard, RequireOperation } from '@qc/modules/rbac';
import { ApiPaginatedResponse } from '@qc/modules/common/decorators';
import { ParseOptionalBoolPipe } from '@qc/core/pipes';
import { SpecificationsService } from '../services';
import { DocumentComparisonQueryDto, DocumentComparisonResponseDto } from '../dto/document-comparison.dto';

@ApiTags('Documents')
@Controller('documents')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class DocumentComparisonController {
    constructor(private readonly specificationsService: SpecificationsService) { }

    @Get('comparison')
    @RequireOperation('read', 'documents')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all documents for comparison with pagination and filtering' })
    @ApiQuery({ name: 'page', required: false, description: 'Page number (default: 1)', example: 1 })
    @ApiQuery({ name: 'limit', required: false, description: 'Items per page (default: 20, max: 100)', example: 20 })
    @ApiQuery({
        name: 'ids',
        required: false,
        description: 'Filter by specific document IDs (comma-separated)',
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef,b2c3d4e5-f6a7-8901-2345-67890abcdef0',
        type: String,
    })
    @ApiQuery({
        name: 'specificationType',
        required: false,
        description: 'Filter by document type',
        example: 'Finished Product Specification',
    })
    @ApiQuery({
        name: 'productId',
        required: false,
        description: 'Filter by product ID',
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
    })
    @ApiQuery({
        name: 'organizationId',
        required: false,
        description: 'Filter by organization/client ID',
        example: 'a1b2c3d4-e5f6-7890-1234-567890abcdef',
    })
    @ApiQuery({
        name: 'search',
        required: false,
        description: 'Search across document number, product name, organization name',
        example: 'MBR',
    })
    @ApiQuery({
        name: 'hasFilePath',
        required: false,
        description: 'Filter documents with/without file paths',
        example: true,
    })
    @ApiPaginatedResponse(DocumentComparisonResponseDto, {
        description: 'Documents retrieved successfully for comparison',
    })
    async getDocumentsForComparison(
        @Query() query: DocumentComparisonQueryDto,
        @Query('hasFilePath', ParseOptionalBoolPipe) hasFilePath?: boolean,
    ) {
        query.hasFilePath = hasFilePath;
        const result = await this.specificationsService.findAllForComparison(query);
        return {
            ...result,
            items: plainToInstance(DocumentComparisonResponseDto, result.items, {
                excludeExtraneousValues: true,
            }),
        };
    }
}

