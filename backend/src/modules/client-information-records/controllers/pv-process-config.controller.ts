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
import { PvProcessConfigService } from '../services/pv-process-config.service';
import { PaginationQueryDto } from '@qc/shared/dto/backend';
import {
    CreatePvProcessConfigRequestDto,
    UpdatePvProcessConfigRequestDto,
    PvProcessConfigResponseDto,
} from '@qc/shared';
import { plainToInstance } from 'class-transformer';
import { PaginatedResult, ApiPaginatedResponse, ApiResourceResponse } from '@qc/modules/common';

@ApiTags('Client Information Records - PV Process Config')
@Controller('client-information-records/:clientRecordId/pv-process-config')
@UseGuards(JWTAuthGuard, RbacGuard)
@ApiBearerAuth()
export class PvProcessConfigController {
    constructor(private readonly pvProcessConfigService: PvProcessConfigService) {}

    @Post()
    @RequireOperation('create', 'clients')
    @HttpCode(HttpStatus.CREATED)
    @ApiOperation({ summary: 'Create a new PV process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: CreatePvProcessConfigRequestDto })
    @ApiResourceResponse(PvProcessConfigResponseDto, {
        description: 'PV process configuration created successfully.',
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
        @Body() createDto: CreatePvProcessConfigRequestDto,
    ): Promise<PvProcessConfigResponseDto> {
        const pvConfig = await this.pvProcessConfigService.create({
            ...createDto,
            clientInformationRecordId: clientRecordId,
        });
        return plainToInstance(PvProcessConfigResponseDto, this.transformEntityToDto(pvConfig), {
            excludeExtraneousValues: true,
        });
    }

    @Get()
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get all PV process configurations for a client record' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiPaginatedResponse(PvProcessConfigResponseDto, {
        description: 'List of PV process configurations with pagination',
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
    ): Promise<PaginatedResult<PvProcessConfigResponseDto>> {
        const result = await this.pvProcessConfigService.findAllByClientRecord(
            clientRecordId,
            paginationQuery.page,
            paginationQuery.limit,
        );
        return {
            ...result,
            items: result.items.map((config) =>
                plainToInstance(PvProcessConfigResponseDto, this.transformEntityToDto(config), {
                    excludeExtraneousValues: true,
                }),
            ),
        };
    }

    @Get(':id')
    @RequireOperation('read', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Get a PV process configuration by ID' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'PV Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResourceResponse(PvProcessConfigResponseDto, {
        description: 'PV process configuration details.',
    })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'PV process configuration not found.' })
    async findOne(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
    ): Promise<PvProcessConfigResponseDto> {
        const config = await this.pvProcessConfigService.findOne(id);
        return plainToInstance(PvProcessConfigResponseDto, this.transformEntityToDto(config), {
            excludeExtraneousValues: true,
        });
    }

    @Patch(':id')
    @RequireOperation('update', 'clients')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Update a PV process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'PV Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiBody({ type: UpdatePvProcessConfigRequestDto })
    @ApiResourceResponse(PvProcessConfigResponseDto, {
        description: 'PV process configuration updated successfully.',
    })
    @ApiResponse({ status: 400, description: 'Bad Request (validation failed or invalid UUID).' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'PV process configuration not found.' })
    async update(
        @Param(
            'id',
            new ParseUUIDPipe({
                version: '4',
                errorHttpStatusCode: HttpStatus.BAD_REQUEST,
            }),
        )
        id: string,
        @Body() updateDto: UpdatePvProcessConfigRequestDto,
    ): Promise<PvProcessConfigResponseDto> {
        const config = await this.pvProcessConfigService.update(id, updateDto);
        return plainToInstance(PvProcessConfigResponseDto, this.transformEntityToDto(config), {
            excludeExtraneousValues: true,
        });
    }

    @Delete(':id')
    @RequireOperation('delete', 'clients')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Delete a PV process configuration' })
    @ApiParam({
        name: 'clientRecordId',
        description: 'Client Information Record ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiParam({
        name: 'id',
        description: 'PV Process Configuration ID',
        type: 'string',
        format: 'uuid',
    })
    @ApiResponse({ status: 204, description: 'PV process configuration deleted successfully.' })
    @ApiResponse({ status: 400, description: 'Invalid UUID format.' })
    @ApiResponse({ status: 401, description: 'Unauthorized.' })
    @ApiResponse({ status: 404, description: 'PV process configuration not found.' })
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
        await this.pvProcessConfigService.remove(id);
    }

    private transformEntityToDto(entity: any): any {
        const transformed = { ...entity };
        if (entity.pvProcessConfigSops) {
            transformed.sops = entity.pvProcessConfigSops.map((configSop: any) => ({
                sop: configSop.sop,
                relationshipId: configSop.id,
            }));
            delete transformed.pvProcessConfigSops;
        }
        return transformed;
    }
}
