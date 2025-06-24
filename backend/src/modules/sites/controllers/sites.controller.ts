import { Controller, Get, Post, Patch, Delete, Body, Param, Query, ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { JWTAuthGuard } from '@qc/modules/auth/guards';
import { ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common/decorators';
import {
    PaginationQueryDto,
    CreateSiteRequestDto,
    UpdateSiteRequestDto,
    SiteResponseDto,
} from '@qc/shared/dto/backend';
import { SiteService } from '../services/sites.service';

@ApiTags('Sites')
@Controller('sites')
@UseGuards(JWTAuthGuard)
@ApiBearerAuth()
export class SitesController {
    constructor(private readonly siteService: SiteService) {}

    @Post()
    @ApiOperation({ summary: 'Create a new site' })
    @ApiBody({ type: CreateSiteRequestDto })
    @ApiResourceResponse(SiteResponseDto)
    async create(@Body() createSiteDto: CreateSiteRequestDto): Promise<SiteResponseDto> {
        const site = await this.siteService.create(createSiteDto);
        return plainToInstance(SiteResponseDto, site, { excludeExtraneousValues: true });
    }

    @Get()
    @ApiOperation({ summary: 'Get all sites with pagination' })
    @ApiPaginatedResponse(SiteResponseDto)
    async findAll(@Query() query: PaginationQueryDto) {
        const result = await this.siteService.findAll(query);
        return {
            items: plainToInstance(SiteResponseDto, result.items, { excludeExtraneousValues: true }),
            meta: result.meta,
        };
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get a site by ID' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiResourceResponse(SiteResponseDto)
    async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<SiteResponseDto> {
        const site = await this.siteService.findOne(id);
        return plainToInstance(SiteResponseDto, site, { excludeExtraneousValues: true });
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a site' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    @ApiBody({ type: UpdateSiteRequestDto })
    @ApiResourceResponse(SiteResponseDto)
    async update(
        @Param('id', ParseUUIDPipe) id: string,
        @Body() updateSiteDto: UpdateSiteRequestDto,
    ): Promise<SiteResponseDto> {
        const site = await this.siteService.update(id, updateSiteDto);
        return plainToInstance(SiteResponseDto, site, { excludeExtraneousValues: true });
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a site' })
    @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
    async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
        await this.siteService.remove(id);
    }
}
