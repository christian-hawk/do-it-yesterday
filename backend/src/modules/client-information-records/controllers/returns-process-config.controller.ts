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
import { ReturnsProcessConfigService } from '../services/returns-process-config.service';
import {
    PaginationQueryDto,
    CreateReturnsProcessConfigRequestDto,
    UpdateReturnsProcessConfigRequestDto,
    ReturnsProcessConfigResponseDto,
} from '@qc/shared/dto/backend';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - Returns Process Config')
@Controller('client-information-records/:clientRecordId/returns-process-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class ReturnsProcessConfigController {
    constructor(private readonly returnsProcessConfigService: ReturnsProcessConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new returns process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreateReturnsProcessConfigRequestDto })
    @ApiResourceResponse(ReturnsProcessConfigResponseDto, {
        description: 'Returns process configuration created successfully.',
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
        @Body() createDto: CreateReturnsProcessConfigRequestDto,
    ): Promise<ReturnsProcessConfigResponseDto> {
        const returnsConfig = await this.returnsProcessConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(ReturnsProcessConfigResponseDto, returnsConfig, {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all returns process configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(ReturnsProcessConfigResponseDto, {
        description: 'List of returns process configurations with pagination',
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
    ): Promise<PaginatedResult<ReturnsProcessConfigResponseDto>> {
        const result = await this.returnsProcessConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(ReturnsProcessConfigResponseDto, config, {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a returns process configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Returns Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(ReturnsProcessConfigResponseDto, {
        description: 'Returns process configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Returns process configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<ReturnsProcessConfigResponseDto> {
        const config = await this.returnsProcessConfigService.findOne(id);
        return plainToInstance(ReturnsProcessConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a returns process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Returns Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdateReturnsProcessConfigRequestDto })
    @ApiResourceResponse(ReturnsProcessConfigResponseDto, {
        description: 'Returns process configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Returns process configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdateReturnsProcessConfigRequestDto,
    ): Promise<ReturnsProcessConfigResponseDto> {
        const config = await this.returnsProcessConfigService.update(id, updateDto);
        return plainToInstance(ReturnsProcessConfigResponseDto, config, {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a returns process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'Returns Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'Returns process configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'Returns process configuration not found.' })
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
        await this.returnsProcessConfigService.remove(id);
    }
}
