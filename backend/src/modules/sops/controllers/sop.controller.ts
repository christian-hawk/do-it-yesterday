import { Controller, Get, Post, Body, Patch, Param, Delete, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { SopService, CreateSopRequestDto, UpdateSopRequestDto } from '../services';

export interface SopResponseDto {
    id: string;
    zenqmsId?: string;
    sopNumber: string;
    sopTitle?: string;
    sopRevision?: string;
    revisionDate?: string;
    nextReviewDate?: string;
    documentUrl?: string;
    managedBy?: string;
    context?: string;
    qncSop?: boolean;
    lastSyncedAt?: string;
    syncStatus?: string;
    warehouseDetailId: string;
    createdAt: string;
    updatedAt: string;
}

@ApiTags('SOPs')
@Controller('sops')
export class SopController {
    constructor(private readonly sopService: SopService) { }

    @Post()
    @ApiOperation({ summary: 'Create a new SOP' })
    @ApiResponse({ status: 201, description: 'SOP created successfully' })
    @ApiResponse({ status: 409, description: 'SOP with this number already exists' })
    async create(@Body() createSopDto: CreateSopRequestDto): Promise<SopResponseDto> {
        const sop = await this.sopService.create(createSopDto);
        return this.mapToResponseDto(sop);
    }

    @Get()
    @ApiOperation({ summary: 'Get all SOPs' })
    @ApiResponse({ status: 200, description: 'List of all SOPs' })
    async findAll(): Promise<SopResponseDto[]> {
        const sops = await this.sopService.findAll();
        return sops.map((sop) => this.mapToResponseDto(sop));
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get SOP by ID' })
    @ApiParam({ name: 'id', description: 'SOP ID' })
    @ApiResponse({ status: 200, description: 'SOP found' })
    @ApiResponse({ status: 404, description: 'SOP not found' })
    async findOne(@Param('id') id: string): Promise<SopResponseDto> {
        const sop = await this.sopService.findOne(id);
        return this.mapToResponseDto(sop);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update SOP' })
    @ApiParam({ name: 'id', description: 'SOP ID' })
    @ApiResponse({ status: 200, description: 'SOP updated successfully' })
    @ApiResponse({ status: 404, description: 'SOP not found' })
    @ApiResponse({ status: 409, description: 'SOP with this number already exists' })
    async update(@Param('id') id: string, @Body() updateSopDto: UpdateSopRequestDto): Promise<SopResponseDto> {
        const sop = await this.sopService.update(id, updateSopDto);
        return this.mapToResponseDto(sop);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete SOP' })
    @ApiParam({ name: 'id', description: 'SOP ID' })
    @ApiResponse({ status: 204, description: 'SOP deleted successfully' })
    @ApiResponse({ status: 404, description: 'SOP not found' })
    async remove(@Param('id') id: string): Promise<void> {
        await this.sopService.remove(id);
    }

    private mapToResponseDto(sop: any): SopResponseDto {
        return {
            id: sop.id,
            zenqmsId: sop.zenqmsId,
            sopNumber: sop.sopNumber,
            sopTitle: sop.sopTitle,
            sopRevision: sop.sopRevision,
            revisionDate: sop.revisionDate?.toISOString().split('T')[0],
            nextReviewDate: sop.nextReviewDate?.toISOString().split('T')[0],
            documentUrl: sop.documentUrl,
            managedBy: sop.managedBy,
            context: sop.context,
            qncSop: sop.qncSop ?? false,
            lastSyncedAt: sop.lastSyncedAt?.toISOString(),
            syncStatus: sop.syncStatus,
            warehouseDetailId: sop.warehouseDetailId,
            createdAt: sop.createdAt?.toISOString(),
            updatedAt: sop.updatedAt?.toISOString(),
        };
    }
}
