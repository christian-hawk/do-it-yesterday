import {
    Controller,
    Get,
    Post,
    Patch,
    Delete,
    Param,
    Query,
    Body,
    UseGuards,
    HttpCode,
    HttpStatus,
    ParseUUIDPipe,
} from '@nestjs/common';
import { JWTAuthGuard } from '@qc/modules/auth';
import { RbacGuard, RequireOperation } from '@qc/modules/rbac';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiParam, ApiBody } from '@nestjs/swagger';
import { ComplaintsProcessConfigService } from '../services/complaints-process-config.service';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import {
    CreateComplaintsProcessConfigRequestDto,
    UpdateComplaintsProcessConfigRequestDto,
    ComplaintsProcessConfigResponseDto,
} from '@qc/shared';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Complaints Process Config')
@Controller('client-information-records/:clientRecordId/complaints-process-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class ComplaintsProcessConfigController {
    constructor(private readonly complaintsProcessConfigService: ComplaintsProcessConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new complaints process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateComplaintsProcessConfigRequestDto })
    @ApiResourceResponse(ComplaintsProcessConfigResponseDto, {
        description: 'Complaints process configuration created successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client information record not found.' })
    async create(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Body() createDto: CreateComplaintsProcessConfigRequestDto,
    ): Promise<ComplaintsProcessConfigResponseDto> {
        const complaintsConfig = await this.complaintsProcessConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(ComplaintsProcessConfigResponseDto, this.transformEntityToDto(complaintsConfig), {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all complaints process configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(ComplaintsProcessConfigResponseDto, {
        description: 'List of complaints process configurations with pagination',
    })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Client information record not found.' })
    async findAll(
        @Param(
            'clientRecordId',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        clientRecordId: string,
        @Query() paginationQuery: PaginationQueryDto,
    ): Promise<PaginatedResult<ComplaintsProcessConfigResponseDto>> {
        const result = await this.complaintsProcessConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(ComplaintsProcessConfigResponseDto, this.transformEntityToDto(config), {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a complaints process configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Complaints Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(ComplaintsProcessConfigResponseDto, {
        description: 'Complaints process configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Complaints process configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<ComplaintsProcessConfigResponseDto> {
        const config = await this.complaintsProcessConfigService.findOne(id);
        return plainToInstance(ComplaintsProcessConfigResponseDto, this.transformEntityToDto(config), {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a complaints process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Complaints Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateComplaintsProcessConfigRequestDto })
    @ApiResourceResponse(ComplaintsProcessConfigResponseDto, {
        description: 'Complaints process configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Complaints process configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateComplaintsProcessConfigRequestDto,
    ): Promise<ComplaintsProcessConfigResponseDto> {
        const config = await this.complaintsProcessConfigService.update(id, updateDto);
        return plainToInstance(ComplaintsProcessConfigResponseDto, this.transformEntityToDto(config), {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a complaints process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Complaints Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Complaints process configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Complaints process configuration not found.' })
    async remove(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<void> {
        await this.complaintsProcessConfigService.remove(id);
    }

    private transformEntityToDto(entity: any): any {
        const transformed = { ...entity };
        if (entity.complaintsProcessConfigSops) {
            transformed.sops = entity.complaintsProcessConfigSops.map((configSop: any) => ({
                sop: configSop.sop,
                relationshipId: configSop.id,
            }));
            delete transformed.complaintsProcessConfigSops;
        }
        return transformed;
    }
}
